<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoSectionCard, TfoKeyValueGrid, TfoDataTable, timeCell, TfoButton } from "@/platform";
import { usersApi } from "@/api/users";
import { rolesApi } from "@/api/roles";
import { organizationsApi } from "@/api/organizations";
import { tenantsApi } from "@/api/tenants";
import { auditApi } from "@/api/audit";
import { useAuthStore } from "@/store";
import { formatDateTime } from "@/utils/format";
import type { User, Role, Permission, Organization, Tenant, AuditLog } from "@/types";
import { TfoForm, TfoFormItem, TfoSelect, TfoTextInput } from "@/platform";

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const authStore = useAuthStore();

const user = ref<User | null>(null);
const userRoles = ref<Role[]>([]);
const allRoles = ref<Role[]>([]);
const userPermissions = ref<Permission[]>([]);
const organizations = ref<Organization[]>([]);
const tenantsList = ref<Tenant[]>([]);
const recentAuditLogs = ref<AuditLog[]>([]);
const isLoading = ref(false);
const isSaving = ref(false);

const userId = computed(() => route.params.id as string);
const canEdit = computed(() => authStore.hasPermission("users:write"));
const isSelf = computed(() => authStore.currentUser?.id === userId.value);
const isSuperAdmin = computed(() => authStore.hasRole("super_administrator"));
const viewedUserIsSuperAdmin = computed(() =>
  userRoles.value.some((r) => r.name === "Super Administrator"),
);

// Cannot manage roles of a superadmin unless you are also superadmin; cannot manage own roles
const canManageRoles = computed(() => {
  if (!canEdit.value || isSelf.value) return false;
  if (viewedUserIsSuperAdmin.value && !isSuperAdmin.value) return false;
  return true;
});

const formData = ref({
  firstName: "",
  lastName: "",
  timezone: "UTC",
  locale: "en-US",
});

async function loadUser() {
  isLoading.value = true;
  try {
    const [userResult, rolesData, allRolesData, orgsData, tenantsData] =
      await Promise.allSettled([
        usersApi.get(userId.value),
        usersApi.getRoles(userId.value),
        rolesApi.list({ includeSystem: true } as any),
        organizationsApi.list({ limit: 200 }),
        tenantsApi.list({ limit: 200 }),
      ]);

    if (userResult.status === "fulfilled") {
      user.value = userResult.value;
    }
    userRoles.value = rolesData.status === "fulfilled" ? (rolesData.value.data || []) : [];
    allRoles.value = allRolesData.status === "fulfilled" ? (allRolesData.value.data || []) : [];
    organizations.value = orgsData.status === "fulfilled" ? (orgsData.value.data || []) : [];
    tenantsList.value = tenantsData.status === "fulfilled" ? (tenantsData.value.data || []) : [];

    // Fetch recent audit logs for this user
    try {
      const auditResult = await auditApi.listAuditLogs({
        userId: userId.value,
        limit: 20,
        sortBy: "timestamp",
        sortOrder: "desc",
      });
      recentAuditLogs.value = auditResult.data || [];
    } catch {
      recentAuditLogs.value = [];
    }

    // Fetch permissions from each assigned role and merge
    const mergedPerms: Permission[] = [];
    const seenIds = new Set<string>();
    for (const role of userRoles.value) {
      try {
        const rolePermsData = await rolesApi.getPermissions(role.id);
        const perms = rolePermsData.data || [];
        for (const p of perms) {
          if (!seenIds.has(p.id)) {
            seenIds.add(p.id);
            mergedPerms.push(p);
          }
        }
      } catch {
        // Fallback: try embedded permissions on role object
        const embedded = (role as any).permissions ?? [];
        for (const p of embedded) {
          if (p.id && !seenIds.has(p.id)) {
            seenIds.add(p.id);
            mergedPerms.push(p);
          }
        }
      }
    }
    userPermissions.value = mergedPerms;

    if (user.value) {
      formData.value = {
        firstName: user.value.firstName || "",
        lastName: user.value.lastName || "",
        timezone: user.value.timezone || "UTC",
        locale: user.value.locale || "en-US",
      };
    }
  } catch (error) {
    console.error("Failed to load user:", error);
  } finally {
    isLoading.value = false;
  }
}

