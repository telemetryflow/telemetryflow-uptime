<script setup lang="ts">
// ServiceMapControls — full dependency-graph filter row: Search, Status, Type,
// Namespace and Environment (matching the Map tab / SIN Discover filter).
// Wrapped in the global TfoFilterSection; every option list is derived from the
// real loaded services in useServiceMapData.
import { useI18n } from "vue-i18n";
import {
  TfoFilterSection,
  TfoSelect,
  TfoInput,
  TfoIcon,
  TfoBadge,
  TfoButton,
} from "@/platform";
import type { SelectOption } from "naive-ui";
import type { ServiceStatus, ServiceType } from "@/api/service-map";

const props = defineProps<{
  filterSearch: string;
  filterStatus: ServiceStatus[];
  filterType: ServiceType[];
  filterNamespace: string[];
  filterEnvironment: string[];
  statusOptions: SelectOption[];
  typeOptions: SelectOption[];
  namespaceOptions: SelectOption[];
  environmentOptions: SelectOption[];
  count?: number;
  total?: number;
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:filterSearch": [v: string];
  "update:filterStatus": [v: ServiceStatus[]];
  "update:filterType": [v: ServiceType[]];
  "update:filterNamespace": [v: string[]];
  "update:filterEnvironment": [v: string[]];
  apply: [];
  refresh: [];
}>();

const { t } = useI18n();

// keep props referenced for template clarity
void props;
</script>

<template>
  <TfoFilterSection
    :title="t('monitoring.serviceMap.dg.filtersTitle')"
    icon="carbon:filter"
    collapsible
  >
    <template #actions>
      <TfoBadge :variant="(count ?? 0) > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ count ?? 0 }}</span> / {{ total ?? 0 }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('common.search') }}
        </label>
        <TfoInput
          :model-value="filterSearch"
          :placeholder="t('common.searchPlaceholder')"
          icon="carbon:search"
          class="filter-select"
          @update:model-value="(v: string) => emit('update:filterSearch', v)"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('monitoring.serviceMap.statusLabel') }}
        </label>
        <TfoSelect
          :value="filterStatus"
          :options="statusOptions"
          :placeholder="t('monitoring.serviceMap.allStatuses')"
          size="small"
          class="filter-select"
          clearable
          multiple
          @update:value="(v: ServiceStatus[]) => emit('update:filterStatus', v ?? [])"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:category" />
          {{ t('monitoring.serviceMap.typeLabel') }}
        </label>
        <TfoSelect
          :value="filterType"
          :options="typeOptions"
          :placeholder="t('monitoring.serviceMap.allTypes')"
          size="small"
          class="filter-select"
          clearable
          multiple
          max-tag-count="responsive"
          @update:value="(v: ServiceType[]) => emit('update:filterType', v ?? [])"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:namespace" />
          {{ t('monitoring.serviceMap.namespaceLabel') }}
        </label>
        <TfoSelect
          :value="filterNamespace"
          :options="namespaceOptions"
          :placeholder="t('monitoring.serviceMap.allNamespaces')"
          size="small"
          class="filter-select"
          clearable
          filterable
          multiple
          @update:value="(v: string[]) => emit('update:filterNamespace', v ?? [])"
        />
      </div>

      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:deployment-pattern" />
          {{ t('monitoring.serviceMap.environmentLabel') }}
        </label>
        <TfoSelect
          :value="filterEnvironment"
          :options="environmentOptions"
          :placeholder="t('monitoring.serviceMap.allEnvironments')"
          size="small"
          class="filter-select"
          clearable
          filterable
          multiple
          @update:value="(v: string[]) => emit('update:filterEnvironment', v ?? [])"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
