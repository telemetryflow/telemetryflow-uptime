<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import type { UserFormModel } from "./useUserForm";
import { TfoFormItem, TfoSelect } from "@/platform";

const { t } = useI18n();

defineProps<{
  model: UserFormModel;
  timezoneOptions: SelectOption[];
  localeOptions: SelectOption[];
}>();
</script>

<template>
  <div>
    <div class="form-row">
      <TfoFormItem :label="t('iam.users.fields.timezone')">
        <TfoSelect
          v-model:value="model.timezone"
          :options="timezoneOptions"
        />
      </TfoFormItem>
      <TfoFormItem :label="t('iam.users.fields.locale')">
        <TfoSelect
          v-model:value="model.locale"
          :options="localeOptions"
        />
      </TfoFormItem>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/iam/users/components/UserFormModal.scss"></style>
