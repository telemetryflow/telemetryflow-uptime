<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect, TfoButton } from "@/platform";
import { useReports } from "../useReportsState";

defineProps<{ filteredCount: number; totalCount: number }>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();
const { filterType, filterSchedule, filterStatus } = useReports();

const typeOptions = computed(() => [
  { label: t("reports.filter.typeDashboard"), value: "dashboard" },
  { label: t("reports.filter.typeMetric"), value: "metric" },
  { label: t("reports.filter.typeLog"), value: "log" },
  { label: t("reports.filter.typeTrace"), value: "trace" },
]);
const scheduleOptions = computed(() => [
  { label: t("reports.filter.scheduleDaily"), value: "daily" },
  { label: t("reports.filter.scheduleWeekly"), value: "weekly" },
  { label: t("reports.filter.scheduleMonthly"), value: "monthly" },
  { label: t("reports.filter.scheduleOnDemand"), value: "on_demand" },
]);
const statusOptions = computed(() => [
  { label: t("reports.filter.statusEnabled"), value: "enabled" },
  { label: t("reports.filter.statusDisabled"), value: "disabled" },
]);

const selectedType = computed({ get: () => filterType.value, set: (v) => { filterType.value = v; } });
const selectedSchedule = computed({ get: () => filterSchedule.value, set: (v) => { filterSchedule.value = v; } });
const selectedStatus = computed({ get: () => filterStatus.value, set: (v) => { filterStatus.value = v; } });
</script>

<template>
  <TfoFilterSection
    :title="t('reports.filter.title')"
    icon="filter"
    collapsible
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
          <template #icon-left>
            <TfoIcon icon="carbon:checkmark" />
          </template>
          {{ t("common.apply") }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="emit('refresh')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:restart" />
          </template>
          {{ t("common.refresh") }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:report" /> {{ t("reports.filter.type") }}</label>
        <TfoSelect
          v-model:value="selectedType"
          :options="typeOptions"
          :placeholder="t('reports.filter.allTypes')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:calendar" /> {{ t("reports.filter.schedule") }}</label>
        <TfoSelect
          v-model:value="selectedSchedule"
          :options="scheduleOptions"
          :placeholder="t('reports.filter.allSchedules')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t("reports.filter.status") }}</label>
        <TfoSelect
          v-model:value="selectedStatus"
          :options="statusOptions"
          :placeholder="t('reports.filter.allStatuses')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
