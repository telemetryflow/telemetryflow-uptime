<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect } from "@/platform";

const { t } = useI18n();

export interface PagerDutyConfigModel {
  integrationKey: string;
  severity: "critical" | "error" | "warning" | "info";
  dedupKey: string;
}

const severityOptions = computed(() => [
  { label: t("settings.notifications.pagerduty.severity.critical"), value: "critical" },
  { label: t("settings.notifications.pagerduty.severity.error"), value: "error" },
  { label: t("settings.notifications.pagerduty.severity.warning"), value: "warning" },
  { label: t("settings.notifications.pagerduty.severity.info"), value: "info" },
]);

const props = defineProps<{ modelValue: PagerDutyConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: PagerDutyConfigModel): void;
}>();

function update(partial: Partial<PagerDutyConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="t('settings.notifications.pagerduty.integrationKey')">
    <n-input
      :value="modelValue.integrationKey"
      type="password"
      :placeholder="t('settings.notifications.pagerduty.integrationKeyPlaceholder')"
      @update:value="update({ integrationKey: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.pagerduty.defaultSeverity')">
    <TfoSelect
      :value="modelValue.severity"
      :options="severityOptions"
      @update:value="update({ severity: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.pagerduty.dedupKey')">
    <n-input
      :value="modelValue.dedupKey"
      :placeholder="t('settings.notifications.pagerduty.dedupKeyPlaceholder')"
      @update:value="update({ dedupKey: $event })"
    />
  </n-form-item>
</template>
