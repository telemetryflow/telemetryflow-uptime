<script setup lang="ts">
/**
 * IAM User Registration & Management View — thin orchestrator.
 *
 * All data/filter/pagination/CRUD state lives in `useUsersState`; all rendering
 * lives in the child components. This file only wires the composable to the
 * children and routes `row-action` events to the correct handler (navigation,
 * form modal, permissions modal, or composable CRUD handler).
 */
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { useUsersState } from "./useUsersState";
import UsersStatsCards from "./components/UsersStatsCards.vue";
import UsersFiltersSection from "./components/UsersFiltersSection.vue";
import UsersDataTable from "./components/UsersDataTable.vue";
import UserFormModal from "./components/UserFormModal.vue";
import PermissionsModal from "./components/PermissionsModal.vue";
import type { User } from "@/types";

const router = useRouter();
const { t } = useI18n();

const {
  users,
  organizations,
  tenants,
  roles,
  loading,
  total,
  page,
  pageSize,
  // filters
  searchQuery,
  filterOrgId,
  filterWorkspaceId,
  filterTenantId,
  filterStatus,
  statusOptions,
  orgOptions,
  workspaceFilterOptions,
  tenantFilterOptions,
  // stats
  activeCount,
  verifiedCount,
  unverifiedCount,
  // permissions modal
  showPermissionsModal,
  permissionsModalRole,
  permissionsModalRolePerms,
  allPermissions,
  isLoadingPermissions,
  permissionsModalRoleUsers,
  openPermissionsModal,
  // actions
  fetchAll,
  handlePageChange,
  handlePageSizeChange,
  toggleActive,
  confirmDelete,
  sendVerificationEmail,
} = useUsersState();

const userFormModalRef = ref<InstanceType<typeof UserFormModal> | null>(null);

function openCreateModal() {
  userFormModalRef.value?.openCreateModal();
}

type RowActionKey =
  | "detail"
  | "edit"
  | "resetPassword"
  | "permission"
  | "toggleActive"
  | "sendVerification"
  | "delete";

function onRowAction(key: RowActionKey, user: User) {
  switch (key) {
    case "detail":
      router.push({ name: "IAMUserDetail", params: { id: user.id } });
      break;
    case "edit":
      userFormModalRef.value?.openEditModal(user);
      break;
    case "resetPassword":
      userFormModalRef.value?.openResetPasswordModal(user);
      break;
    case "permission":
      openPermissionsModal(user);
      break;
    case "toggleActive":
      toggleActive(user);
      break;
    case "sendVerification":
      sendVerificationEmail(user);
      break;
    case "delete":
      confirmDelete(user);
      break;
  }
}

onMounted(fetchAll);
</script>

<template>
  <div class="iam-users-page">
    <TfoPageHeader
      :title="t('iam.users.title')"
      :subtitle="t('iam.users.subtitle')"
      icon="carbon:user-profile"
    >
      <template #actions>
        <NButton
          type="primary"
          @click="openCreateModal"
        >
          <template #icon>
            <TfoIcon icon="user-follow" />
          </template>
          {{ t("iam.users.registerBtn") }}
        </NButton>
      </template>
    </TfoPageHeader>

    <UsersStatsCards
      :total="total"
      :active-count="activeCount"
      :verified-count="verifiedCount"
      :unverified-count="unverifiedCount"
    />

    <UsersFiltersSection
      v-model:search-query="searchQuery"
      v-model:filter-org-id="filterOrgId"
      v-model:filter-workspace-id="filterWorkspaceId"
      v-model:filter-tenant-id="filterTenantId"
      v-model:filter-status="filterStatus"
      :org-options="orgOptions"
      :workspace-options="workspaceFilterOptions"
      :tenant-options="tenantFilterOptions"
      :status-options="statusOptions"
      :filtered-count="users.length"
      :total-count="total"
      @apply="fetchAll"
      @refresh="fetchAll"
    />

    <UsersDataTable
      :users="users"
      :loading="loading"
      :organizations="organizations"
      :tenants="tenants"
      :total="total"
      :page="page"
      :page-size="pageSize"
      :active-count="activeCount"
      @row-action="onRowAction"
      @page-change="handlePageChange"
      @page-size-change="handlePageSizeChange"
    />

    <UserFormModal
      ref="userFormModalRef"
      :organizations="organizations"
      :roles="roles"
      @users-changed="fetchAll"
    />

    <PermissionsModal
      v-model:show="showPermissionsModal"
      :role="permissionsModalRole"
      :permissions="permissionsModalRolePerms"
      :all-permissions="allPermissions"
      :is-loading="isLoadingPermissions"
      :role-users="permissionsModalRoleUsers"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/index.scss"></style>
