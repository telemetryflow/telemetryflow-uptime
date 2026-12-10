<script setup lang="ts">
/**
 * DeploymentFilters — service / environment / status / provider filter row.
 * Uses the global TfoFilterPanel; free-text search lives in the datatable.
 */
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { TfoFilterPanel, TfoSelect, TfoIcon } from "@/platform";
import type { DeploymentStatus, DeploymentProvider } from "@/api/deployment-tracking";

defineProps<{
  serviceOptions: SelectOption[];
  environmentOptions: SelectOption[];
  statusOptions: SelectOption[];
  providerOptions: SelectOption[];
  filteredCount: number;
  totalCount: number;
}>();

const filterService = defineModel<string | null>("service", { default: null });
const filterEnvironment = defineModel<string | null>("environment", { default: null });
const filterStatus = defineModel<DeploymentStatus | null>("status", { default: null });
const filterProvider = defineModel<DeploymentProvider | null>("provider", { default: null });

const emit = defineEmits<{ apply: []; reset: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoFilterPanel
    :title="t('operations.deployments.filter.title')"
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
          <TfoIcon icon="carbon:cube" />
          {{ t('operations.deployments.filter.service') }}
        </label>
        <TfoSelect
          v-model:value="filterService"
          :options="serviceOptions"
          :placeholder="t('operations.deployments.filter.allServices')"
          size="small"
          class="filter-select"
          clearable
          filterable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:deployment-pattern" />
          {{ t('operations.deployments.filter.environment') }}
        </label>
        <TfoSelect
          v-model:value="filterEnvironment"
          :options="environmentOptions"
          :placeholder="t('operations.deployments.filter.allEnvironments')"
          size="small"
          class="filter-select"
          clearable
          filterable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:flag" />
          {{ t('operations.deployments.filter.status') }}
        </label>
        <TfoSelect
          v-model:value="filterStatus"
          :options="statusOptions"
          :placeholder="t('operations.deployments.filter.allStatuses')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:branch" />
          {{ t('operations.deployments.filter.provider') }}
        </label>
        <TfoSelect
          v-model:value="filterProvider"
          :options="providerOptions"
          :placeholder="t('operations.deployments.filter.allProviders')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
    </div>
  </TfoFilterPanel>
</template>
