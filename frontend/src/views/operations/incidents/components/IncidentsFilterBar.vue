<script setup lang="ts">
// IncidentsFilterBar — search / severity / status filters for the incidents
// list. Uses the global TfoFilterSection + .filter-row layout.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";
import type { AlertSeverity, AlertStatus } from "@/types";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const severity = defineModel<AlertSeverity[]>("severity", { default: () => [] });
const status = defineModel<AlertStatus[]>("status", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const severityOptions = computed(() => [
  { label: t("operations.incidents.severity.critical"), value: "critical" },
  { label: t("operations.incidents.severity.warning"), value: "warning" },
  { label: t("operations.incidents.severity.info"), value: "info" },
]);
const statusOptions = computed(() => [
  { label: t("operations.incidents.status.firing"), value: "firing" },
  { label: t("operations.incidents.status.acknowledged"), value: "pending" },
  { label: t("operations.incidents.status.resolved"), value: "resolved" },
]);
</script>

<template>
  <TfoFilterSection
    :title="t('operations.incidents.filter.title')"
    icon="filter"
  >
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton
          variant="primary"
          size="sm"
          @click="emit('apply')"
        >
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="emit('refresh')"
        >
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('operations.incidents.filter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('operations.incidents.filter.searchPlaceholder')"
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
          {{ t('operations.incidents.filter.severity') }}
        </label>
        <TfoSelect
          v-model:value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.incidents.filter.allSeverities')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('operations.incidents.filter.status') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.incidents.filter.allStatuses')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
