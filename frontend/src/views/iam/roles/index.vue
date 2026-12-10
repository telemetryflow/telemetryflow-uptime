<script setup lang="ts">
import { ref, onMounted, computed, reactive, h } from "vue";
import { useI18n } from "vue-i18n";
import { getApiErrorMessage } from "@/utils/api-error";
import type { EChartsOption } from "echarts";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoFilterSection, TfoSectionCard, TfoVerticalTabs } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import {
  useMessage,
  useDialog,
  NTag,
  NButton,
  NDropdown,
  NText,
  NModal,
  NForm,
  NFormItem,
} from "naive-ui";
import PermissionsModal from "./PermissionsModal.vue";
import { rolesApi } from "@/api/roles";
import { permissionsApi } from "@/api/permissions";
import { useAuthStore } from "@/store";
import type { Role, Permission, CreateRoleRequest } from "@/types";
import { withSortableColumns } from "@/utils";
import { timeCell, createActionColumn } from "@/platform";
import type { DataTableColumns } from "naive-ui";
type RoleColumn = DataTableColumns<Role>[number] & { subtitle?: string };
import { formatDateTime } from "@/utils/format";
import { TfoTextInput } from "@/platform";

type RoleFormTab = "general" | "details";

const { t } = useI18n();

const authStore = useAuthStore();
const message = useMessage();
const dialog = useDialog();

const roles = ref<Role[]>([]);
const allPermissions = ref<Permission[]>([]);
const selectedRole = ref<Role | null>(null);
const rolePermissions = ref<Permission[]>([]);
const roleUsers = ref<number>(0);
const isLoading = ref(false);
const isLoadingPermissions = ref(false);
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showPermissionsModal = ref(false);
const isCreating = ref(false);
const isUpdating = ref(false);
const searchQuery = ref("");

// View mode
const viewMode = ref<"grid" | "table">("table");

// Pagination
const page = ref(1);
const pageSize = ref(10);

// Role tier mapping
const roleTierMap: Record<
  string,
  { tier: number; color: string; icon: string }
> = {
  super_admin: { tier: 1, color: "#f59e0b", icon: "star-filled" },
  admin: { tier: 2, color: "#8b5cf6", icon: "user-admin" },
  administrator: { tier: 2, color: "#8b5cf6", icon: "user-admin" },
  developer: { tier: 3, color: "#3b82f6", icon: "code" },
  viewer: { tier: 4, color: "#10b981", icon: "magnify" },
  demo: { tier: 5, color: "#6b7280", icon: "demo" },
};

// Create form
const createForm = reactive<CreateRoleRequest>({
  name: "",
  description: "",
});

// Edit form
const editForm = reactive({
  name: "",
  description: "",
});

// Vertical-tabs state for the create/edit modals
const activeCreateTab = ref<RoleFormTab>("general");
const activeEditTab = ref<RoleFormTab>("general");

const roleFormTabs = computed<{ key: RoleFormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("iam.roles.form.tabs.general"), icon: "carbon:settings" },
  { key: "details", label: t("iam.roles.form.tabs.details"), icon: "carbon:information" },
]);

const createTabDescriptions = computed<Record<RoleFormTab, string>>(() => ({
  general: t("iam.roles.form.tabDesc.general"),
  details: t("iam.roles.form.tabDesc.details.create"),
}));

const editTabDescriptions = computed<Record<RoleFormTab, string>>(() => ({
  general: t("iam.roles.form.tabDesc.general"),
  details: t("iam.roles.form.tabDesc.details.edit"),
}));

// Permissions
const canCreate = computed(() => authStore.hasPermission("roles:write"));
const canEdit = computed(() => authStore.hasPermission("roles:write"));
const canDelete = computed(() => authStore.hasPermission("roles:delete"));

// Stats
const totalRoles = computed(() => roles.value.length);
const systemRoles = computed(
  () => roles.value.filter((r) => r.isSystem).length,
);
const customRoles = computed(
  () => roles.value.filter((r) => !r.isSystem).length,
);
const avgPermissionsPerRole = computed(() => {
  if (roles.value.length === 0) return 0;
  const totalPerms = roles.value.reduce(
    (sum, r) => sum + (r.permissions?.length || 0),
    0,
  );
  return Math.round(totalPerms / roles.value.length);
});

// Filtered roles
const filteredRoles = computed(() => {
  if (!searchQuery.value) return roles.value;
  const query = searchQuery.value.toLowerCase();
  return roles.value.filter(
    (r) =>
      r.name.toLowerCase().includes(query) ||
      r.description?.toLowerCase().includes(query),
  );
});

