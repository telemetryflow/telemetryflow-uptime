<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { TfoSectionCard, TfoFilterSection, TfoCard, TfoBadge } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { rolesApi } from "@/api/roles";
import { permissionsApi } from "@/api/permissions";
import type { Role, Permission } from "@/types";
import { TfoSelect, TfoTextInput } from "@/platform";

const { t } = useI18n();

const message = useMessage();

const roles = ref<Role[]>([]);
const permissions = ref<Permission[]>([]);
const rolePermissionsMap = ref<Record<string, Set<string>>>({});
const isLoading = ref(true);
const selectedResource = ref<string[]>([]);
const searchQuery = ref("");

// Canonical resource options (label → value) shared with permissions page
const RESOURCE_OPTIONS = [
  { label: "Platform", value: "platform" },
  { label: "Users", value: "users" },
  { label: "Roles", value: "roles" },
  { label: "Permissions", value: "permissions" },
  { label: "Organizations", value: "organizations" },
  { label: "Workspaces", value: "workspaces" },
  { label: "Tenants", value: "tenants" },
  { label: "Groups", value: "groups" },
  { label: "Regions", value: "regions" },
  { label: "Data Masking", value: "data-masking" },
  { label: "Audit", value: "audit" },
  { label: "Telemetry", value: "telemetry" },
  { label: "Dashboard", value: "dashboard" },
  { label: "Monitoring: Agent", value: "monitoring:agent" },
  { label: "Monitoring: VM", value: "monitoring:vm" },
  { label: "Monitoring: Kubernetes", value: "monitoring:kubernetes" },
  { label: "Monitoring: Uptime", value: "monitoring:uptime" },
  { label: "Monitoring: Status Page", value: "monitoring:status-page" },
  { label: "Monitoring: Service Map", value: "monitoring:service-map" },
  { label: "Monitoring: Network Map", value: "monitoring:network-map" },
  { label: "Alert", value: "alert" },
  { label: "Reports", value: "reports" },
  { label: "Notifications", value: "notifications" },
  { label: "API Keys", value: "api-keys" },
  { label: "Retention", value: "retention" },
  { label: "Subscription", value: "subscription" },
  { label: "AI Assistant", value: "ai-assistant" },
  { label: "LLM", value: "llm" },
];

// Acronyms that should stay upper-cased in resource labels.
const RESOURCE_ACRONYMS: Record<string, string> = {
  ai: "AI",
  llm: "LLM",
  vm: "VM",
  api: "API",
  id: "ID",
  ip: "IP",
  url: "URL",
  k8s: "K8s",
};

// Title-case a resource key for display:
//   "monitoring:status-page" → "Monitoring: Status Page", "region" → "Region",
//   "ai-assistant" → "AI Assistant", "llm" → "LLM"
function formatResourceLabel(resource: string): string {
  return resource
    .split(":")
    .map((segment) =>
      segment
        .split("-")
        .map(
          (word) =>
            RESOURCE_ACRONYMS[word] ??
            (word ? word.charAt(0).toUpperCase() + word.slice(1) : word),
        )
        .join(" "),
    )
    .join(": ");
}

// Available resource options — only show resources that exist in loaded permissions
const availableResourceOptions = computed(() => {
  const existing = new Set(permissions.value.map((p) => p.resource || "other"));
  const canonical = RESOURCE_OPTIONS.filter((o) => existing.has(o.value));
  // Include any resources not in canonical list (fallback with formatted label)
  existing.forEach((r) => {
    if (!RESOURCE_OPTIONS.find((o) => o.value === r)) {
      canonical.push({
        label: formatResourceLabel(r),
        value: r,
      });
    }
  });
  return canonical;
});

// Filter permissions by resource
const filteredPermissions = computed(() => {
  let result = permissions.value;

  if (selectedResource.value.length > 0) {
    result = result.filter((p) =>
      selectedResource.value.includes(p.resource || "other"),
    );
  }

  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.action.toLowerCase().includes(query) ||
        (p.resource || "other").toLowerCase().includes(query),
    );
  }

  return result;
});

// Resource display order — mirrors resourceOptions in permissions/index.vue exactly
const RESOURCE_ORDER: Record<string, number> = {
  platform: 0,
  users: 1,
  roles: 2,
  permissions: 3,
  organizations: 4,
  workspaces: 5,
  tenants: 6,
  groups: 7,
  regions: 8,
  "data-masking": 9,
  audit: 10,
  telemetry: 11,
  dashboard: 12,
  "monitoring:agent": 13,
  "monitoring:vm": 14,
  "monitoring:kubernetes": 15,
  "monitoring:uptime": 16,
  "monitoring:status-page": 17,
  "monitoring:service-map": 18,
  "monitoring:network-map": 19,
  alert: 20,
  reports: 21,
  notifications: 22,
  "api-keys": 23,
  retention: 24,
  subscription: 25,
  "ai-assistant": 26,
  llm: 27,
  // aliases — seed uses these variants
  alerts: 20,
  organization: 4,
  workspace: 5,
  tenant: 6,
  region: 8,
  other: 99,
};

