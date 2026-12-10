<script setup lang="ts">
/**
 * Unified create / edit / reset-password modal for the IAM Users page.
 *
 * Thin orchestrator: form state, validation, password generation, cascading
 * organization → workspace → tenant selectors and role assign/revoke logic all
 * live in the `useUserForm` composable; each form area is a self-contained
 * section component under `./user-form/`. The parent opens a specific mode
 * through the exposed `openCreateModal` / `openEditModal` /
 * `openResetPasswordModal` methods; the modal emits `users-changed` after a
 * successful create/update so the parent can refetch the table.
 */
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { Role, Organization } from "@/types";

import { TfoModal, TfoForm } from "@/platform";
import TfoVerticalTabs from "@/platform/components/tabs/TfoVerticalTabs.vue";
import {
  useUserForm,
  CreatePersonalSection,
  CreateSecuritySection,
  CreateOrganizationSection,
  EditProfileSection,
  EditPreferencesSection,
  EditRolesSection,
  ResetPasswordSection,
} from "./user-form";

const { t } = useI18n();

const props = defineProps<{
  organizations: Organization[];
  roles: Role[];
}>();

const emit = defineEmits<{ "users-changed": [] }>();

const {
  showModal,
  modalMode,
  modalLoading,
  formRef,
  selectedUser,
  formModel,
  resetPasswordForm,
  loadingModalWorkspaces,
  loadingModalTenants,
  passwordStrength,
  generatePassword,
  createRules,
  editRules,
  resetPasswordRules,
  timezoneOptions,
  localeOptions,
  modalOrgOptions,
  modalWorkspaceOptions,
  modalTenantOptions,
  roleOptions,
  createActiveTab,
  createFormTabs,
  createTabDescriptions,
  editActiveTab,
  editFormTabs,
  editTabDescriptions,
  editUserRoles,
  editLoadingRoles,
  editAssignRole,
  editRevokeRole,
  loadModalWorkspaces,
  loadModalTenants,
  openCreateModal,
  openEditModal,
  openResetPasswordModal,
  closeModal,
  submitCreate,
  submitEdit,
  submitResetPassword,
  modalTitle,
} = useUserForm(props, emit);

defineExpose({
  openCreateModal,
  openEditModal,
  openResetPasswordModal,
});
</script>

<template>
  <TfoModal
    v-model:show="showModal"
    :title="modalTitle"
    :style="{
      maxWidth: '860px',
      width: '95vw',
      maxHeight: '88vh',
    }"
    @close="closeModal"
  >
    <!-- CREATE USER: vertical tabs -->
    <template v-if="modalMode === 'create'">
      <TfoForm
        ref="formRef"
        :model="formModel"
        :rules="createRules"
        label-placement="top"
        require-mark-placement="right-hanging"
      >
        <TfoVerticalTabs
          v-model="createActiveTab"
          :tabs="createFormTabs"
          :descriptions="createTabDescriptions"
          boxed
        >
          <template #personal>
            <CreatePersonalSection
              :model="formModel"
            />
          </template>
          <template #security>
            <CreateSecuritySection
              :model="formModel"
              :password-strength="passwordStrength"
              @generate-password="generatePassword"
            />
          </template>
          <template #organization>
            <CreateOrganizationSection
              :model="formModel"
              :org-options="modalOrgOptions"
              :workspace-options="modalWorkspaceOptions"
              :tenant-options="modalTenantOptions"
              :role-options="roleOptions"
              :loading-workspaces="loadingModalWorkspaces"
              :loading-tenants="loadingModalTenants"
              @org-change="loadModalWorkspaces"
              @workspace-change="loadModalTenants"
            />
          </template>
        </TfoVerticalTabs>
      </TfoForm>
    </template>

    <!-- EDIT USER: vertical tabs -->
    <template v-else-if="modalMode === 'edit'">
      <TfoForm
        ref="formRef"
        :model="formModel"
        :rules="editRules"
        label-placement="top"
      >
        <TfoVerticalTabs
          v-model="editActiveTab"
          :tabs="editFormTabs"
          :descriptions="editTabDescriptions"
          boxed
        >
          <template #profile>
            <EditProfileSection
              :model="formModel"
            />
          </template>
          <template #preferences>
            <EditPreferencesSection
              :model="formModel"
              :timezone-options="timezoneOptions"
              :locale-options="localeOptions"
            />
          </template>
          <template #roles>
            <EditRolesSection
              :roles="roles"
              :user-roles="editUserRoles"
              :loading="editLoadingRoles"
              @assign="editAssignRole"
              @revoke="editRevokeRole"
            />
          </template>
        </TfoVerticalTabs>
      </TfoForm>
    </template>

    <!-- RESET PASSWORD FORM -->
    <template v-else-if="modalMode === 'resetPassword'">
      <TfoForm
        ref="formRef"
        :model="resetPasswordForm"
        :rules="resetPasswordRules"
        label-placement="top"
      >
        <ResetPasswordSection
          :model="resetPasswordForm"
          :email="selectedUser?.email"
        />
      </TfoForm>
    </template>

    <!-- USER DETAIL: handled by route navigation; no inline content. -->

    <!-- MODAL FOOTER -->
    <template #action>
      <div class="tfo-modal-footer">
        <template v-if="modalMode === 'create'">
          <n-button @click="closeModal">
            {{ t("common.cancel") }}
          </n-button>
          <n-button
            type="primary"
            :loading="modalLoading"
            @click="submitCreate"
          >
            <template #icon>
              <TfoIcon icon="user-follow" />
            </template>
            {{ t("iam.users.form.createUser") }}
          </n-button>
        </template>
        <template v-else-if="modalMode === 'edit'">
          <n-button @click="closeModal">
            {{ t("common.cancel") }}
          </n-button>
          <n-button
            type="primary"
            :loading="modalLoading"
            @click="submitEdit"
          >
            {{ t("common.saveChanges") }}
          </n-button>
        </template>
        <template v-else-if="modalMode === 'resetPassword'">
          <n-button @click="closeModal">
            {{ t("common.cancel") }}
          </n-button>
          <n-button
            type="primary"
            :loading="modalLoading"
            @click="submitResetPassword"
          >
            {{ t("iam.users.form.resetPasswordBtn") }}
          </n-button>
        </template>
        <!-- detail footer handled by detail route -->
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
