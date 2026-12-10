<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { UserFormModel } from "./useUserForm";
import { TfoFormItem, TfoTextInput } from "@/platform";

const { t } = useI18n();

defineProps<{ model: UserFormModel }>();
</script>

<template>
  <div>
    <TfoFormItem :label="t('iam.users.fields.email')">
      <TfoTextInput
        :value="model.email"
        disabled
      />
    </TfoFormItem>
    <div class="form-row">
      <TfoFormItem
        :label="t('iam.users.fields.firstName')"
        path="firstName"
      >
        <TfoTextInput v-model:value="model.firstName" />
      </TfoFormItem>
      <TfoFormItem
        :label="t('iam.users.fields.lastName')"
        path="lastName"
      >
        <TfoTextInput v-model:value="model.lastName" />
      </TfoFormItem>
    </div>
    <TfoFormItem :label="t('iam.users.fields.avatarUrl')">
      <TfoTextInput
        v-model:value="model.avatar"
        placeholder="https://..."
      />
    </TfoFormItem>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
