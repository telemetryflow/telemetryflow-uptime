<script setup lang="ts">
/**
 * InstanceStatPanels — KPI tiles for the CockroachDB instance detail page.
 * Rendered through the global TfoStatCard component so the visual style
 * matches every other KPI surface across the platform. Accepts the same
 * `valueMap` shape the original view produced.
 */
import { computed, type ComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();

export interface InstanceStatValueMap {
  qps: ComputedRef<string | number>;
  connections: ComputedRef<string | number>;
  ranges: ComputedRef<string | number>;
  storageUtilization: ComputedRef<string | number>;
}

const props = defineProps<{
  valueMap: InstanceStatValueMap;
}>();

const panels = computed(() => [
  {
    label: 'QPS',
    value: props.valueMap.qps.value,
    icon: 'carbon:query',
    accent: 'info' as const,
  },
  {
    label: t('monitoring.database.cockroachdb.stat.connections'),
    value: props.valueMap.connections.value,
    icon: 'carbon:connect',
    accent: 'success' as const,
  },
  {
    label: t('monitoring.database.cockroachdb.stat.ranges'),
    value: props.valueMap.ranges.value,
    icon: 'carbon:grid',
    accent: 'primary' as const,
  },
  {
    label: t('monitoring.database.cockroachdb.stat.storageUtilization'),
    value: props.valueMap.storageUtilization.value,
    icon: 'carbon:save',
    accent: 'warning' as const,
  },
]);
</script>

<template>
  <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <TfoStatCard
      v-for="panel in panels"
      :key="panel.label"
      :label="panel.label"
      :value="panel.value"
      :icon="panel.icon"
      :accent="panel.accent"
    />
  </div>
</template>
