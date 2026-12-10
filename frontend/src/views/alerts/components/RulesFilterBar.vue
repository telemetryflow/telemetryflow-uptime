<script setup lang="ts">
// RulesFilterBar — severity / status / search filters for alert rules.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";
import type { AlertSeverity } from "@/types";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const severity = defineModel<AlertSeverity[]>("severity", { default: () => [] });
const status = defineModel<Array<"enabled" | "disabled">>("status", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const severityOptions = computed(() => [
  { label: t("alerts.severity.critical"), value: "critical" },
  { label: t("alerts.severity.warning"), value: "warning" },
  { label: t("alerts.severity.info"), value: "info" },
]);
const statusOptions = computed(() => [
  { label: t("alerts.rulesFilter.enabled"), value: "enabled" },
  { label: t("alerts.rulesFilter.disabled"), value: "disabled" },
]);
</script>

<template>
  <TfoFilterSection :title="t('alerts.rulesFilter.title')" icon="filter">
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('alerts.rulesFilter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('alerts.rulesFilter.searchPlaceholder')"
          clearable
          size="small"
          class="filter-select"
        >
          <template #prefix><TfoIcon icon="carbon:search" :size="14" /></template>
        </NInput>
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:warning-alt" />
          {{ t('alerts.rulesFilter.severity') }}
        </label>
        <TfoSelect
          v-model:value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('alerts.rulesFilter.allSeverities')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('alerts.rulesFilter.status') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('alerts.rulesFilter.allStatuses')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
