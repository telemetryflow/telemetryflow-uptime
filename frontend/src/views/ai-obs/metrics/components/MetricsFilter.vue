<script setup lang="ts">
/**
 * MetricsFilter — time-range + bucket-interval controls for the LLM Metrics
 * Dashboard. Uses the global TfoFilterSection + TfoSelect with the standard
 * Apply + Refresh #actions buttons (matches AiObsFilter).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoSelect, TfoButton, TfoIcon } from "@/platform";
import {
  RANGE_OPTIONS,
  INTERVAL_OPTIONS,
  type MetricsFilterState,
} from "../useAiObsMetricsData";

const { t } = useI18n();

const props = defineProps<{
  filterState: MetricsFilterState;
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<MetricsFilterState>];
  apply: [];
  refresh: [];
}>();

const rangeOptions = computed(() =>
  RANGE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const intervalOptions = computed(() =>
  INTERVAL_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
</script>

<template>
  <TfoFilterSection :title="t('aiObsMetrics.filter.title')" icon="filter">
    <template #actions>
      <TfoButton variant="primary" size="sm" @click="emit('apply')">
        <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
        {{ t("common.apply") }}
      </TfoButton>
      <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
        <template #icon-left><TfoIcon icon="carbon:restart" /></template>
        {{ t("common.refresh") }}
      </TfoButton>
    </template>
    <div class="filter-row">
      <TfoSelect
        :value="props.filterState.rangeMs"
        :options="rangeOptions"
        @update:value="(v: number) => emit('update:filter', { rangeMs: v })"
      />
      <TfoSelect
        :value="props.filterState.intervalSec"
        :options="intervalOptions"
        @update:value="(v: number) => emit('update:filter', { intervalSec: v })"
      />
    </div>
  </TfoFilterSection>
</template>
