<script setup lang="ts">
// TrafficStatPanels — mandatory 8-card stat row (first block after header).
// Values derived from real traffic data via the composable's `stats`.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

interface TrafficStats {
  totalFlows: number;
  requestRate: number;
  errorRate: number;
  droppedFlows: number;
  activeSource: string;
  servicePairs: number;
  dnsQueries: number;
  topTalker: string;
  topTalkerRate: number;
}

const props = defineProps<{ stats: TrafficStats }>();
const { t } = useI18n();

const requestRateLabel = computed(
  () => `${props.stats.requestRate.toFixed(1)} req/s`,
);
const errorRateLabel = computed(() => `${props.stats.errorRate.toFixed(1)}%`);
const sourceLabel = computed(() => {
  const a = (props.stats.activeSource || "none").toLowerCase();
  return a === "none"
    ? t("monitoring.kubernetes.traffic.sourceNone")
    : props.stats.activeSource;
});
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statTotalFlows')" :value="stats.totalFlows" icon="carbon:flow" accent="primary" format="compact" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statRequestRate')" :value="requestRateLabel" icon="carbon:activity" accent="info" format="none" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statErrorRate')" :value="errorRateLabel" icon="carbon:warning-alt" accent="warning" format="none" value-color="#f59e0b" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statDroppedFlows')" :value="stats.droppedFlows" icon="carbon:close-outline" accent="error" value-color="#ef4444" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statActiveSource')" :value="sourceLabel" icon="carbon:satellite-radar" accent="default" format="none" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statServicePairs')" :value="stats.servicePairs" icon="carbon:connect" accent="info" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statDnsQueries')" :value="stats.dnsQueries" icon="carbon:dns-services" accent="primary" format="compact" />
    <TfoStatCard :label="t('monitoring.kubernetes.traffic.statTopTalker')" :value="stats.topTalker" icon="carbon:chat" accent="success" format="none" value-color="#22c55e" />
  </div>
</template>