async function saveUser() {
  if (!canEdit.value) return;

  isSaving.value = true;
  try {
    await usersApi.update(userId.value, formData.value);
    await loadUser();
  } catch (error) {
    console.error("Failed to save user:", error);
  } finally {
    isSaving.value = false;
  }
}

// Normalize permission — parse resource/action from name if missing (e.g. "users:read")
function normalizePermission(p: any): Permission {
  if (p.resource && p.action) return p;
  const parts = (p.name || "").split(":");
  return {
    ...p,
    resource: p.resource || parts[0] || "other",
    action: p.action || parts[1] || "manage",
  };
}

// Group merged permissions by resource
const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  userPermissions.value.forEach((raw) => {
    const p = normalizePermission(raw);
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

// Derive last activity from audit logs if user entity fields are stale
const lastActivity = computed(() => {
  if (user.value?.lastLoginAt) return formatDateTime(user.value.lastLoginAt);
  if (recentAuditLogs.value.length > 0) {
    const ts = recentAuditLogs.value[0].timestamp;
    return formatDateTime(typeof ts === "number" ? new Date(ts).toISOString() : ts);
  }
  return null;
});

const activityCount = computed(() => {
  if (user.value?.loginCount) return user.value.loginCount;
  return recentAuditLogs.value.length;
});

function getActionColor(action?: string): string {
  if (!action) return "#6b7280";
  switch (action.toLowerCase()) {
    case "create":
      return "#f59e0b";
    case "read":
      return "#10b981";
    case "update":
      return "#3b82f6";
    case "delete":
      return "#ef4444";
    case "manage":
      return "#8b5cf6";
    default:
      return "#6b7280";
  }
}

async function assignRole(roleId: string) {
  try {
    await usersApi.assignRole(userId.value, roleId);
    await loadUser();
  } catch (error) {
    console.error("Failed to assign role:", error);
  }
}

async function revokeRole(roleId: string) {
  try {
    await usersApi.revokeRole(userId.value, roleId);
    await loadUser();
  } catch (error) {
    console.error("Failed to revoke role:", error);
  }
}

function getOrgName(id?: string) {
  return id ? (organizations.value.find((o) => o.id === id)?.name ?? "—") : "—";
}

function getTenantName(id?: string) {
  return id ? (tenantsList.value.find((t) => t.id === id)?.name ?? "—") : "—";
}

function getResultColor(result: string): string {
  return result === "SUCCESS" ? "#10b981" : "#ef4444";
}

// ==================== KEY/VALUE + TABLE MODELS ====================

// Activity & Security — static info rows (key/value).
const activityInfoRows = computed(() => [
  { label: "Last Activity", value: lastActivity.value ?? "Never" },
  { label: "Activity Count", value: activityCount.value },
  { label: "MFA", value: user.value?.mfaEnabled ? "Enabled" : "Disabled" },
  {
    label: "Email Status",
    value: user.value?.emailVerified ? "Verified" : "Not Verified",
  },
  {
    label: "Created",
    value: user.value ? formatDateTime(user.value.createdAt) : "—",
    mono: true,
  },
  {
    label: "Updated",
    value: user.value ? formatDateTime(user.value.updatedAt) : "—",
    mono: true,
  },
]);

// Recent audit activity — a real row list.
const auditColumns = computed<DataTableColumns<AuditLog>>(() => [
  {
    title: "Result",
    subtitle: t('iam.users.detail.audit.result'),
    key: "result",
    width: 120,
    render: (row) =>
      h(
        NTag,
        {
          size: "tiny",
          bordered: false,
          style: {
            background: getResultColor(row.result) + "18",
            color: getResultColor(row.result),
            fontWeight: 600,
          },
        },
        { default: () => row.result },
      ),
  },
  { title: "Action", subtitle: t('iam.users.detail.audit.action'), key: "action", minWidth: 160 },
  {
    title: "Time",
    subtitle: t('iam.users.detail.audit.time'),
    key: "timestamp",
    width: 150,
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: "IP",
    subtitle: t('iam.users.detail.audit.ip'),
    key: "ipAddress",
    width: 130,
    render: (row) =>
      row.ipAddress ? h("code", { class: "text-xs" }, row.ipAddress) : "—",
  },
  {
    title: "Request",
    subtitle: t('iam.users.detail.audit.request'),
    key: "requestPath",
    minWidth: 200,
    render: (row) => {
      if (!row.requestPath) return "—";
      const children = [];
      if (row.requestMethod) {
        children.push(
          h(
            NTag,
            { size: "tiny", bordered: false, type: "info" },
            { default: () => row.requestMethod },
          ),
        );
      }
      children.push(h("code", { class: "text-xs" }, ` ${row.requestPath}`));
      return h("div", { class: "flex items-center gap-1" }, children);
    },
  },
  {
    title: "Duration",
    subtitle: t('iam.users.detail.audit.duration'),
    key: "durationMs",
    width: 110,
    render: (row) =>
      row.durationMs ? h("code", { class: "text-xs" }, `${row.durationMs}ms`) : "—",
  },
  {
    title: "Status",
    subtitle: t('iam.users.detail.audit.status'),
    key: "status",
    width: 120,
    render: (row) => {
      const code = (row.metadata as any)?.statusCode;
      if (!code) return "—";
      return h(
        NTag,
        { size: "tiny", bordered: false, type: code < 400 ? "success" : "error" },
        { default: () => code },
      );
    },
  },
]);

// Organization & Tenant — key/value info.
const orgTenantRows = computed(() => {
  const orgName = getOrgName(user.value?.organizationId);
  const tenantName = getTenantName(user.value?.tenantId);
  return [
    { label: "Organization", value: orgName === "—" ? "Not assigned" : orgName },
    { label: "Tenant", value: tenantName === "—" ? "Not assigned" : tenantName },
    { label: "User ID", value: user.value?.id ?? "—", mono: true },
  ];
});

// Permissions — flattened row list (grouped by resource via a Resource column).
type PermissionRow = Permission & { resourceGroup: string };
const permissionRows = computed<PermissionRow[]>(() => {
  const rows: PermissionRow[] = [];
  for (const [resource, permissions] of Object.entries(
    permissionsByResource.value,
  )) {
    for (const p of permissions) {
      rows.push({ ...p, resourceGroup: resource });
    }
  }
  return rows;
});

const permissionColumns = computed<DataTableColumns<PermissionRow>>(() => [
  {
    title: "Resource",
    subtitle: t('iam.users.detail.perm.resource'),
    key: "resourceGroup",
    width: 150,
    render: (row) =>
      h(
        NTag,
        { size: "small", bordered: false, type: "info" },
        {
          default: () => row.resourceGroup,
          icon: () => h(TfoIcon, { icon: "folder", style: "font-size: 12px" }),
        },
      ),
  },
  { title: "Permission", subtitle: t('iam.users.detail.perm.permission'), key: "name", minWidth: 180 },
  {
    title: "Action",
    subtitle: t('iam.users.detail.perm.action'),
    key: "action",
    width: 110,
    render: (row) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          style: {
            background: getActionColor(row.action) + "20",
            color: getActionColor(row.action),
            fontWeight: 600,
          },
        },
        { default: () => row.action },
      ),
  },
  {
    title: "Description",
    subtitle: t('iam.users.detail.perm.description'),
    key: "description",
    minWidth: 200,
    render: (row) => row.description || "—",
  },
]);

