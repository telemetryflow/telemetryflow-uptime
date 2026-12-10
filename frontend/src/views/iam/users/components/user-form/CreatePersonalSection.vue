<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { UserFormModel } from "./useUserForm";
import { TfoFormItem, TfoTextInput } from "@/platform";

const { t } = useI18n();

defineProps<{ model: UserFormModel }>();
</script>

<template>
  <div>
    <div class="form-row">
      <TfoFormItem
        :label="t('iam.users.fields.firstName')"
        path="firstName"
      >
        <TfoTextInput
          v-model:value="model.firstName"
          :placeholder="t('iam.users.form.personal.firstNamePlaceholder')"
        />
      </TfoFormItem>
      <TfoFormItem
        :label="t('iam.users.fields.lastName')"
        path="lastName"
      >
        <TfoTextInput
          v-model:value="model.lastName"
          :placeholder="t('iam.users.form.personal.lastNamePlaceholder')"
        />
      </TfoFormItem>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
