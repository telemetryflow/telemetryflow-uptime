<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import type { ServiceStatus } from "@/api/service-map";
import { TfoFilterSection, TfoSelect, TfoInput, TfoBadge, TfoIcon } from "@/platform";

/**
 * HTTP Service Map — filter section (Search + Status + Namespace).
 * Mirrors the Map tab filter styling (TfoFilterSection + .filter-row).
 */
defineProps<{
  statusOptions: SelectOption[];
  namespaceOptions: SelectOption[];
  matchedCount: number;
  totalCount: number;
}>();

const search = defineModel<string>("search", { default: "" });
const status = defineModel<ServiceStatus[]>("status", { default: () => [] });
const namespace = defineModel<string[]>("namespace", { default: () => [] });

const { t } = useI18n();
</script>

<template>
  <TfoFilterSection
    :title="t('monitoring.serviceMap.filtersTitle')"
    icon="filter"
    collapsible
  >
    <template #actions>
      <TfoBadge :variant="matchedCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ matchedCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('common.search') }}
        </label>
        <TfoInput
          v-model="search"
          :placeholder="t('monitoring.serviceMap.http.searchPlaceholder')"
          icon="carbon:search"
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('monitoring.serviceMap.statusLabel') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          :placeholder="t('monitoring.serviceMap.allStatuses')"
          size="small"
          class="filter-select"
          clearable
          multiple
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:namespace" />
          {{ t('monitoring.serviceMap.namespaceLabel') }}
        </label>
        <TfoSelect
          v-model:value="namespace"
          :options="namespaceOptions"
          :placeholder="t('monitoring.serviceMap.allNamespaces')"
          size="small"
          class="filter-select"
          clearable
          multiple
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
