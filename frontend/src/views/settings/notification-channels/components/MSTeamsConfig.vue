<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { brandDefaults } from "@/config";

const { t } = useI18n();

export interface MSTeamsConfigModel {
  webhookUrl: string;
  title: string;
}

const props = defineProps<{ modelValue: MSTeamsConfigModel }>();
const emit = defineEmits<{
  (e: "update:modelValue", v: MSTeamsConfigModel): void;
}>();

function update(partial: Partial<MSTeamsConfigModel>) {
  emit("update:modelValue", { ...props.modelValue, ...partial });
}
</script>

<template>
  <!-- Migration notice: Office 365 connectors retire April 30, 2026 -->
  <n-alert
    type="warning"
    :bordered="false"
    style="margin-bottom: 12px"
  >
    <template #header>
      {{ t('settings.notifications.msteams.workflowRequired') }}
    </template>
    Office 365 Connector URLs (<code>outlook.office.com/webhook/...</code>) are
    retired as of <strong>April 30, 2026</strong>. Use a
    <strong>Power Automate Workflow</strong> webhook URL instead. In Teams,
    go to a channel → <em>Workflows</em> → <em>Post to a channel when a webhook
      request is received</em>.
  </n-alert>

  <n-form-item :label="`${t('settings.notifications.msteams.webhookUrl')} *`">
    <n-input
      :value="modelValue.webhookUrl"
      placeholder="https://prod-XX.westus.logic.azure.com:443/workflows/..."
      @update:value="update({ webhookUrl: $event })"
    />
    <template #feedback>
      <p class="form-hint">
        {{ t('settings.notifications.msteams.webhookHint') }}
      </p>
    </template>
  </n-form-item>

  <n-form-item :label="t('settings.notifications.msteams.cardTitle')">
    <n-input
      :value="modelValue.title"
      :placeholder="brandDefaults.alertTitle"
      @update:value="update({ title: $event })"
    />
  </n-form-item>
</template>
