<script setup lang="ts">
import { ref, onMounted, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import type { EChartsOption } from "echarts";
import { TfoStatCard, TfoSectionCard } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { useAppStore } from "@/store";
import { rolesApi } from "@/api/roles";
import { permissionsApi } from "@/api/permissions";
import { usersApi } from "@/api/users";
import { auditApi } from "@/api/audit";
import type { Role, Permission } from "@/types";
import type { ChartSeries } from "@/types/dashboard";
import PermissionsModal from "../users/components/PermissionsModal.vue";

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const appStore = useAppStore();

const chartsCollapsed = ref(false);
const isLoading = ref(true);

// ── IAM chart series (fetched from /api/v2/audit/graph, org-scoped) ──────────
const chartLoading = ref(false);
const registrationsSeries = ref<ChartSeries[]>([]);
const activeUsersSeries = ref<ChartSeries[]>([]);
const loginActivitySeries = ref<ChartSeries[]>([]);
const regionsSeries = ref<ChartSeries[]>([]);

// IAM10003 always shows the last 30 days regardless of global time range
const REGIONS_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

async function loadChartData() {
  chartLoading.value = true;
  const { start, end } = appStore.globalTimeRange;
  const regionsEnd = Date.now();
  const regionsStart = regionsEnd - REGIONS_WINDOW_MS;
  try {
    const [reg, active, login, regions] = await Promise.all([
      auditApi.getGraph("registrations", { from: start, to: end }),
      auditApi.getGraph("active_users", { from: start, to: end }),
      auditApi.getGraph("login_activity", { from: start, to: end }),
      auditApi.getGraph("registrations_by_region", { from: regionsStart, to: regionsEnd }),
    ]);
    registrationsSeries.value = reg.series as ChartSeries[];
    activeUsersSeries.value = active.series as ChartSeries[];
    loginActivitySeries.value = login.series as ChartSeries[];
    regionsSeries.value = regions.series as ChartSeries[];
  } catch {
    // Charts render empty on failure
  } finally {
    chartLoading.value = false;
  }
}

// Build ECharts options from the fetched series (same pattern as AuditCharts)
function buildLineOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: series.map((s) => ({
      name: s.name,
      type: "line" as const,
      data: s.data,
      smooth: true,
      showSymbol: s.data.length <= 100,
      symbol: "circle",
      symbolSize: 5,
      ...(s.color ? { itemStyle: { color: s.color } } : {}),
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const registrationsOption = computed(() => buildLineOption(registrationsSeries.value));
const activeUsersOption = computed(() => buildLineOption(activeUsersSeries.value));
const loginActivityOption = computed(() => buildLineOption(loginActivitySeries.value));
const regionsOption = computed(() => buildLineOption(regionsSeries.value));
const roles = ref<Role[]>([]);
const permissions = ref<Permission[]>([]);
const totalUsers = ref(0);

// Permissions Modal
const showPermissionsModal = ref(false);
const selectedRole = ref<Role | null>(null);
const rolePermissions = ref<Permission[]>([]);
const isLoadingPermissions = ref(false);
const roleUsers = ref(0);

// Role hierarchy tiers based on RBAC documentation
const roleTiers = [
  {
    tier: 1,
    name: "Super Administrator",
    icon: "star-filled",
    color: "#f59e0b",
    scope: "Global (all organizations, regions, workspaces, tenants)",
    coverage: "100%",
    permissions: "94",
    description:
      "Platform-level operations, infrastructure, and system maintenance",
  },
  {
    tier: 2,
    name: "Administrator",
    icon: "user-admin",
    color: "#8b5cf6",
    scope: "Organization-scoped (single org, multiple regions)",
    coverage: "87%",
    permissions: "82",
    description:
      "Organization management, user administration, most operations",
  },
  {
    tier: 3,
    name: "Developer",
    icon: "code",
    color: "#3b82f6",
    scope: "Organization-scoped (single org)",
    coverage: "51%",
    permissions: "48",
    description:
      "Resource creation/updates, no deletions, no user role management",
  },
  {
    tier: 4,
    name: "Viewer",
    icon: "magnify",
    color: "#10b981",
    scope: "Organization-scoped",
    coverage: "33%",
    permissions: "31",
    description: "Read-only access across all resources",
  },
  {
    tier: 5,
    name: "Demo",
    icon: "demo",
    color: "#6b7280",
    scope: "Demo organization only (org-demo, ws-demo, tn-demo)",
    coverage: "20%",
    permissions: "19",
    description: "Auto-cleanup every 6 hours, isolated from production",
  },
];

// Permission resource categories (aligned with sidebar navigation groups)
const resourceCategories = [
  { name: "Telemetry", icon: "chart-line", resources: ["telemetry"] },
  { name: "Dashboard", icon: "dashboard", resources: ["dashboard"] },
  {
    name: "Monitoring",
    icon: "activity",
    resources: [
      "monitoring:agent",
      "monitoring:vm",
      "monitoring:kubernetes",
      "monitoring:uptime",
      "monitoring:status-page",
      "monitoring:service-map",
      "monitoring:network-map",
    ],
  },
  { name: "Alert", icon: "warning-alt", resources: ["alert"] },
  { name: "Reports", icon: "report", resources: ["reports"] },
  {
    name: "IAM",
    icon: "user-admin",
    resources: ["users", "roles", "permissions"],
  },
  {
    name: "Tenancy",
    icon: "cloud-services",
    resources: ["organizations", "workspaces", "tenants", "groups"],
  },
  { name: "Regions", icon: "location", resources: ["regions"] },
  {
    name: "System",
    icon: "settings-adjust",
    resources: [
      "notifications",
      "api-keys",
      "retention",
      "subscription",
      "ai-assistant",
      "llm",
    ],
  },
  { name: "Platform", icon: "cloud", resources: ["platform"] },
  { name: "Audit", icon: "document-tasks", resources: ["audit"] },
];

// Statistics
const stats = computed(() => ({
  totalRoles: roles.value.length,
  systemRoles: roles.value.filter((r) => r.isSystem).length,
  customRoles: roles.value.filter((r) => !r.isSystem).length,
  totalPermissions: permissions.value.length,
  totalUsers: totalUsers.value,
  resourceCount: new Set(permissions.value.map((p) => p.resource)).size,
}));

// Stat panels from registry (IAM20001-IAM20005)
const totalUsersCount = computed(() => totalUsers.value);
const activeUsersCount = computed(() => totalUsers.value); // Active ≈ total (no inactive tracking yet)
const rolesCount = computed(() => roles.value.length);
const assignmentsCount = computed(() => totalUsers.value); // Assignments ≈ users with roles
const registrationsTodayCount = computed(() => 0); // Populated from analytics endpoint
const systemRolesCount = computed(() => stats.value.systemRoles);
const permissionsCount = computed(() => stats.value.totalPermissions);
const resourceCount = computed(() => stats.value.resourceCount);

const statCards = useStatPanelsFromRegistry(
  [
    "IAM20001",
    "IAM20002",
    "IAM20003",
    "IAM20004",
    "IAM20005",
    "IAM20006",
    "IAM20007",
    "IAM20008",
  ],
  {
    IAM20001: totalUsersCount,
    IAM20002: activeUsersCount,
    IAM20003: rolesCount,
    IAM20004: assignmentsCount,
    IAM20005: registrationsTodayCount,
    IAM20006: systemRolesCount,
    IAM20007: permissionsCount,
    IAM20008: resourceCount,
  },
  undefined,
  { sizeOverride: "default" },
);

// Permissions by resource
const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  permissions.value.forEach((p) => {
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

async function loadData() {
  isLoading.value = true;
  try {
    const [rolesData, permissionsData, usersData] = await Promise.all([
      rolesApi.list({ includeSystem: true }),
      permissionsApi.list({ limit: 200 }),
      usersApi.list({ limit: 1 }),
    ]);
    roles.value = rolesData.data || [];
    permissions.value = permissionsData.data || [];
    totalUsers.value = usersData.total || 0;
  } catch (error) {
    console.error("Failed to load RBAC data:", error);
    message.error("Failed to load RBAC data");
  } finally {
    isLoading.value = false;
  }
}

function navigateTo(route: string) {
  router.push(route);
}

// Normalize role name to snake_case key for lookups
// Backend seed uses display names ("Super Administrator") so we map both formats
function normalizeRoleName(roleName: string): string {
  const displayMap: Record<string, string> = {
    "Super Administrator": "super_admin",
    Administrator: "admin",
    Developer: "developer",
    Viewer: "viewer",
    Demo: "demo",
  };
  return displayMap[roleName] || roleName;
}

// Get role tier info
function getRoleTier(roleName: string) {
  const tierMap: Record<string, { icon: string; color: string }> = {
    super_admin: { icon: "star-filled", color: "#f59e0b" },
    admin: { icon: "user-admin", color: "#8b5cf6" },
    developer: { icon: "code", color: "#3b82f6" },
    viewer: { icon: "magnify", color: "#10b981" },
    demo: { icon: "demo", color: "#6b7280" },
  };
  return (
    tierMap[normalizeRoleName(roleName)] || {
      icon: "user-role",
      color: "#3b82f6",
    }
  );
}

// Get role background gradient
function getRoleBackground(roleName: string) {
  const bgMap: Record<string, string> = {
    super_admin: "linear-gradient(135deg, #f59e0b, #f97316)",
    admin: "linear-gradient(135deg, #8b5cf6, #a78bfa)",
    developer: "linear-gradient(135deg, #3b82f6, #60a5fa)",
    viewer: "linear-gradient(135deg, #10b981, #34d399)",
    demo: "linear-gradient(135deg, #6b7280, #9ca3af)",
  };
  return bgMap[normalizeRoleName(roleName)] || "";
}

// Check if role is super admin (handles both naming formats)
function isSuperAdmin(roleName: string): boolean {
  return normalizeRoleName(roleName) === "super_admin";
}

// Open permissions modal
async function showRolePermissions(role: Role) {
  selectedRole.value = role;
  showPermissionsModal.value = true;
  isLoadingPermissions.value = true;

  try {
    const [permsData, usersData] = await Promise.all([
      permissionsApi.list({ limit: 200 }),
      usersApi.list({ limit: 1 }),
    ]);

    rolePermissions.value = role.permissions || [];
    roleUsers.value = usersData.total || 0;
  } catch (error) {
    console.error("Failed to load role permissions:", error);
    message.error("Failed to load role permissions");
  } finally {
    isLoadingPermissions.value = false;
  }
}

onMounted(() => {
  loadData();
  loadChartData();
});

// Refresh charts when global time range changes
watch(
  () => appStore.globalTimeRange,
  () => {
    loadChartData();
  },
  { deep: true },
);
</script>

<template>
  <div class="rbac-overview-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('iam.overview.title')"
      :subtitle="t('iam.overview.subtitle')"
      icon="carbon:user-profile"
    />

    <n-spin :show="isLoading">
      <!-- Stats Cards -->
      <div class="grid grid--stats iam-overview__stats">
        <TfoStatCard
          v-for="card in statCards"
          :key="card.title"
          :label="card.title"
          :value="card.value"
          :icon="card.icon"
          :accent="card.accent ?? (card.color && card.color !== 'purple' ? (card.color as any) : 'default')"
          :value-color="card.valueColor"
        />
      </div>

      <!-- Role Hierarchy -->
      <TfoCard
        title="Role Hierarchy (5-Tier System)"
        class="hierarchy-card"
      >
        <template #actions>
          <n-button
            type="primary"
            ghost
            size="small"
            @click="navigateTo('/iam/roles')"
          >
            <template #icon>
              <TfoIcon icon="arrow-right" />
            </template>
            Manage Roles
          </n-button>
        </template>

        <div class="hierarchy-timeline">
          <div
            v-for="tier in roleTiers"
            :key="tier.tier"
            class="tier-item"
          >
            <div
              class="tier-marker"
              :style="{ backgroundColor: tier.color }"
            >
              <TfoIcon :icon="tier.icon" />
            </div>
            <div class="tier-content">
              <div class="tier-header">
                <span
                  class="tier-badge"
                  :style="{ backgroundColor: tier.color }"
                >Tier {{ tier.tier }}</span>
                <span class="tier-name">{{ tier.name }}</span>
                <n-tag
                  size="small"
                  type="info"
                  :bordered="false"
                >
                  {{ tier.permissions }} permissions
                </n-tag>
                <n-tag
                  size="small"
                  type="success"
                  :bordered="false"
                >
                  {{ tier.coverage }} coverage
                </n-tag>
              </div>
              <div class="tier-scope">
                <TfoIcon icon="location" />
                {{ tier.scope }}
              </div>
              <div class="tier-description">
                {{ tier.description }}
              </div>
            </div>
          </div>
        </div>
      </TfoCard>

      <!-- Quick Actions & Resources -->
      <div class="content-grid">
        <!-- Quick Actions -->
        <TfoCard
          title="Quick Actions"
          class="actions-card"
        >
          <div class="quick-actions">
            <n-button
              block
              @click="navigateTo('/iam/roles')"
            >
              <template #icon>
                <TfoIcon icon="add" />
              </template>
              Create New Role
            </n-button>
            <n-button
              block
              @click="navigateTo('/iam/permissions')"
            >
              <template #icon>
                <TfoIcon icon="add" />
              </template>
              Create New Permission
            </n-button>
            <n-button
              block
              @click="navigateTo('/iam/assignments')"
            >
              <template #icon>
                <TfoIcon icon="user-role" />
              </template>
              Assign Roles to Users
            </n-button>
            <n-button
              block
              @click="navigateTo('/iam/matrix')"
            >
              <template #icon>
                <TfoIcon icon="magnify" />
              </template>
              View Permission Matrix
            </n-button>
          </div>
        </TfoCard>

        <!-- Resource Categories -->
        <TfoCard
          title="Permission Resources"
          class="resources-card"
        >
          <template #actions>
            <n-button
              type="primary"
              ghost
              size="small"
              @click="navigateTo('/iam/permissions')"
            >
              <template #icon>
                <TfoIcon icon="arrow-right" />
              </template>
              View All
            </n-button>
          </template>

          <div class="resources-grid">
            <div
              v-for="category in resourceCategories"
              :key="category.name"
              class="resource-item"
            >
              <div class="resource-icon">
                <TfoIcon :icon="category.icon" />
              </div>
              <div class="resource-info">
                <div class="resource-name">
                  {{ category.name }}
                </div>
                <div class="resource-count">
                  {{
                    category.resources.reduce(
                      (acc, r) => acc + (permissionsByResource[r]?.length || 0),
                      0,
                    )
                  }}
                  permissions
                </div>
              </div>
            </div>
          </div>
        </TfoCard>
      </div>

      <!-- Current Roles Overview -->
      <TfoCard
        title="Active Roles"
        class="roles-overview-card"
      >
        <template #actions>
          <n-button
            type="primary"
            ghost
            size="small"
            @click="navigateTo('/iam/roles')"
          >
            <template #icon>
              <TfoIcon icon="arrow-right" />
            </template>
            Manage
          </n-button>
        </template>

        <div class="roles-grid">
          <div
            v-for="role in roles.slice(0, 8)"
            :key="role.id"
            class="role-card"
            :class="{ 'is-superadmin': isSuperAdmin(role.name) }"
            :style="{ background: getRoleBackground(role.name) || undefined }"
            @click="showRolePermissions(role)"
          >
            <!-- Superadmin Badge -->
            <div
              v-if="isSuperAdmin(role.name)"
              class="superadmin-badge"
            >
              <TfoIcon icon="star-filled" />
              <span>SUPERADMIN</span>
            </div>

            <div
              v-if="!isSuperAdmin(role.name)"
              class="role-header"
            >
              <TfoIcon
                :icon="getRoleTier(role.name).icon"
                class="role-icon"
                :style="{
                  color: getRoleBackground(role.name) ? 'white' : undefined,
                }"
              />
              <n-tag
                v-if="role.isSystem"
                size="small"
                type="info"
              >
                System
              </n-tag>
            </div>

            <div
              class="role-name"
              :style="{
                color: getRoleBackground(role.name) ? 'white' : undefined,
              }"
            >
              {{ role.name }}
            </div>
            <div
              class="role-description"
              :style="{
                color: getRoleBackground(role.name)
                  ? 'rgba(255, 255, 255, 0.9)'
                  : undefined,
              }"
            >
              {{ role.description || "No description" }}
            </div>
          </div>
        </div>
      </TfoCard>
    </n-spin>

    <!-- Registration Analytics Charts (outside n-spin — loads its own data) -->
    <TfoSectionCard
      :title="t('iam.overview.charts.title')"
      icon="carbon:chart-line"
      v-model:collapsed="chartsCollapsed"
    >
      <template #actions>
        <span class="tfo-badge is-info">{{ t('iam.overview.charts.count', { n: 4 }) }}</span>
      </template>
      <div class="grid grid--2">
        <TfoChartPanel
          :title="t('iam.overview.charts.registrations')"
          :subtitle="t('iam.overview.charts.registrationsSubtitle')"
          icon="carbon:user-follow"
          :option="registrationsOption"
          :loading="chartLoading"
          widget-id="IAM10001"
          signal="metrics"
          :description="t('iam.overview.charts.registrationsDesc')"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('iam.overview.charts.activeUsers')"
          :subtitle="t('iam.overview.charts.activeUsersSubtitle')"
          icon="carbon:user-online"
          :option="activeUsersOption"
          :loading="chartLoading"
          widget-id="IAM10004"
          signal="metrics"
          :description="t('iam.overview.charts.activeUsersDesc')"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('iam.overview.charts.loginActivity')"
          :subtitle="t('iam.overview.charts.loginActivitySubtitle')"
          icon="carbon:login"
          :option="loginActivityOption"
          :loading="chartLoading"
          widget-id="IAM10002"
          signal="metrics"
          :description="t('iam.overview.charts.loginActivityDesc')"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('iam.overview.charts.registrationsByRegion')"
          :subtitle="t('iam.overview.charts.registrationsByRegionSubtitle')"
          icon="carbon:earth"
          :option="regionsOption"
          :loading="chartLoading"
          widget-id="IAM10003"
          signal="metrics"
          :description="t('iam.overview.charts.registrationsByRegionDesc')"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Permissions Modal Component -->
    <PermissionsModal
      v-model:show="showPermissionsModal"
      :role="selectedRole"
      :permissions="rolePermissions"
      :all-permissions="permissions"
      :is-loading="isLoadingPermissions"
      :role-users="roleUsers"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/overview/index.scss"></style>
