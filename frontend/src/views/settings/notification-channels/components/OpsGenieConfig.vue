<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect } from "@/platform";

const { t } = useI18n();

export interface OpsGenieConfigModel {
  apiKey: string;
  apiUrl: string;
  priority: "P1" | "P2" | "P3" | "P4" | "P5";
  tags: string;
}

const priorityOptions = computed(() => [
  { label: t("settings.notifications.opsgenie.priority.p1"), value: "P1" },
  { label: t("settings.notifications.opsgenie.priority.p2"), value: "P2" },
  { label: t("settings.notifications.opsgenie.priority.p3"), value: "P3" },
  { label: t("settings.notifications.opsgenie.priority.p4"), value: "P4" },
  { label: t("settings.notifications.opsgenie.priority.p5"), value: "P5" },
]);

const props = defineProps<{ modelValue: OpsGenieConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: OpsGenieConfigModel): void;
}>();

function update(partial: Partial<OpsGenieConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <n-form-item :label="t('settings.notifications.opsgenie.apiKey')">
    <n-input
      :value="modelValue.apiKey"
      type="password"
      :placeholder="t('settings.notifications.opsgenie.apiKeyPlaceholder')"
      @update:value="update({ apiKey: $event })"
    >
      <template #suffix>
        <TfoIcon icon="carbon:locked" />
      </template>
    </n-input>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.opsgenie.apiUrl')">
    <n-input
      :value="modelValue.apiUrl"
      placeholder="https://api.opsgenie.com/v2/alerts"
      @update:value="update({ apiUrl: $event })"
    />
    <template #feedback>
      <span class="form-hint">{{ t('settings.notifications.opsgenie.apiUrlHint') }}</span>
    </template>
  </n-form-item>
  <n-form-item :label="t('settings.notifications.opsgenie.priorityLabel')">
    <TfoSelect
      :value="modelValue.priority"
      :options="priorityOptions"
      @update:value="update({ priority: $event })"
    />
  </n-form-item>
  <n-form-item :label="t('settings.notifications.opsgenie.tags')">
    <n-input
      :value="modelValue.tags"
      placeholder="tag1, tag2, tag3"
      @update:value="update({ tags: $event })"
    />
  </n-form-item>
</template>
