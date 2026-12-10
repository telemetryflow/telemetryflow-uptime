<script setup lang="ts">
/**
 * MonitorsFilter — time-range + severity controls for the AI Monitors page.
 * Uses the global TfoFilterSection + TfoSelect with the standard Apply +
 * Refresh #actions buttons.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoSelect, TfoButton, TfoIcon } from "@/platform";
import {
  MONITORS_RANGE_OPTIONS,
  MONITORS_SEVERITY_OPTIONS,
  type MonitorsFilterState,
} from "../useAiObsMonitorsData";

const { t } = useI18n();

const props = defineProps<{
  filterState: MonitorsFilterState;
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<MonitorsFilterState>];
  apply: [];
  refresh: [];
}>();

const rangeOptions = computed(() =>
  MONITORS_RANGE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const severityOptions = computed(() =>
  MONITORS_SEVERITY_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
</script>

<template>
  <TfoFilterSection :title="t('aiObsMonitors.filter.title')" icon="filter">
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
        :value="props.filterState.severity"
        :options="severityOptions"
        multiple
        clearable
        :placeholder="t('aiObsMonitors.filter.severityAll')"
        @update:value="(v: MonitorsFilterState['severity']) => emit('update:filter', { severity: v })"
      />
    </div>
  </TfoFilterSection>
</template>