// Total count for pagination
const total = computed(() => filteredRoles.value.length);

// ── Distribution graph (BarChart after filter): permissions per role ──────────
const rolesChartOption = computed<EChartsOption>(() => {
  const rows = filteredRoles.value;
  const cats = rows.map((r) => r.name);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: cats,
      axisLabel: { fontSize: 10, interval: 0, rotate: cats.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("iam.roles.chart.series"),
        type: "bar",
        data: rows.map((r) => ({
          value: r.permissions?.length || 0,
          itemStyle: { color: getRoleTier(r.name).color },
        })),
      },
    ],
  };
});

// Group permissions by resource
const permissionsByResource = computed(() => {
  const groups: Record<string, Permission[]> = {};
  allPermissions.value.forEach((p) => {
    const resource = p.resource || "other";
    if (!groups[resource]) groups[resource] = [];
    groups[resource].push(p);
  });
  return groups;
});

function getRoleTier(roleName: string) {
  const name = roleName.toLowerCase().replace(/[^a-z]/g, "_");
  return (
    roleTierMap[name] || { tier: 0, color: "#64748b", icon: "carbon:user-role" }
  );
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

// Table columns (withSortableColumns auto-adds sorters except for actions)
const columns = computed(() =>
  withSortableColumns(<RoleColumn[]>[
    {
      title: "Role",
      subtitle: t('iam.roles.columns.role'),
      key: "name",
      minWidth: 250,
      render: (row: Role) => {
        const tier = getRoleTier(row.name);
        return h("div", { class: "name-cell" }, [
          h(
            "div",
            {
              class: "role-tier-indicator",
              style: { backgroundColor: tier.color },
            },
            h(TfoIcon, { icon: tier.icon }),
          ),
          h("div", { class: "cell-info" }, [
            h(
              NText,
              {
                strong: true,
                style: "font-size: 14px; font-weight: 600; display: block",
              },
              () => row.name,
            ),
            h(
              NText,
              {
                depth: 3,
                style: "font-size: 12px; display: block; margin-top: 2px",
              },
              () => row.description || "No description",
            ),
          ]),
        ]);
      },
    },
    {
      title: "Type",
      subtitle: t('iam.roles.columns.type'),
      key: "isSystem",
      width: 120,
      render: (row: Role) =>
        h(
          NTag,
          {
            type: row.isSystem ? "info" : "default",
            size: "small",
          },
          () => (row.isSystem ? "System" : "Custom"),
        ),
    },
    {
      title: "Permissions",
      subtitle: t('iam.roles.columns.permissions'),
      key: "permissions",
      width: 180,
      align: "center" as const,
      render: (row: Role) => {
        const count = row.permissions?.length || 0;

        // Determine color based on count ranges
        let bgColor = "";
        let textColor = "";

        if (count >= 60) {
          // High count - Purple/Blue
          bgColor = "rgba(99, 102, 241, 0.15)";
          textColor = "#6366f1";
        } else if (count >= 40) {
          // Medium-high - Cyan
          bgColor = "rgba(6, 182, 212, 0.15)";
          textColor = "#06b6d4";
        } else if (count >= 25) {
          // Medium - Green
          bgColor = "rgba(34, 197, 94, 0.15)";
          textColor = "#22c55e";
        } else if (count >= 15) {
          // Medium-low - Orange
          bgColor = "rgba(245, 158, 11, 0.15)";
          textColor = "#f59e0b";
        } else {
          // Low - Pink/Red
          bgColor = "rgba(236, 72, 153, 0.15)";
          textColor = "#ec4899";
        }

        return h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              padding: "6px 16px",
              borderRadius: "20px",
              fontSize: "0.875rem",
              fontWeight: "600",
              backgroundColor: bgColor,
              color: textColor,
              border: `1px solid ${textColor}33`,
            },
          },
          [
            h(
              "strong",
              { style: { fontWeight: "700", marginRight: "4px" } },
              count.toString(),
            ),
            " permissions",
          ],
        );
      },
    },
    {
      title: "Created",
      subtitle: t('iam.roles.columns.created'),
      key: "createdAt",
      width: 180,
      render: (row: Role) => timeCell(row.createdAt),
    },
    createActionColumn<Role>(
      [
        {
          key: "permissions",
          icon: "password",
          label: t('iam.roles.actions.permissions'),
        },
        {
          key: "edit",
          icon: "edit",
          label: t('iam.roles.actions.edit'),
          disabled: !canEdit.value,
        },
        {
          key: "delete",
          icon: "trash-can",
          label: t('iam.roles.actions.delete'),
          danger: true,
          disabled: !canDelete.value,
        },
      ],
      (key, row) => {
        if (key === "permissions") openPermissionsModal(row);
        else if (key === "edit") openEditModal(row);
        else if (key === "delete") handleDeleteRole(row);
      },
      { title: t('iam.roles.columns.actions') },
    ),
  ]),
);async function loadRoles() {
  isLoading.value = true;
  try {
    const [rolesData, permissionsData] = await Promise.all([
      rolesApi.list({ includeSystem: true }),
      permissionsApi.list({ limit: 200 }),
    ]);
    roles.value = rolesData.data || [];
    allPermissions.value = permissionsData.data || [];
  } catch (error) {
    console.error("Failed to load roles:", error);
    message.error("Failed to load roles");
  } finally {
    isLoading.value = false;
  }
}

