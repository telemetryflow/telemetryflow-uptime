<script setup lang="ts">
// TopologyStatPanels — mandatory 8-card stat row (first block after header).
// Values derived from real topology data via the composable's `stats`.
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

interface TopologyStats {
  nodeCount: number;
  edgeCount: number;
  healthy: number;
  degraded: number;
  unhealthy: number;
  namespaces: number;
  unprotectedEdges: number;
  viewMode: string;
  clusterId: string;
}

const props = defineProps<{ stats: TopologyStats }>();
const { t } = useI18n();

const viewModeLabel = () =>
  props.stats.viewMode === "traffic"
    ? t("monitoring.kubernetes.topology.viewTraffic")
    : t("monitoring.kubernetes.topology.viewResources");
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statNodes')" :value="stats.nodeCount" icon="carbon:network-4" accent="primary" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statEdges')" :value="stats.edgeCount" icon="carbon:connect" accent="info" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statHealthy')" :value="stats.healthy" icon="carbon:checkmark-outline" accent="success" value-color="#22c55e" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statDegraded')" :value="stats.degraded" icon="carbon:warning-alt" accent="warning" value-color="#f59e0b" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statUnhealthy')" :value="stats.unhealthy" icon="carbon:warning" accent="error" value-color="#ef4444" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statNamespaces')" :value="stats.namespaces" icon="carbon:box" accent="info" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statUnprotected')" :value="stats.unprotectedEdges" icon="carbon:unlocked" accent="warning" value-color="#f59e0b" />
    <TfoStatCard :label="t('monitoring.kubernetes.topology.statViewMode')" :value="viewModeLabel()" icon="carbon:view" accent="default" format="none" />
  </div>
</template>
