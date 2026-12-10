<script setup lang="ts">
/**
 * ErrorIssueFilters — state / level / environment filter row for the Issues List.
 * Uses the global TfoFilterPanel; the free-text search lives in the datatable.
 */
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { TfoFilterPanel, TfoSelect, TfoIcon } from "@/platform";
import type { IssueState, IssueLevel } from "@/api/error-tracking";

defineProps<{
  stateOptions: SelectOption[];
  levelOptions: SelectOption[];
  environmentOptions: SelectOption[];
  filteredCount: number;
  totalCount: number;
}>();

const filterState = defineModel<IssueState | null>("state", { default: null });
const filterLevel = defineModel<IssueLevel | null>("level", { default: null });
const filterEnvironment = defineModel<string | null>("environment", { default: null });

const emit = defineEmits<{ apply: []; reset: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoFilterPanel
    :title="t('monitoring.errorTracking.filters.title')"
    icon="filter"
    collapsible
    :filtered-count="filteredCount"
    :total-count="totalCount"
    :apply-label="t('common.apply')"
    :refresh-label="t('common.refresh')"
    @apply="emit('apply')"
    @reset="emit('reset')"
  >
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:flag" />
          {{ t('monitoring.errorTracking.filters.state') }}
        </label>
        <TfoSelect
          v-model:value="filterState"
          :options="stateOptions"
          :placeholder="t('monitoring.errorTracking.filters.allStates')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:warning" />
          {{ t('monitoring.errorTracking.filters.level') }}
        </label>
        <TfoSelect
          v-model:value="filterLevel"
          :options="levelOptions"
          :placeholder="t('monitoring.errorTracking.filters.allLevels')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:deployment-pattern" />
          {{ t('monitoring.errorTracking.filters.environment') }}
        </label>
        <TfoSelect
          v-model:value="filterEnvironment"
          :options="environmentOptions"
          :placeholder="t('monitoring.errorTracking.filters.allEnvironments')"
          size="small"
          class="filter-select"
          clearable
          filterable
        />
      </div>
    </div>
  </TfoFilterPanel>
</template>
