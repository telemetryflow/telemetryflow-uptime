<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoFilterSection, TfoBadge, createActionColumn } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { useMessage, useDialog, NTag, NButton } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { usersApi } from "@/api/users";
import { rolesApi } from "@/api/roles";
import type { User, Role } from "@/types";
import { TfoSelect, TfoTextInput } from "@/platform";
import {
  RoleManagementModal,
  UserDetailsModal,
  UserEditModal,
} from "./components";

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();

const users = ref<User[]>([]);
const roles = ref<Role[]>([]);
const isLoading = ref(false);
const filterStatus = ref<Array<"active" | "inactive">>([]);
const searchQuery = ref("");

// Role Management Modal
const showRoleModal = ref(false);
const selectedUser = ref<User | null>(null);

// User Details Modal
const showDetailsModal = ref(false);
const selectedDetailsUser = ref<User | null>(null);

// User Edit Modal
const showEditModal = ref(false);
const selectedEditUser = ref<User | null>(null);

// Stats
const totalUsers = computed(() => users.value.length);
const activeUsers = computed(
  () => users.value.filter((u) => u.isActive).length,
);
const totalRoles = computed(() => roles.value.length);
const avgRolesPerUser = computed(() => {
  if (users.value.length === 0) return 0;
  return 3;
});

// Status filter options
const statusOptions = [
  { label: "Active", value: "active" },
  { label: "Inactive", value: "inactive" },
];

// Filtered users: status facet + filter-section free-text search.
const filteredUsers = computed(() => {
  let list = users.value;
  if (filterStatus.value.length)
    list = list.filter((u) =>
      filterStatus.value.some((s) => (s === "active" ? u.isActive : !u.isActive)),
    );
  const q = searchQuery.value.trim().toLowerCase();
  if (q)
    list = list.filter((u) =>
      `${u.firstName || ""} ${u.lastName || ""} ${u.email}`.toLowerCase().includes(q),
    );
  return list;
});

// ── Distribution graph (BarChart after filter): users by account status ───────
const usersChartOption = computed<EChartsOption>(() => {
  const rows = filteredUsers.value;
  const active = rows.filter((u) => u.isActive).length;
  const inactive = rows.length - active;
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: [t("iam.assignments.status.active"), t("iam.assignments.status.inactive")],
      axisLabel: { fontSize: 11 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("iam.assignments.chart.series"),
        type: "bar",
        data: [
          { value: active, itemStyle: { color: "#22c55e" } },
          { value: inactive, itemStyle: { color: "#94a3b8" } },
        ],
      },
    ],
  };
});

function getAvatarGradient(email: string): string {
  const gradients = [
    "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
    "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
    "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
    "linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)",
    "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
    "linear-gradient(135deg, #30cfd0 0%, #330867 100%)",
    "linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)",
    "linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)",
  ];

  const hash = email
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return gradients[hash % gradients.length];
}

function getUserInitials(user: User): string {
  const f = user.firstName?.charAt(0) || "";
  const l = user.lastName?.charAt(0) || "";
  return (f + l).toUpperCase() || user.email.charAt(0).toUpperCase();
}

// Action handlers
function handleManageRoles(user: User) {
  selectedUser.value = user;
  showRoleModal.value = true;
}

function handleViewDetails(user: User) {
  selectedDetailsUser.value = user;
  showDetailsModal.value = true;
}

function handleEditUser(user: User) {
  selectedEditUser.value = user;
  showEditModal.value = true;
}

function handleEditSuccess() {
  loadData();
}

function handleDeleteUser(user: User) {
  dialog.warning({
    title: "Delete User",
    content: `Are you sure you want to delete "${user.email}"?`,
    positiveText: "Delete",
    negativeText: "Cancel",
    onPositiveClick: async () => {
      try {
        await usersApi.delete(user.id);
        message.success("User deleted successfully");
        await loadData();
      } catch (error) {
        console.error("Failed to delete user:", error);
        message.error("Failed to delete user");
      }
    },
  });
}