async function openPermissionsModal(role: Role) {
  selectedRole.value = role;
  showPermissionsModal.value = true;
  isLoadingPermissions.value = true;
  try {
    const [permResponse, usersResponse] = await Promise.all([
      rolesApi.getPermissions(role.id),
      rolesApi.getUsers(role.id).catch(() => ({ data: [] })),
    ]);
    rolePermissions.value = permResponse.data || [];
    roleUsers.value = usersResponse.data?.length || 0;
  } catch (error) {
    console.error("Failed to load role details:", error);
    message.error("Failed to load role details");
  } finally {
    isLoadingPermissions.value = false;
  }
}

function openCreateModal() {
  createForm.name = "";
  createForm.description = "";
  activeCreateTab.value = "general";
  showCreateModal.value = true;
}

function openEditModal(role: Role) {
  selectedRole.value = role;
  editForm.name = role.name;
  editForm.description = role.description || "";
  activeEditTab.value = "general";
  showEditModal.value = true;
}

async function handleCreateRole() {
  if (!createForm.name) {
    message.warning("Role name is required");
    return;
  }

  isCreating.value = true;
  try {
    await rolesApi.create(createForm);
    message.success("Role created successfully");
    showCreateModal.value = false;
    await loadRoles();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, "Failed to create role"));
  } finally {
    isCreating.value = false;
  }
}

async function handleUpdateRole() {
  if (!selectedRole.value) return;

  isUpdating.value = true;
  try {
    await rolesApi.update(selectedRole.value.id, {
      name: editForm.name,
      description: editForm.description,
    });
    message.success("Role updated successfully");
    showEditModal.value = false;
    await loadRoles();
  } catch (error: unknown) {
    message.error(getApiErrorMessage(error, "Failed to update role"));
  } finally {
    isUpdating.value = false;
  }
}

async function handleDeleteRole(role: Role) {
  if (role.isSystem) {
    message.warning("System roles cannot be deleted");
    return;
  }

  dialog.warning({
    title: "Delete Role",
    content: `Are you sure you want to delete "${role.name}"? This action cannot be undone.`,
    positiveText: "Delete",
    negativeText: "Cancel",
    onPositiveClick: async () => {
      try {
        await rolesApi.delete(role.id);
        message.success("Role deleted successfully");
        await loadRoles();
      } catch (error) {
        console.error("Failed to delete role:", error);
        message.error("Failed to delete role");
      }
    },
  });
}

async function assignPermission(permissionId: string) {
  if (!selectedRole.value) return;
  try {
    await rolesApi.assignPermission(selectedRole.value.id, permissionId);
    const permResponse = await rolesApi.getPermissions(selectedRole.value.id);
    rolePermissions.value = permResponse.data || [];
    message.success("Permission assigned");
  } catch (error) {
    console.error("Failed to assign permission:", error);
    message.error("Failed to assign permission");
  }
}

async function removePermission(permissionId: string) {
  if (!selectedRole.value) return;
  try {
    await rolesApi.removePermission(selectedRole.value.id, permissionId);
    const permResponse = await rolesApi.getPermissions(selectedRole.value.id);
    rolePermissions.value = permResponse.data || [];
    message.success("Permission removed");
  } catch (error) {
    console.error("Failed to remove permission:", error);
    message.error("Failed to remove permission");
  }
}

function isPermissionAssigned(permissionId: string): boolean {
  return rolePermissions.value.some((p) => p.id === permissionId);
}

function handlePageChange(newPage: number) {
  page.value = newPage;
}

function handlePageSizeChange(newPageSize: number) {
  pageSize.value = newPageSize;
  page.value = 1;
}


onMounted(() => {
  loadRoles();
});
</script>

