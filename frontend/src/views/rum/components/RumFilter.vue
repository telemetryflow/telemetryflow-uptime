<script setup lang="ts">
/**
 * RumFilter — time-range + device + errors-only controls for the RUM pages.
 * Uses the global TfoFilterSection + TfoSelect with the standard Apply + Refresh
 * #actions buttons (matches AiObsFilter).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoSelect, TfoButton, TfoIcon } from "@/platform";
import { RANGE_OPTIONS, DEVICE_OPTIONS, type RumFilterState } from "../useRumData";

const { t } = useI18n();

const props = defineProps<{
  filterState: RumFilterState;
}>();

const emit = defineEmits<{
  "update:filter": [next: Partial<RumFilterState>];
  apply: [];
  refresh: [];
}>();

const rangeOptions = computed(() =>
  RANGE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const deviceOptions = computed(() =>
  DEVICE_OPTIONS.map((o) => ({ label: t(o.labelKey), value: o.value })),
);
const errorOptions = computed(() => [
  { label: t("rum.filter.allSessions"), value: "all" },
  { label: t("rum.filter.errorsOnly"), value: "errors" },
]);
</script>

<template>
  <TfoFilterSection :title="t('rum.filter.title')" icon="filter">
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
        :value="props.filterState.deviceType"
        :options="deviceOptions"
        @update:value="(v: string) => emit('update:filter', { deviceType: v })"
      />
      <TfoSelect
        :value="props.filterState.errorsOnly ? 'errors' : 'all'"
        :options="errorOptions"
        @update:value="(v: string) => emit('update:filter', { errorsOnly: v === 'errors' })"
      />
    </div>
  </TfoFilterSection>
</template>
