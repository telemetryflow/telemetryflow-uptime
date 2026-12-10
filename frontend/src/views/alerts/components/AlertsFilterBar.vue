<script setup lang="ts">
// AlertsFilterBar — severity / status / search filters for the firing-alerts
// overview. Uses the global .filter-row / .filter-select layout so every control
// lines up at the standard 38px height.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";
import type { AlertSeverity } from "@/types";
import type { AlertStatusFilter } from "../useAlertsData";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const severity = defineModel<AlertSeverity[]>("severity", { default: () => [] });
const status = defineModel<AlertStatusFilter[]>("status", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const severityOptions = computed(() => [
  { label: t("alerts.severity.critical"), value: "critical" },
  { label: t("alerts.severity.warning"), value: "warning" },
  { label: t("alerts.severity.info"), value: "info" },
]);
const statusOptions = computed(() => [
  { label: t("alerts.listFilter.statusFiring"), value: "firing" },
  { label: t("alerts.listFilter.statusResolved"), value: "resolved" },
  { label: t("alerts.listFilter.statusSilenced"), value: "silenced" },
  { label: t("alerts.listFilter.statusAcknowledged"), value: "acknowledged" },
]);
</script>

<template>
  <TfoFilterSection :title="t('alerts.listFilter.title')" icon="filter">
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
          {{ t('alerts.listFilter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('alerts.listFilter.searchPlaceholder')"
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
          {{ t('alerts.listFilter.severity') }}
        </label>
        <TfoSelect
          v-model:value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('alerts.listFilter.allSeverities')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('alerts.listFilter.status') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('alerts.listFilter.allStatuses')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
