<script setup lang="ts">
/**
 * CardinalityFilter — filter controls for the Cardinality Explorer.
 * Uses the global TfoFilterSection + TfoSelect (never hand-rolled markup).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoSelect, TfoButton, TfoIcon } from "@/platform";
import type { CardinalityFilterState } from "../useCardinalityData";

const { t } = useI18n();

const props = defineProps<{
  filterState: CardinalityFilterState;
  capabilityOptions: string[];
  signalOptions: string[];
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<CardinalityFilterState>];
  apply: [];
  refresh: [];
}>();

const capabilitySelectOptions = computed(() => [
  { label: t("cardinality.filter.allCapabilities"), value: "" },
  ...props.capabilityOptions.map((c) => ({ label: c, value: c })),
]);

const signalSelectOptions = computed(() => [
  { label: t("cardinality.filter.allSignals"), value: "" },
  ...props.signalOptions.map((s) => ({ label: s, value: s })),
]);

const tierOptions = computed(() => [
  { label: t("cardinality.filter.allTiers"), value: "" },
  { label: "T1 · " + t("cardinality.tier.t1"), value: "T1" },
  { label: "T2 · " + t("cardinality.tier.t2"), value: "T2" },
  { label: "T3 · " + t("cardinality.tier.t3"), value: "T3" },
  { label: "T4 · " + t("cardinality.tier.t4"), value: "T4" },
  { label: "T5 · " + t("cardinality.tier.t5"), value: "T5" },
]);
</script>

<template>
  <TfoFilterSection :title="t('cardinality.filter.title')" icon="filter">
    <template #actions>
      <TfoButton variant="primary" size="sm" @click="emit('apply')">
        <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
        {{ t('common.apply') }}
      </TfoButton>
      <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
        <template #icon-left><TfoIcon icon="carbon:restart" /></template>
        {{ t('common.refresh') }}
      </TfoButton>
    </template>
    <div class="filter-row">
      <NInput
        :value="props.filterState.search"
        :placeholder="t('cardinality.filter.searchPlaceholder')"
        clearable
        @update:value="(v: string) => emit('update:filter', { search: v || '' })"
      />
      <TfoSelect
        :value="props.filterState.capability"
        :options="capabilitySelectOptions"
        @update:value="(v: string) => emit('update:filter', { capability: v })"
      />
      <TfoSelect
        :value="props.filterState.signal"
        :options="signalSelectOptions"
        @update:value="(v: string) => emit('update:filter', { signal: v })"
      />
      <TfoSelect
        :value="props.filterState.tier"
        :options="tierOptions"
        @update:value="(v: string) => emit('update:filter', { tier: v })"
      />
    </div>
  </TfoFilterSection>
</template>
