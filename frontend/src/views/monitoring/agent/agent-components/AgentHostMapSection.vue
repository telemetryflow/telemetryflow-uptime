<script setup lang="ts">
// AgentHostMapSection — Regions density grid + Datadog-style honeycomb "Agent
// Map" of the agent fleet, colored by CPU / Memory / Disk. Mirrors the Infra
// Host Map (reuses RegionGroupSection + TfoHexHostMap) but sourced from the
// shared agent store, so the region box + hex map drive the SAME region filter
// as the filter section above. Emits agent-click so the page can open the
// existing agent detail panel.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoCard,
  TfoSegmentedControl,
  TfoHexViewPanel,
  type TfoSegmentOption,
} from "@/platform";
import RegionGroupSection from "@/views/monitoring/infra/host-map/components/RegionGroupSection.vue";
import { useAgentMapData } from "../useAgentMapData";

const { t } = useI18n();

const emit = defineEmits<{ "agent-click": [id: string] }>();

const {
  metric,
  metricLabel,
  hexHosts,
  regionGroups,
  selectedRegion,
  toggleRegion,
  clearRegion,
} = useAgentMapData();

const METRIC_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "cpu", label: t("monitoring.agent.map.metric.cpu"), icon: "carbon:chip" },
  { value: "memory", label: t("monitoring.agent.map.metric.memory"), icon: "carbon:chart-histogram" },
  { value: "disk", label: t("monitoring.agent.map.metric.disk"), icon: "carbon:data-base" },
]);
</script>

<template>
  <RegionGroupSection
    :groups="regionGroups"
    :selected="selectedRegion"
    :healthy-statuses="['online', 'healthy']"
    @select="toggleRegion"
    @clear="clearRegion"
  />

  <TfoCard
    :title="t('monitoring.agent.map.title')"
    icon="carbon:hexagon-outline"
    :subtitle="t('monitoring.agent.map.subtitle')"
  >
    <template #actions>
      <TfoSegmentedControl v-model="metric" :options="METRIC_OPTIONS" size="small" />
    </template>

    <TfoHexViewPanel
      :hosts="hexHosts"
      :metric-label="metricLabel"
      :radius="58"
      grid-mode
      @host-click="(id: string) => emit('agent-click', id)"
    />
  </TfoCard>
</template>
