<script setup lang="ts">
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import { TfoStatCard } from '@/platform'

const props = defineProps<{
  valueMap: StatPanelValueMap;
}>();

const STAT_PANEL_IDS = [
  'DBM20101', 'DBM20102', 'DBM20103', 'DBM20104',
  'DBM20105', 'DBM20106', 'DBM20107', 'DBM20108',
];

const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, props.valueMap);
</script>

<template>
  <div class="stat-grid">
    <TfoStatCard
      v-for="panel in panels"
      :key="panel.title"
      :label="panel.title"
      :value="panel.value ?? '--'"
      :icon="panel.icon ?? 'carbon:data-base'"
      :accent="(panel.color as any) ?? 'primary'"
      :unit="panel.unit"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/components/InstanceStatPanels.scss"></style>
