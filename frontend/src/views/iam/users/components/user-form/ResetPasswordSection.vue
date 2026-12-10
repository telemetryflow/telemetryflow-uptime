<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoFormItem, TfoTextInput } from "@/platform";

const { t } = useI18n();

defineProps<{
  model: { password: string; confirm: string };
  email: string | undefined;
}>();
</script>

<template>
  <div>
    <n-alert
      type="warning"
      class="mb-4"
      :show-icon="true"
    >
      {{ t("iam.users.form.resetPassword.intro") }}
      <strong>{{ email }}</strong>{{ t("iam.users.form.resetPassword.introSuffix") }}
    </n-alert>
    <TfoFormItem
      :label="t('iam.users.form.resetPassword.newPassword')"
      path="password"
    >
      <TfoTextInput
        v-model:value="model.password"
        type="password"
        show-password-on="click"
      />
    </TfoFormItem>
    <TfoFormItem
      :label="t('iam.users.form.resetPassword.confirmPassword')"
      path="confirm"
    >
      <TfoTextInput
        v-model:value="model.confirm"
        type="password"
        show-password-on="click"
      />
    </TfoFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
