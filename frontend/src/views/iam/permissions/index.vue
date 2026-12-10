<script setup lang="ts">
import { ref, onMounted, computed, reactive } from "vue";
import { useI18n } from "vue-i18n";
import { getApiErrorMessage } from "@/utils/api-error";
import { useMessage, useDialog, NModal, NForm, NFormItem } from "naive-ui";

import { permissionsApi } from "@/api/permissions";
import { rolesApi } from "@/api/roles";
import { useAuthStore } from "@/store";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { TfoFilterSection, TfoBadge, TfoCard } from "@/platform";
import type { Permission, CreatePermissionRequest, Role } from "@/types";
import { TfoSelect, TfoTextInput } from "@/platform";

type PermissionFormTab = "general" | "details";

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const permissions = ref<Permission[]>([]);
const roles = ref<Role[]>([]);
const isLoading = ref(false);
const searchQuery = ref("");
const selectedResource = ref<string[]>([]);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const selectedPermission = ref<Permission | null>(null);

// Resource options based on RBAC documentation
const resourceOptions = [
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

// Action options
const actionOptions = [
  { label: "Read", value: "read" },
  { label: "Write", value: "write" },
  { label: "Create", value: "create" },
  { label: "Update", value: "update" },
  { label: "Delete", value: "delete" },
  { label: "Manage", value: "manage" },
  { label: "Assign", value: "assign" },
];

// Forms
const createForm = reactive<CreatePermissionRequest>({
  name: "",
  description: "",
  resource: "",
  action: "",
});

const editForm = reactive({
  name: "",
  description: "",
  resource: "",
  action: "",
});

// Vertical-tabs state for the create/edit modals
const activeCreateTab = ref<PermissionFormTab>("general");
const activeEditTab = ref<PermissionFormTab>("general");

const permissionFormTabs = computed<{ key: PermissionFormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("iam.permissions.form.tabs.general"), icon: "carbon:settings" },
  { key: "details", label: t("iam.permissions.form.tabs.details"), icon: "carbon:information" },
]);

const permissionTabDescriptions = computed<Record<PermissionFormTab, string>>(() => ({
  general: t("iam.permissions.form.tabDesc.general"),
  details: t("iam.permissions.form.tabDesc.details"),
}));

// Permissions check
const canCreate = computed(() => authStore.hasPermission("permissions:write"));
const canEdit = computed(() => authStore.hasPermission("permissions:write"));
const canDelete = computed(() => authStore.hasPermission("permissions:write"));

// Priority order mirrors resourceOptions array order exactly
const RESOURCE_PRIORITY: Record<string, number> = {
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
};

// Get unique resources
const resources = computed(() => {
  const resourceSet = new Set(
    permissions.value.map((p) => p.resource || "other"),
  );
  return Array.from(resourceSet).sort((a, b) => {
    const pa = RESOURCE_PRIORITY[a] ?? 99;
    const pb = RESOURCE_PRIORITY[b] ?? 99;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
});

// Stats
const totalPermissions = computed(() => permissions.value.length);
const totalResources = computed(() => resources.value.length);
const readPermissions = computed(
  () =>
    permissions.value.filter((p) => p.action.toLowerCase() === "read").length,
);
const writePermissions = computed(
  () =>
    permissions.value.filter((p) =>
      ["write", "create", "update", "delete"].includes(p.action.toLowerCase()),
    ).length,
);

// Filter permissions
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
        p.description?.toLowerCase().includes(query) ||
        p.resource?.toLowerCase().includes(query),
    );
  }

  return result;
});