<template>
  <div class="rbac-roles-page">
    <TfoPageHeader
      :title="t('iam.roles.title')"
      :subtitle="t('iam.roles.subtitle')"
      icon="carbon:user-role"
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
          {{ t('iam.roles.create') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- Stats Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('iam.roles.stats.total')"
        :value="totalRoles"
        icon="user-role"
        accent="info"
      />
      <TfoStatCard
        :label="t('iam.roles.stats.system')"
        :value="systemRoles"
        icon="security"
        accent="info"
      />
      <TfoStatCard
        :label="t('iam.roles.stats.custom')"
        :value="customRoles"
        icon="user-admin"
        accent="primary"
      />
      <TfoStatCard
        :label="t('iam.roles.stats.avgPermissions')"
        :value="avgPermissionsPerRole"
        icon="chart-average"
        accent="warning"
      />
    </div>

    <!-- Filters (AFTER stat panel — search input + Apply/Refresh + count badge) -->
    <TfoFilterSection
      :title="t('iam.roles.filters.title', { defaultValue: 'Filter' })"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="filteredRoles.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredRoles.length }}</span>
          / {{ totalRoles }}
        </TfoBadge>
        <div class="filter-buttons">
          <n-button
            type="primary"
            size="small"
            @click="loadRoles"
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
            @click="loadRoles"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('common.refresh') }}
          </n-button>
          <n-button-group size="small">
            <n-button
              :type="viewMode === 'grid' ? 'primary' : 'default'"
              @click="viewMode = 'grid'"
            >
              <template #icon>
                <TfoIcon icon="grid" />
              </template>
              {{ t('common.grid') }}
            </n-button>
            <n-button
              :type="viewMode === 'table' ? 'primary' : 'default'"
              @click="viewMode = 'table'"
            >
              <template #icon>
                <TfoIcon icon="list" />
              </template>
              {{ t('common.table') }}
            </n-button>
          </n-button-group>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('common.search') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('common.searchPlaceholder')"
            size="small"
            clearable
            class="filter-select"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </TfoTextInput>
        </div>
      </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
    <TfoSectionCard
      :title="t('iam.roles.chart.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="IAM10010"
        signal="events"
        icon="chart-bar"
        unit="permissions"
        chart-type="bar"
        :title="t('iam.roles.chart.title')"
        :subtitle="t('iam.roles.chart.subtitle')"
        :description="t('iam.roles.chart.subtitle')"
        :option="rolesChartOption"
        :loading="isLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Grid View -->
    <div
      v-if="viewMode === 'grid'"
      class="grid-content"
    >
      <n-spin :show="isLoading">
        <div class="cards-grid">
          <div
            v-for="role in filteredRoles"
            :key="role.id"
            class="dashboard-card"
            @click="openPermissionsModal(role)"
          >
            <div class="card-header">
              <div
                class="card-icon"
                :style="{ background: getRoleTier(role.name).color }"
              >
                <TfoIcon :icon="getRoleTier(role.name).icon" />
              </div>
              <n-dropdown
                trigger="click"
                :options="[
                  {
                    label: t('iam.roles.actions.permissions'),
                    key: 'permissions',
                    icon: () => h(TfoIcon, { icon: 'license' }),
                  },
                  {
                    label: t('iam.roles.actions.edit'),
                    key: 'edit',
                    icon: () => h(TfoIcon, { icon: 'edit' }),
                    disabled: !canEdit,
                  },
                  { type: 'divider', key: 'd1' },
                  {
                    label: t('iam.roles.actions.delete'),
                    key: 'delete',
                    icon: () => h(TfoIcon, { icon: 'trash-can' }),
                    props: { class: 'delete-action' },
                    disabled: !canDelete || role.isSystem,
                  },
                ]"
                @select="
                  (key: string) => {
                    if (key === 'permissions') openPermissionsModal(role);
                    else if (key === 'edit') openEditModal(role);
                    else if (key === 'delete') handleDeleteRole(role);
                  }
                "
              >
                <n-button
                  quaternary
                  circle
                  size="small"
                  @click.stop
                >
                  <template #icon>
                    <TfoIcon icon="overflow-menu-vertical" />
                  </template>
                </n-button>
              </n-dropdown>
            </div>
            <div class="card-content">
              <h3 class="card-title">
                {{ role.name }}
              </h3>
              <p class="card-description">
                {{ role.description || "No description" }}
              </p>
            </div>
            <div class="card-meta">
              <span class="updated-at">{{
                formatDateTime(role.createdAt)
              }}</span>
            </div>
            <div class="card-tags">
              <TfoBadge>{{ role.isSystem ? t('common.system') : t('common.custom') }}</TfoBadge>
              <TfoBadge>{{ role.permissions?.length || 0 }} {{ t('common.permissions') }}</TfoBadge>
            </div>
          </div>

          <!-- Add New Card -->
          <div
            v-if="canCreate"
            class="dashboard-card new-card"
            @click="openCreateModal"
          >
            <div class="new-card-content">
              <TfoIcon
                icon="add-large"
                class="add-icon"
              />
              <span>{{ t('iam.roles.createRole') }}</span>
            </div>
          </div>
        </div>
        <div
          v-if="filteredRoles.length === 0 && !isLoading && !canCreate"
          class="empty-state"
        >
          <TfoIcon
            icon="user-role"
            class="empty-icon"
          />
          <p>{{ t('iam.roles.noRolesFound') }}</p>
        </div>
      </n-spin>
    </div>

    <!-- Data Table (standard TfoDataTable — title/icon/searchable/exportable/show-count) -->
    <TfoDataTable
      v-else
      :title="t('iam.roles.title')"
      icon="user-role"
      :columns="columns"
      :data="filteredRoles"
      :loading="isLoading"
      :row-key="(row: Role) => row.id"
      searchable
      :search-placeholder="t('common.searchPlaceholder')"
      exportable
      export-filename="iam-roles"
      show-count
      :count-label="t('iam.shared.records', { defaultValue: 'records' })"
      :scroll-x="950"
      :page-size="pageSize"
      :page-sizes="[10, 20, 50, 100, 200, 500, 1000, 10000]"
      :bordered="false"
      :single-line="false"
      size="small"
    >
      <template #actions>
        <n-tag
          :bordered="false"
          size="small"
          type="info"
        >
          <strong>{{ filteredRoles.length }}</strong> {{ t('iam.shared.records', { defaultValue: 'records' }) }}
        </n-tag>
      </template>
    </TfoDataTable>

    <!-- Create Modal -->
    <NModal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('iam.roles.form.title.create')"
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
          :tabs="roleFormTabs"
          :descriptions="createTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('iam.roles.form.labels.name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('iam.roles.form.labels.namePlaceholder')"
              />
            </NFormItem>
            <NFormItem :label="t('iam.roles.form.labels.description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :placeholder="t('iam.roles.form.labels.descriptionPlaceholder')"
                :rows="3"
              />
            </NFormItem>
          </template>
          <template #details>
            <p class="role-form-hint">
              {{ t('iam.roles.form.tabDesc.details.create') }}
            </p>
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
            @click="handleCreateRole"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ t('iam.roles.form.createSubmit') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Edit Modal -->
    <NModal
      v-model:show="showEditModal"
      preset="card"
      :title="t('iam.roles.form.title.edit')"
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
          :tabs="roleFormTabs"
          :descriptions="editTabDescriptions"
          boxed
        >
          <template #general>
            <NFormItem
              :label="t('iam.roles.form.labels.name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                :placeholder="t('iam.roles.form.labels.namePlaceholder')"
                :disabled="selectedRole?.isSystem"
              />
            </NFormItem>
            <NFormItem :label="t('iam.roles.form.labels.description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :placeholder="t('iam.roles.form.labels.descriptionPlaceholder')"
                :rows="3"
              />
            </NFormItem>
          </template>
          <template #details>
            <div
              v-if="selectedRole"
              class="role-form-meta"
            >
              <div class="role-form-meta-row">
                <span class="role-form-meta-label">{{ t('iam.roles.form.details.type') }}</span>
                <n-tag
                  :type="selectedRole.isSystem ? 'info' : 'default'"
                  size="small"
                >
                  {{ selectedRole.isSystem ? t('common.system') : t('common.custom') }}
                </n-tag>
              </div>
              <div class="role-form-meta-row">
                <span class="role-form-meta-label">{{ t('iam.roles.form.details.created') }}</span>
                <span class="role-form-meta-value">{{ formatDateTime(selectedRole.createdAt) }}</span>
              </div>
              <div class="role-form-meta-row">
                <span class="role-form-meta-label">{{ t('iam.roles.form.details.permissions') }}</span>
                <span class="role-form-meta-value">{{ selectedRole.permissions?.length || 0 }}</span>
              </div>
            </div>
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
            @click="handleUpdateRole"
          >
            <template #icon>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ t('common.saveChanges') }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- Permissions Modal Component -->
    <PermissionsModal
      v-model:show="showPermissionsModal"
      :role="selectedRole"
      :permissions="rolePermissions"
      :all-permissions="allPermissions"
      :is-loading="isLoadingPermissions"
      :role-users="roleUsers"
      :can-edit="canEdit"
      @assign-permission="assignPermission"
      @remove-permission="removePermission"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/roles/index.scss"></style>
