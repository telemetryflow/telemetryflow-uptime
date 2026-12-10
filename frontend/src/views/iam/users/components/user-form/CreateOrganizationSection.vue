<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import type { UserFormModel } from "./useUserForm";
import { TfoFormItem, TfoSelect } from "@/platform";

const { t } = useI18n();

defineProps<{
  model: UserFormModel;
  orgOptions: SelectOption[];
  workspaceOptions: SelectOption[];
  tenantOptions: SelectOption[];
  roleOptions: SelectOption[];
  loadingWorkspaces: boolean;
  loadingTenants: boolean;
}>();

const emit = defineEmits<{
  "org-change": [value: string | null];
  "workspace-change": [value: string | null];
}>();
</script>

<template>
  <div>
    <TfoFormItem :label="t('iam.users.fields.organization')">
      <TfoSelect
        v-model:value="model.organizationId"
        :options="orgOptions"
        :placeholder="t('iam.users.form.organization.orgPlaceholder')"
        clearable
        @update:value="emit('org-change', $event)"
      />
    </TfoFormItem>
    <TfoFormItem :label="t('iam.users.fields.workspace')">
      <TfoSelect
        v-model:value="model.workspaceId"
        :options="workspaceOptions"
        :placeholder="t('iam.users.form.organization.workspacePlaceholder')"
        clearable
        :loading="loadingWorkspaces"
        :disabled="!model.organizationId"
        @update:value="emit('workspace-change', $event)"
      />
    </TfoFormItem>
    <TfoFormItem :label="t('iam.users.fields.tenant')">
      <TfoSelect
        v-model:value="model.tenantId"
        :options="tenantOptions"
        :placeholder="t('iam.users.form.organization.tenantPlaceholder')"
        clearable
        :loading="loadingTenants"
        :disabled="!model.workspaceId"
      />
    </TfoFormItem>
    <TfoFormItem :label="t('iam.users.fields.role')">
      <TfoSelect
        v-model:value="model.roleId"
        :options="roleOptions"
        :placeholder="t('iam.users.form.organization.rolePlaceholder')"
        clearable
      />
    </TfoFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