// Group by resource
const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  filteredPermissions.value.forEach((p) => {
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

// Sorted array of [resource, perms] pairs — follows RESOURCE_PRIORITY order
const sortedPermissionGroups = computed(() => {
  return Object.entries(permissionsByResource.value).sort(([a], [b]) => {
    const pa = RESOURCE_PRIORITY[a] ?? 99;
    const pb = RESOURCE_PRIORITY[b] ?? 99;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
});

async function loadPermissions() {
  isLoading.value = true;
  try {
    const [permissionsResponse, rolesResponse] = await Promise.all([
      permissionsApi.list({ limit: 200 }),
      rolesApi.list({ includeSystem: true }),
    ]);
    permissions.value = permissionsResponse.data || [];
    roles.value = rolesResponse.data || [];
  } catch (error) {
    console.error("Failed to load permissions:", error);
    message.error("Failed to load permissions");
  } finally {
    isLoading.value = false;
  }
}

function openCreateModal() {
  createForm.name = "";
  createForm.description = "";
  createForm.resource = "";
  createForm.action = "";
  activeCreateTab.value = "general";
  showCreateModal.value = true;
}

function openEditModal(permission: Permission) {
  selectedPermission.value = permission;
  editForm.name = permission.name;
  editForm.description = permission.description || "";
  editForm.resource = permission.resource;
  editForm.action = permission.action;
  activeEditTab.value = "general";
  showEditModal.value = true;
}

function generatePermissionName() {
  if (createForm.resource && createForm.action) {
    createForm.name = `${createForm.resource}:${createForm.action}`;
  }
}

async function handleCreatePermission() {
  if (!createForm.name || !createForm.resource || !createForm.action) {
    message.warning("Please fill in all required fields");
    return;
  }

  isCreating.value = true;
  try {
    await permissionsApi.create(createForm);
    message.success("Permission created successfully");
    showCreateModal.value = false;
    await loadPermissions();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, "Failed to create permission"));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdatePermission() {
  if (!selectedPermission.value) return;

  isUpdating.value = true;
  try {
    await permissionsApi.update(selectedPermission.value.id, {
      name: editForm.name,
      description: editForm.description,
      resource: editForm.resource,
      action: editForm.action,
    });
    message.success("Permission updated successfully");
    showEditModal.value = false;
    await loadPermissions();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, "Failed to update permission"));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeletePermission(permission: Permission) {
  dialog.warning({
    title: "Delete Permission",
    content: `Are you sure you want to delete "${permission.name}"? This may affect roles using this permission.`,
    positiveText: "Delete",
    negativeText: "Cancel",
    onPositiveClick: async () => {
      try {
        await permissionsApi.delete(permission.id);
        message.success("Permission deleted successfully");
        await loadPermissions();
      } catch (error) {
        console.error("Failed to delete permission:", error);
        message.error("Failed to delete permission");
      }
    },
  });
}

// Color palette — each resource gets a unique color by hash index
const BADGE_PALETTE: [string, string, string][] = [
  ["#eef2ff", "#4f46e5", "#a5b4fc"], // indigo
  ["#eff6ff", "#2563eb", "#93c5fd"], // blue
  ["#f5f3ff", "#7c3aed", "#c4b5fd"], // violet
  ["#fdf2f8", "#db2777", "#f9a8d4"], // pink
  ["#f0fdfa", "#0d9488", "#5eead4"], // teal
  ["#ecfeff", "#0891b2", "#67e8f9"], // cyan
  ["#fffbeb", "#d97706", "#fcd34d"], // amber
  ["#ecfdf5", "#059669", "#6ee7b7"], // emerald
  ["#fff1f2", "#e11d48", "#fda4af"], // rose
  ["#f0fdf4", "#16a34a", "#86efac"], // green
  ["#faf5ff", "#9333ea", "#d8b4fe"], // purple
  ["#fff7ed", "#ea580c", "#fdba74"], // orange
  ["#fefce8", "#ca8a04", "#fde047"], // yellow
  ["#e0f2fe", "#0284c7", "#7dd3fc"], // sky
  ["#fef2f2", "#dc2626", "#fca5a5"], // red
  ["#fdf4ff", "#a21caf", "#e879f9"], // fuchsia
  ["#e0e7ff", "#4338ca", "#a5b4fc"], // indigo-dark
  ["#ccfbf1", "#0f766e", "#5eead4"], // teal-dark
];

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function badgeStyle(resource: string | number): Record<string, string> {
  const key = String(resource).toLowerCase();
  const c = BADGE_PALETTE[hashString(key) % BADGE_PALETTE.length];
  return {
    display: "inline-flex",
    "align-items": "center",
    "justify-content": "center",
    "min-width": "24px",
    height: "24px",
    padding: "0 8px",
    "border-radius": "12px",
    "font-size": "12px",
    "font-weight": "700",
    "line-height": "1",
    "background-color": c[0],
    color: c[1],
    border: `1px solid ${c[2]}`,
  };
}

function getActionColor(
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
  loadPermissions();
});
</script>

<template>
  <div class="rbac-permissions-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('iam.permissions.title')"
      :subtitle="t('iam.permissions.subtitle')"
      icon="carbon:checkmark"
    >
      <template #actions>
        <n-button
          v-if="canCreate"
          type="primary"
          @click="openCreateModal"
        >
          <template #icon>
            <TfoIcon icon="add" />
          </template>
          {{ t('iam.permissions.create') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- Stat Panels -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('iam.permissions.stats.totalRoles')"
        :value="roles.length"
        icon="user-role"
        accent="info"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        :label="t('iam.permissions.stats.totalPermissions')"
        :value="totalPermissions"
        icon="password"
        accent="primary"
        value-color="#3b82f6"
      />
      <TfoStatCard
        :label="t('iam.permissions.stats.totalResources')"
        :value="totalResources"
        icon="folder"
        accent="info"
        value-color="#06b6d4"
      />
      <TfoStatCard
        :label="t('iam.permissions.stats.shown')"
        :value="filteredPermissions.length"
        icon="magnify"
        accent="success"
        value-color="#22c55e"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      title="Filter"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="filteredPermissions.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredPermissions.length }}</span>
          / {{ totalPermissions }}
        </TfoBadge>
        <div class="filter-buttons">
          <n-button
            type="primary"
            size="small"
            @click="loadPermissions"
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
            @click="loadPermissions"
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
          :placeholder="t('iam.permissions.searchPlaceholder')"
          clearable
          class="search-input"
        >
          <template #prefix>
            <TfoIcon icon="search" />
          </template>
        </TfoTextInput>
        <TfoSelect
          v-model:value="selectedResource"
          :placeholder="t('iam.permissions.allResources')"
          clearable
          multiple
          class="resource-filter"
          :options="resources.map((r) => ({ label: r, value: r }))"
        />
      </div>
    </TfoFilterSection>

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('iam.permissions.form.title.create')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :segmented="{ footer: 'soft' }"
    >
      <NForm
        :model="createForm"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeCreateTab"
          :tabs="permissionFormTabs"
          :descriptions="permissionTabDescriptions"
          boxed
        >
          <template #general>
            <n-grid
              :cols="2"
              :x-gap="16"
            >
              <n-gi>
                <NFormItem
                  :label="t('iam.permissions.form.labels.resource')"
                  required
                >
                  <TfoSelect
                    v-model:value="createForm.resource"
                    :placeholder="t('iam.permissions.form.placeholders.resource')"
                    :options="resourceOptions"
                    filterable
                    tag
                    @update:value="generatePermissionName"
                  />
                </NFormItem>
              </n-gi>
              <n-gi>
                <NFormItem
                  :label="t('iam.permissions.form.labels.action')"
                  required
                >
                  <TfoSelect
                    v-model:value="createForm.action"
                    :placeholder="t('iam.permissions.form.placeholders.action')"
                    :options="actionOptions"
                    filterable
                    tag
                    @update:value="generatePermissionName"
                  />
                </NFormItem>
              </n-gi>
            </n-grid>
            <NFormItem
              :label="t('iam.permissions.form.labels.name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('iam.permissions.form.placeholders.name')"
              />
            </NFormItem>
          </template>
          <template #details>
            <NFormItem :label="t('iam.permissions.form.labels.description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('iam.permissions.form.placeholders.description')"
                :rows="3"
              />
            </NFormItem>
          </template>
        </TfoVerticalTabs>
      </NForm>
      <template #footer>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="showCreateModal = false"
          >
            <template #icon>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="isCreating"
            @click="handleCreatePermission"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ t('iam.permissions.form.createSubmit') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('iam.permissions.form.title.edit')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :segmented="{ footer: 'soft' }"
    >
      <NForm
        :model="editForm"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="activeEditTab"
          :tabs="permissionFormTabs"
          :descriptions="permissionTabDescriptions"
          boxed
        >
          <template #general>
            <n-grid
              :cols="2"
              :x-gap="16"
            >
              <n-gi>
                <NFormItem
                  :label="t('iam.permissions.form.labels.resource')"
                  required
                >
                  <TfoSelect
                    v-model:value="editForm.resource"
                    :placeholder="t('iam.permissions.form.placeholders.resource')"
                    :options="resourceOptions"
                    filterable
                    tag
                  />
                </NFormItem>
              </n-gi>
              <n-gi>
                <NFormItem
                  :label="t('iam.permissions.form.labels.action')"
                  required
                >
                  <TfoSelect
                    v-model:value="editForm.action"
                    :placeholder="t('iam.permissions.form.placeholders.action')"
                    :options="actionOptions"
                    filterable
                    tag
                  />
                </NFormItem>
              </n-gi>
            </n-grid>
            <NFormItem
              :label="t('iam.permissions.form.labels.name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                :placeholder="t('iam.permissions.form.placeholders.name')"
              />
            </NFormItem>
          </template>
          <template #details>
            <NFormItem :label="t('iam.permissions.form.labels.description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('iam.permissions.form.placeholders.description')"
                :rows="3"
              />
            </NFormItem>
          </template>
        </TfoVerticalTabs>
      </NForm>
      <template #footer>
        <div class="tfo-modal-footer">
          <NButton
            type="primary"
            ghost
            @click="showEditModal = false"
          >
            <template #icon>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </NButton>
          <NButton
            type="primary"
            :loading="isUpdating"
            @click="handleUpdatePermission"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ t('common.saveChanges') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Permissions Grid -->
    <n-spin :show="isLoading">
      <div class="permissions-grid">
        <TfoCard
          v-for="[resource, perms] in sortedPermissionGroups"
          :key="resource"
          class="resource-card"
        >
          <template #header>
            <div class="resource-header">
              <TfoIcon
                icon="folder"
                class="resource-icon"
              />
              <span class="resource-name">{{ resource }}</span>
              <span :style="badgeStyle(resource)">
                {{ perms.length }}
              </span>
            </div>
          </template>

          <div class="permissions-list">
            <div
              v-for="permission in perms"
              :key="permission.id"
              class="permission-item"
              :data-action="permission.action.toLowerCase()"
            >
              <div class="permission-main">
                <div class="permission-info">
                  <div class="permission-name">
                    <TfoIcon
                      icon="password"
                      class="permission-icon"
                    />
                    {{ permission.name }}
                  </div>
                  <div class="permission-description">
                    {{ permission.description || "No description" }}
                  </div>
                </div>
                <n-tag
                  :type="getActionColor(permission.action)"
                  size="small"
                >
                  {{ permission.action }}
                </n-tag>
              </div>
              <div class="permission-actions">
                <n-button
                  v-if="canEdit"
                  size="tiny"
                  quaternary
                  @click="openEditModal(permission)"
                >
                  <template #icon>
                    <TfoIcon icon="edit" />
                  </template>
                </n-button>
                <n-button
                  v-if="canDelete"
                  size="tiny"
                  quaternary
                  type="error"
                  @click="handleDeletePermission(permission)"
                >
                  <template #icon>
                    <TfoIcon icon="trash-can" />
                  </template>
                </n-button>
              </div>
            </div>
          </div>
        </TfoCard>
      </div>

      <div
        v-if="sortedPermissionGroups.length === 0 && !isLoading"
        class="empty-state"
      >
        <TfoIcon
          icon="search"
          class="empty-icon"
        />
        <p>No permissions found</p>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/permissions/index.scss"></style>