// Group permissions by resource for display
const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  filteredPermissions.value.forEach((p) => {
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

// Sorted resource keys: follows RESOURCE_ORDER, then alphabetical for unknowns
const sortedResources = computed(() => {
  return Object.keys(permissionsByResource.value).sort((a, b) => {
    const orderA = RESOURCE_ORDER[a] ?? 500;
    const orderB = RESOURCE_ORDER[b] ?? 500;
    if (orderA !== orderB) return orderA - orderB;
    return a.localeCompare(b);
  });
});

// Stats — global (unfiltered)
const totalRoles = computed(() => roles.value.length);
const totalPermissions = computed(() => permissions.value.length);
const totalMappings = computed(() => {
  return Object.values(rolePermissionsMap.value).reduce(
    (sum, set) => sum + set.size,
    0,
  );
});
const avgPermissionsPerRole = computed(() => {
  if (roles.value.length === 0) return 0;
  return Math.round(totalMappings.value / roles.value.length);
});

// Stats — filter-reactive (Shown)
const shownPermissions = computed(() => filteredPermissions.value.length);
const shownResources = computed(() => sortedResources.value.length);
const shownMappings = computed(() => {
  return filteredPermissions.value.reduce((sum, p) => {
    return (
      sum +
      Object.values(rolePermissionsMap.value).filter((set) => set.has(p.id))
        .length
    );
  }, 0);
});
const shownCoverage = computed(() => {
  const total = filteredPermissions.value.length * roles.value.length;
  if (total === 0) return 0;
  return Math.round((shownMappings.value / total) * 100);
});

async function loadData() {
  isLoading.value = true;
  try {
    const [rolesData, permissionsData] = await Promise.all([
      rolesApi.list({ includeSystem: true }),
      permissionsApi.list({ limit: 200 }),
    ]);
    roles.value = rolesData.data || [];
    permissions.value = permissionsData.data || [];

    // Load permissions for each role
    const permissionPromises = roles.value.map(async (role) => {
      try {
        const response = await rolesApi.getPermissions(role.id);
        return { roleId: role.id, permissions: response.data || [] };
      } catch {
        return { roleId: role.id, permissions: [] };
      }
    });

    const results = await Promise.all(permissionPromises);
    results.forEach(({ roleId, permissions: perms }) => {
      const permIds = new Set<string>();
      perms.forEach((p: any) => {
        if (p && typeof p === "object" && p.id) {
          // Full Permission object — use id directly
          permIds.add(p.id);
        } else if (typeof p === "string" && p) {
          // Legacy: p is a permission name (e.g. "users:read") — match against loaded permissions
          const match = permissions.value.find((perm) => perm.name === p);
          if (match) permIds.add(match.id);
        }
      });
      rolePermissionsMap.value[roleId] = permIds;
    });
  } catch (error) {
    console.error("Failed to load matrix data:", error);
    message.error("Failed to load matrix data");
  } finally {
    isLoading.value = false;
  }
}

function hasPermission(roleId: string, permissionId: string): boolean {
  return rolePermissionsMap.value[roleId]?.has(permissionId) || false;
}

function getRolePermissionCount(roleId: string): number {
  return rolePermissionsMap.value[roleId]?.size || 0;
}

function getPermissionRoleCount(permissionId: string): number {
  return Object.values(rolePermissionsMap.value).filter((set) =>
    set.has(permissionId),
  ).length;
}

function getActionType(
  action: string,
): "success" | "error" | "info" | "warning" | "default" {
  switch (action.toLowerCase()) {
    case "read":
      return "success";
    case "write":
    case "create":
    case "update":
      return "warning";
    case "delete":
      return "error";
    case "admin":
      return "info";
    default:
      return "default";
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="rbac-matrix-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('iam.matrix.title')"
      :subtitle="t('iam.matrix.subtitle')"
      icon="carbon:grid"
    >
      <template #actions>
        <n-button
          :loading="isLoading"
          @click="loadData"
        >
          <template #icon>
            <TfoIcon icon="renew" />
          </template>
          {{ t('iam.matrix.refresh') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards — global totals + filter-reactive (Shown), one 8-card row -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('iam.matrix.stats.totalRoles')"
        :value="totalRoles"
        icon="user-role"
        accent="info"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.totalPermissions')"
        :value="totalPermissions"
        icon="password"
        accent="primary"
        value-color="#3b82f6"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.totalMappings')"
        :value="totalMappings"
        icon="network-3"
        accent="success"
        value-color="#22c55e"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.avgPerRole')"
        :value="avgPermissionsPerRole"
        icon="chart-average"
        accent="info"
        value-color="#06b6d4"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.shownPermissions')"
        :value="shownPermissions"
        icon="magnify"
        accent="warning"
        value-color="#f59e0b"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.shownResources')"
        :value="shownResources"
        icon="folder"
        accent="info"
        value-color="#a855f7"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.shownMappings')"
        :value="shownMappings"
        icon="checkmark-outline"
        accent="success"
        value-color="#10b981"
      />
      <TfoStatCard
        :label="t('iam.matrix.stats.coverage')"
        :value="`${shownCoverage}%`"
        icon="chart-pie"
        accent="info"
        value-color="#06b6d4"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      title="Filter"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="shownPermissions > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ shownPermissions }}</span>
          / {{ totalPermissions }}
        </TfoBadge>
        <div class="filter-buttons">
          <n-button
            type="primary"
            size="small"
            @click="loadData"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </n-button>
          <n-button
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="loadData"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('common.refresh') }}
          </n-button>
        </div>
      </template>

      <div class="filters-bar">
        <TfoTextInput
          v-model:value="searchQuery"
          placeholder="Search permissions..."
          clearable
          class="search-input"
        >
          <template #prefix>
            <TfoIcon icon="search" />
          </template>
        </TfoTextInput>
        <TfoSelect
          v-model:value="selectedResource"
          placeholder="All Resources"
          clearable
          multiple
          filterable
          class="resource-filter"
          :options="availableResourceOptions"
          :max-tag-count="4"
          tag-checkable
        />
      </div>
    </TfoFilterSection>

    <!-- Matrix Legend -->
    <TfoCard class="legend-card">
      <div class="legend-items">
        <div class="legend-item">
          <div class="legend-icon granted">
            <TfoIcon icon="checkmark-filled" />
          </div>
          <span>Permission Granted</span>
        </div>
        <div class="legend-item">
          <div class="legend-icon denied">
            <TfoIcon icon="close" />
          </div>
          <span>Permission Not Granted</span>
        </div>
        <div class="legend-item">
          <n-tag
            type="info"
            size="small"
          >
            System
          </n-tag>
          <span>System Role (Read-only)</span>
        </div>
      </div>
    </TfoCard>

    <!-- Matrix Table -->
    <TfoSectionCard
      title="Role / Permission Matrix"
      icon="grid"
    >
    <n-spin :show="isLoading">
      <div
        v-for="resource in sortedResources"
        :key="resource"
        class="resource-section"
      >
        <div class="resource-header">
          <TfoIcon
            icon="folder"
            class="resource-icon"
          />
          <span class="resource-name">{{ formatResourceLabel(resource) }}</span>
          <n-tag
            size="small"
            round
          >
            {{ permissionsByResource[resource].length }} permissions
          </n-tag>
        </div>

        <div class="matrix-container">
          <table class="matrix-table">
            <thead>
              <tr>
                <th class="permission-header">
                  Permission
                </th>
                <th
                  v-for="role in roles"
                  :key="role.id"
                  class="role-header"
                  :class="{ system: role.isSystem }"
                >
                  <div class="role-header-content">
                    <span class="role-name">{{ role.name }}</span>
                    <n-tag
                      v-if="role.isSystem"
                      size="small"
                      type="info"
                    >
                      System
                    </n-tag>
                    <span class="role-count">{{
                      getRolePermissionCount(role.id)
                    }}</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="permission in permissionsByResource[resource]"
                :key="permission.id"
              >
                <td class="permission-cell">
                  <div class="permission-info">
                    <span class="permission-name">{{ permission.name }}</span>
                    <n-tag
                      :type="getActionType(permission.action)"
                      size="small"
                    >
                      {{ permission.action }}
                    </n-tag>
                  </div>
                  <span class="permission-count">{{ getPermissionRoleCount(permission.id) }} roles</span>
                </td>
                <td
                  v-for="role in roles"
                  :key="`${role.id}-${permission.id}`"
                  class="check-cell"
                  :class="{
                    granted: hasPermission(role.id, permission.id),
                    system: role.isSystem,
                  }"
                >
                  <TfoIcon
                    v-if="hasPermission(role.id, permission.id)"
                    icon="checkmark-filled"
                    class="check-icon granted"
                  />
                  <TfoIcon
                    v-else
                    icon="close"
                    class="check-icon denied"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <div
        v-if="sortedResources.length === 0 && !isLoading"
        class="empty-state"
      >
        <TfoIcon
          icon="grid"
          class="empty-icon"
        />
        <p>No permissions to display</p>
      </div>
    </n-spin>
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/matrix/index.scss"></style>
