<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect } from "@/platform";

const { t } = useI18n();

export interface ServiceNowConfigModel {
  instanceUrl: string;
  username: string;
  password: string;
  tableName: string;
  assignmentGroup: string;
  callerId: string;
  impact: "1" | "2" | "3";
}

const impactOptions = computed(() => [
  { label: t("settings.notifications.servicenow.impact.high"), value: "1" },
  { label: t("settings.notifications.servicenow.impact.medium"), value: "2" },
  { label: t("settings.notifications.servicenow.impact.low"), value: "3" },
]);

const props = defineProps<{ modelValue: ServiceNowConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: ServiceNowConfigModel): void;
}>();

function update(partial: Partial<ServiceNowConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="t('settings.notifications.servicenow.instanceUrl')">
    <n-input
      :value="modelValue.instanceUrl"
      :placeholder="t('settings.notifications.servicenow.instanceUrlPlaceholder')"
      @update:value="update({ instanceUrl: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:cloud" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.username')">
    <n-input
      :value="modelValue.username"
      :placeholder="t('settings.notifications.servicenow.usernamePlaceholder')"
      @update:value="update({ username: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.password')">
    <n-input
      :value="modelValue.password"
      type="password"
      show-password-on="click"
      :placeholder="t('settings.notifications.servicenow.passwordPlaceholder')"
      @update:value="update({ password: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.tableName')">
    <n-input
      :value="modelValue.tableName"
      :placeholder="t('settings.notifications.servicenow.tableNamePlaceholder')"
      @update:value="update({ tableName: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.assignmentGroup')">
    <n-input
      :value="modelValue.assignmentGroup"
      :placeholder="t('settings.notifications.servicenow.assignmentGroupPlaceholder')"
      @update:value="update({ assignmentGroup: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.callerId')">
    <n-input
      :value="modelValue.callerId"
      :placeholder="t('settings.notifications.servicenow.callerIdPlaceholder')"
      @update:value="update({ callerId: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.servicenow.impactLabel')">
    <TfoSelect
      :value="modelValue.impact"
      :options="impactOptions"
      @update:value="update({ impact: $event })"
    />
  </n-form-item>
</template>
