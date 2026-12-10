<script setup lang="ts">
/**
 * SIN Service Filters — Discover tab filter row (search, status, type,
 * namespace, environment). Uses the global TfoFilterSection + standard
 * .filter-row layout.
 */
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import {
  TfoFilterPanel,
  TfoSelect,
  TfoInput,
  TfoIcon,
} from "@/platform";
import type { ServiceStatus, ServiceType } from "@/api/service-intelligence";

defineProps<{
  statusOptions: SelectOption[];
  typeOptions: SelectOption[];
  namespaceOptions: SelectOption[];
  environmentOptions: SelectOption[];
  matchedCount: number;
  totalCount: number;
  loading: boolean;
}>();

const emit = defineEmits<{ refresh: [] }>();

const search = defineModel<string>("search", { default: "" });
const status = defineModel<ServiceStatus[]>("status", { default: () => [] });
const type = defineModel<ServiceType[]>("type", { default: () => [] });
const namespace = defineModel<string[]>("namespace", { default: () => [] });
const environment = defineModel<string[]>("environment", { default: () => [] });

const { t } = useI18n();

function onReset() {
  search.value = "";
  status.value = [];
  type.value = [];
  namespace.value = [];
  environment.value = [];
  emit("refresh");
}
</script>

<template>
  <TfoFilterPanel
    :title="t('monitoring.serviceIntelligence.filtersTitle')"
    icon="filter"
    collapsible
    :filtered-count="matchedCount"
    :total-count="totalCount"
    :apply-label="t('common.apply')"
    :refresh-label="t('common.refresh')"
    @apply="emit('refresh')"
    @reset="onReset"
  >
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('common.search') }}
        </label>
        <TfoInput
          v-model="search"
          :placeholder="t('monitoring.serviceIntelligence.searchPlaceholder')"
          icon="carbon:search"
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('monitoring.serviceIntelligence.statusLabel') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          :placeholder="t('monitoring.serviceIntelligence.allStatuses')"
          size="small"
          class="filter-select"
          clearable
          multiple
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:category" />
          {{ t('monitoring.serviceIntelligence.typeLabel') }}
        </label>
        <TfoSelect
          v-model:value="type"
          :options="typeOptions"
          :placeholder="t('monitoring.serviceIntelligence.allTypes')"
          size="small"
          class="filter-select"
          clearable
          multiple
          :max-tag-count="'responsive'"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:namespace" />
          {{ t('monitoring.serviceIntelligence.namespaceLabel') }}
        </label>
        <TfoSelect
          v-model:value="namespace"
          :options="namespaceOptions"
          :placeholder="t('monitoring.serviceIntelligence.allNamespaces')"
          size="small"
          class="filter-select"
          clearable
          multiple
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:deployment-pattern" />
          {{ t('monitoring.serviceIntelligence.environmentLabel') }}
        </label>
        <TfoSelect
          v-model:value="environment"
          :options="environmentOptions"
          :placeholder="t('monitoring.serviceIntelligence.allEnvironments')"
          size="small"
          class="filter-select"
          clearable
          multiple
        />
      </div>
    </div>
  </TfoFilterPanel>
</template>
