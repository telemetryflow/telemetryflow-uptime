<script setup lang="ts">
import { NButton, NPopconfirm } from "naive-ui";
import { TfoSectionLabel } from "@/platform";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const emit = defineEmits<{
  "view-page": [];
  "copy-secure-link": [];
  edit: [];
  "manage-incidents": [];
  delete: [];
}>();
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:settings-adjust" :label="t('monitoring.statusPage.actions')" />
    <div class="actions-card">
      <NButton
        type="primary"
        size="small"
        @click="emit('view-page')"
      >
        <template #icon>
          <TfoIcon icon="carbon:launch" />
        </template>
        {{ t('monitoring.statusPage.viewPage') }}
      </NButton>
      <NButton
        type="success"
        size="small"
        @click="emit('copy-secure-link')"
      >
        <template #icon>
          <TfoIcon icon="carbon:link" />
        </template>
        {{ t('monitoring.statusPage.copySecureLink') }}
      </NButton>
      <NButton
        type="info"
        size="small"
        @click="emit('edit')"
      >
        <template #icon>
          <TfoIcon icon="carbon:edit" />
        </template>
        {{ t('monitoring.statusPage.edit') }}
      </NButton>
      <NButton
        type="warning"
        size="small"
        @click="emit('manage-incidents')"
      >
        <template #icon>
          <TfoIcon icon="carbon:warning-alt" />
        </template>
        {{ t('monitoring.statusPage.incidents') }}
      </NButton>
      <NPopconfirm @positive-click="emit('delete')">
        <template #trigger>
          <NButton
            type="error"
            size="small"
          >
            <template #icon>
              <TfoIcon icon="carbon:trash-can" />
            </template>
            {{ t('monitoring.statusPage.delete') }}
          </NButton>
        </template>
        {{ t('monitoring.statusPage.deleteConfirm') }}
      </NPopconfirm>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