// Table columns
const columns = computed<DataTableColumns<User>>(() => [
  {
    title: "User",
    subtitle: t('iam.assignments.columns.user'),
    key: "user",
    width: 280,
    sorter: (a, b) => {
      const nameA =
        `${a.firstName || ""} ${a.lastName || ""}`.trim() || a.email;
      const nameB =
        `${b.firstName || ""} ${b.lastName || ""}`.trim() || b.email;
      return nameA.localeCompare(nameB);
    },
    render: (row) => {
      const initials = getUserInitials(row);
      const fullName = `${row.firstName || ""} ${row.lastName || ""}`.trim();

      return h("div", { class: "user-cell" }, [
        h(
          "div",
          {
            class: "user-avatar-wrapper",
            style: {
              background: getAvatarGradient(row.email),
              width: "40px",
              height: "40px",
              borderRadius: "50%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: "600",
              fontSize: "14px",
              flexShrink: "0",
            },
          },
          initials,
        ),
        h("div", { class: "user-info" }, [
          h("div", { class: "user-name" }, fullName || row.email),
          h("div", { class: "user-email" }, row.email),
        ]),
      ]);
    },
  },
  {
    title: "First Name",
    subtitle: t('iam.assignments.columns.firstName'),
    key: "firstName",
    width: 140,
    sorter: (a, b) => (a.firstName || "").localeCompare(b.firstName || ""),
    render: (row) =>
      h("span", { style: "font-size: 13px" }, row.firstName || "—"),
  },
  {
    title: "Last Name",
    subtitle: t('iam.assignments.columns.lastName'),
    key: "lastName",
    width: 140,
    sorter: (a, b) => (a.lastName || "").localeCompare(b.lastName || ""),
    render: (row) =>
      h("span", { style: "font-size: 13px" }, row.lastName || "—"),
  },
  {
    title: "Assigned Roles",
    subtitle: t('iam.assignments.columns.roles'),
    key: "roles",
    width: 200,
    render: (row) => {
      // Mock data - in real app, you'd fetch this
      const mockRoles = ["Admin", "Editor"];

      return h(
        "div",
        { style: "display: flex; gap: 4px; flex-wrap: wrap" },
        mockRoles.map((role) =>
          h(
            NTag,
            {
              size: "small",
              type: "info",
              bordered: false,
              round: true,
            },
            () => role,
          ),
        ),
      );
    },
  },
  {
    title: "Status",
    subtitle: t('iam.assignments.columns.status'),
    key: "isActive",
    width: 100,
    align: "center",
    sorter: (a, b) => Number(b.isActive) - Number(a.isActive),
    render: (row) =>
      h(
        NTag,
        {
          type: row.isActive ? "success" : "default",
          size: "small",
          bordered: false,
          round: true,
        },
        () => (row.isActive ? "Active" : "Inactive"),
      ),
  },
  createActionColumn<User>(
    [
      { key: "manage", icon: "user-role", label: t('iam.assignments.actions.manageRoles') },
      { key: "view", icon: "magnify", label: t('iam.assignments.actions.viewDetails') },
      { key: "edit", icon: "edit", label: t('iam.assignments.actions.edit') },
      { key: "delete", icon: "trash-can", label: t('iam.assignments.actions.delete'), danger: true },
    ],
    (key, row) => {
      switch (key) {
        case "manage":
          handleManageRoles(row);
          break;
        case "view":
          handleViewDetails(row);
          break;
        case "edit":
          handleEditUser(row);
          break;
        case "delete":
          handleDeleteUser(row);
          break;
      }
    },
    { title: t('iam.assignments.columns.actions') },
  ),
]);

async function loadData() {
  isLoading.value = true;
  try {
    const [usersData, rolesData] = await Promise.all([
      usersApi.list({ limit: 100 }),
      rolesApi.list({ includeSystem: true }),
    ]);
    users.value = usersData.data || [];
    roles.value = rolesData.data || [];
  } catch (error) {
    console.error("Failed to load data:", error);
    message.error("Failed to load data");
  } finally {
    isLoading.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="rbac-assignments-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('iam.assignments.title')"
      :subtitle="t('iam.assignments.subtitle')"
      icon="carbon:user"
    />

    <!-- Stats Row -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('iam.assignments.stats.totalUsers')"
        :value="totalUsers"
        icon="user-multiple"
        accent="primary"
        value-color="#3b82f6"
      />
      <TfoStatCard
        :label="t('iam.assignments.stats.activeUsers')"
        :value="activeUsers"
        icon="checkmark-filled"
        accent="success"
        value-color="#10b981"
      />
      <TfoStatCard
        :label="t('iam.assignments.stats.totalRoles')"
        :value="totalRoles"
        icon="user-role"
        accent="info"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        :label="t('iam.assignments.stats.avgRolesPerUser')"
        :value="avgRolesPerUser.toFixed(1)"
        icon="chart-average"
        accent="warning"
        value-color="#f59e0b"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      title="Filter"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="filteredUsers.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredUsers.length }}</span>
          / {{ totalUsers }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="loadData"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t("common.apply") }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="loadData"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t("common.refresh") }}
          </NButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" /> Status
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            multiple
            clearable
            size="small"
            class="filter-select"
            placeholder="All Status"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            clearable
            size="small"
            class="filter-select"
            :placeholder="t('common.searchPlaceholder')"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
    <TfoSectionCard
      :title="t('iam.assignments.chart.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="IAM10011"
        signal="events"
        icon="chart-bar"
        unit="users"
        chart-type="bar"
        :title="t('iam.assignments.chart.title')"
        :subtitle="t('iam.assignments.chart.subtitle')"
        :description="t('iam.assignments.chart.subtitle')"
        :option="usersChartOption"
        :loading="isLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Data Table Section -->
    <TfoSectionCard
      title="Users"
      icon="user-multiple"
    >
      <TfoDataTable
        :columns="columns"
        :data="filteredUsers"
        :loading="isLoading"
        :scroll-x="1000"
        size="small"
        searchable
        search-placeholder="Search users by name or email…"
        exportable
        export-filename="user-role-assignments"
        show-count
        count-label="users"
      />
    </TfoSectionCard>

    <!-- Role Management Modal -->
    <RoleManagementModal
      v-model:show="showRoleModal"
      :user="selectedUser"
      :all-roles="roles"
    />

    <!-- User Details Modal -->
    <UserDetailsModal
      v-model:show="showDetailsModal"
      :user="selectedDetailsUser"
    />

    <!-- User Edit Modal -->
    <UserEditModal
      v-model:show="showEditModal"
      :user="selectedEditUser"
      @success="handleEditSuccess"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/assignments/index.scss"></style>