function goBack() {
  router.push({ name: "IAMUsers" });
}

onMounted(() => {
  loadUser();
});
</script>

<template>
  <div class="user-detail-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('iam.users.detail.title')"
      :subtitle="t('iam.users.detail.subtitle')"
    >
      <template #prepend>
        <TfoButton
          variant="ghost"
          size="sm"
          icon-only
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon icon="arrow-left" />
          </template>
        </TfoButton>
      </template>
      <template #actions>
        <TfoButton
          v-if="user && canEdit"
          variant="primary"
          :disabled="isSaving"
          @click="saveUser"
        >
          <template #icon-left>
            <TfoIcon icon="save" />
          </template>
          {{ t('common.saveChanges') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Loading -->
    <div
      v-if="isLoading"
      style="display: flex; justify-content: center; padding: 80px 0;"
    >
      <n-spin size="large" />
    </div>

    <!-- Content -->
    <div
      v-if="user"
      class="content-layout"
    >
      <!-- User Profile Card -->
      <div class="profile-section">
        <div class="profile-card">
          <div class="profile-header">
            <div class="user-avatar-large">
              {{
                user.firstName?.charAt(0) ||
                  user.email?.charAt(0)?.toUpperCase() || "?"
              }}
            </div>
            <div class="profile-info">
              <div class="profile-name">
                <h2>{{ user.firstName }} {{ user.lastName }}</h2>
                <n-tag
                  v-if="
                    user.email === 'superadmin.telemetryflow@telemetryflow.id'
                  "
                  type="warning"
                  size="small"
                  :bordered="false"
                  class="superadmin-badge"
                >
                  <TfoIcon
                    icon="star-filled"
                    :width="11"
                    :height="11"
                  />
                  SUPERADMIN
                </n-tag>
              </div>
              <n-tag
                size="medium"
                :bordered="false"
                style="
                    font-size: 12px;
                    padding: 4px 10px;
                    background: rgba(99, 102, 241, 0.1);
                    color: var(--n-text-color-2);
                    font-family: monospace;
                    margin-bottom: 8px;
                  "
              >
                {{ user.email }}
              </n-tag>
              <div class="profile-badges">
                <n-tag
                  :type="user.isActive ? 'success' : 'error'"
                  size="small"
                >
                  {{ user.isActive ? "Active" : "Inactive" }}
                </n-tag>
                <n-tag
                  v-if="user.emailVerified"
                  type="success"
                  size="small"
                >
                  <template #icon>
                    <TfoIcon icon="checkmark-filled" />
                  </template>
                  Verified
                </n-tag>
                <n-tag
                  v-if="user.mfaEnabled"
                  type="info"
                  size="small"
                >
                  <template #icon>
                    <TfoIcon icon="security" />
                  </template>
                  MFA Enabled
                </n-tag>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Content grid: User Information | Roles (half/half),
           then Activity & Security, Permissions, Organization & Tenant (full-width). -->
      <div class="detail-grid">
        <!-- User Information -->
        <TfoSectionCard
          class="grid-order-1"
          title="User Information"
          icon="user"
        >
            <TfoForm
              :disabled="!canEdit || isSaving"
              label-placement="left"
              label-width="120"
            >
              <TfoFormItem label="First Name">
                <TfoTextInput
                  v-model:value="formData.firstName"
                  placeholder="First name"
                />
              </TfoFormItem>
              <TfoFormItem label="Last Name">
                <TfoTextInput
                  v-model:value="formData.lastName"
                  placeholder="Last name"
                />
              </TfoFormItem>
              <TfoFormItem label="Username">
                <TfoTextInput
                  :value="user.username"
                  disabled
                />
              </TfoFormItem>
              <TfoFormItem label="Email">
                <TfoTextInput
                  :value="user.email"
                  disabled
                />
              </TfoFormItem>
              <TfoFormItem label="Timezone">
                <TfoSelect
                  v-model:value="formData.timezone"
                  :options="[
                    { label: 'UTC', value: 'UTC' },
                    { label: 'America/New_York', value: 'America/New_York' },
                    { label: 'Europe/London', value: 'Europe/London' },
                    { label: 'Asia/Tokyo', value: 'Asia/Tokyo' },
                    { label: 'Asia/Jakarta', value: 'Asia/Jakarta' },
                  ]"
                />
              </TfoFormItem>
              <TfoFormItem label="Locale">
                <TfoSelect
                  v-model:value="formData.locale"
                  :options="[
                    { label: 'English (US)', value: 'en-US' },
                    { label: 'English (UK)', value: 'en-GB' },
                    { label: 'Indonesian', value: 'id-ID' },
                    { label: 'Japanese', value: 'ja-JP' },
                  ]"
                />
              </TfoFormItem>
            </TfoForm>
        </TfoSectionCard>

        <!-- Activity & Security (full-width: its Recent Activity table needs room) -->
        <TfoSectionCard
          class="card-full grid-order-3"
          title="Activity & Security"
          icon="activity"
        >
          <div class="table-content activity-scroll">
            <TfoKeyValueGrid
              :items="activityInfoRows"
              :columns="3"
            />
            <TfoDataTable
              :title="t('iam.users.detail.table.recent')"
              :subtitle="t('iam.users.detail.table.recentSub')"
              icon="recently-viewed"
              :columns="auditColumns"
              :data="recentAuditLogs"
              :row-key="(row: AuditLog) => row.id"
              :page-size="20"
              show-count
              :count-label="t('iam.users.detail.table.recentCount')"
              searchable
              :search-placeholder="t('iam.users.detail.table.recentSearch')"
              exportable
              export-filename="user-activity"
              :scroll-x="990"
              empty-icon="recently-viewed"
              :empty-title="t('iam.users.detail.table.recentEmpty')"
            />
          </div>
        </TfoSectionCard>

        <!-- Organization & Tenant -->
        <TfoSectionCard
          class="card-full grid-order-5"
          title="Organization & Tenant"
          icon="enterprise"
        >
          <div class="table-content">
            <TfoKeyValueGrid
              :items="orgTenantRows"
              :columns="3"
            />
          </div>
        </TfoSectionCard>

        <!-- Roles -->
        <TfoSectionCard
          class="grid-order-2"
          title="Roles"
          icon="user-role"
        >
          <template #actions>
            <n-tag
              :bordered="false"
              size="small"
              type="info"
            >
              {{ userRoles.length }} assigned
            </n-tag>
          </template>
          <div class="scrollable-table roles-grid-content">
            <div
              v-if="userRoles.length > 0"
              class="roles-grid"
            >
              <div
                v-for="role in userRoles"
                :key="role.id"
                class="role-card"
              >
                <div class="role-card-icon">
                  <TfoIcon
                    icon="user-role"
                    :width="20"
                    :height="20"
                  />
                </div>
                <div class="role-card-body">
                  <div class="role-card-header">
                    <span class="role-card-name">{{ role.name }}</span>
                    <n-tag
                      v-if="role.isSystem"
                      size="tiny"
                      type="info"
                      :bordered="false"
                    >
                      System
                    </n-tag>
                  </div>
                  <p
                    v-if="role.description"
                    class="role-card-desc"
                  >
                    {{ role.description }}
                  </p>
                </div>
                <TfoButton
                  v-if="canManageRoles"
                  size="sm"
                  variant="danger"
                  @click="revokeRole(role.id)"
                >
                  <template #icon-left>
                    <TfoIcon icon="subtract" />
                  </template>
                  {{ t('common.revoke') }}
                </TfoButton>
              </div>
            </div>
            <div
              v-else
              class="empty-state-sm"
            >
              <TfoIcon icon="user-role" />
              <span>No roles assigned</span>
            </div>
          </div>
          <div
            v-if="canManageRoles"
            class="role-assign-footer"
          >
            <TfoSelect
              placeholder="Assign role..."
              :options="allRoles.filter((r) => !userRoles.some((ur) => ur.id === r.id)).map((r) => ({ label: r.name, value: r.id }))"
              clearable
              size="small"
              @update:value="assignRole"
            />
          </div>
        </TfoSectionCard>

        <!-- Permissions (full-width: its permissions table needs room) -->
        <TfoSectionCard
          class="card-full grid-order-4"
          title="Permissions"
          icon="password"
        >
          <template #actions>
            <n-tag
              :bordered="false"
              size="small"
              type="info"
            >
              {{ userPermissions.length }} from {{ userRoles.length }} role{{ userRoles.length !== 1 ? 's' : '' }}
            </n-tag>
          </template>
          <div class="table-content">
            <TfoDataTable
              :title="t('iam.users.detail.table.perms')"
              :subtitle="t('iam.users.detail.table.permsSub')"
              icon="password"
              :columns="permissionColumns"
              :data="permissionRows"
              :row-key="(row: PermissionRow) => row.id"
              :page-size="20"
              show-count
              :count-label="t('iam.users.detail.table.permsCount')"
              searchable
              :search-placeholder="t('iam.users.detail.table.permsSearch')"
              exportable
              export-filename="user-permissions"
              :scroll-x="640"
              empty-icon="password"
              :empty-title="t('iam.users.detail.table.permsEmpty')"
              :empty-description="t('iam.users.detail.table.permsEmptyDesc')"
            />
          </div>
        </TfoSectionCard>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/detail.scss"></style>
