<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect, TfoButton } from '@/platform';
import { useReports } from '../useReportsState';

defineProps<{ filteredCount: number; totalCount: number }>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();
const {
  scheduleFilterStatus,
  scheduleFilterFrequency,
  scheduleFilterType,
  scheduleStatusOptions,
  scheduleFrequencyOptions,
  scheduleTypeOptions,
} = useReports();

const selectedStatus = computed({
  get: () => scheduleFilterStatus.value,
  set: (v) => { scheduleFilterStatus.value = v; },
});
const selectedFrequency = computed({
  get: () => scheduleFilterFrequency.value,
  set: (v) => { scheduleFilterFrequency.value = v; },
});
const selectedType = computed({
  get: () => scheduleFilterType.value,
  set: (v) => { scheduleFilterType.value = v; },
});
</script>

<template>
  <TfoFilterSection
    :title="t('reports.scheduleFilter.title')"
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
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="emit('refresh')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:restart" />
          </template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('reports.filter.status') }}</label>
        <TfoSelect
          v-model:value="selectedStatus"
          :options="scheduleStatusOptions"
          :placeholder="t('reports.filter.allStatuses')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:calendar" /> {{ t('reports.scheduleFilter.frequency') }}</label>
        <TfoSelect
          v-model:value="selectedFrequency"
          :options="scheduleFrequencyOptions"
          :placeholder="t('reports.filter.allSchedules')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:report" /> {{ t('reports.filter.type') }}</label>
        <TfoSelect
          v-model:value="selectedType"
          :options="scheduleTypeOptions"
          :placeholder="t('reports.filter.allTypes')"
          size="small"
          class="filter-select"
          clearable
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
