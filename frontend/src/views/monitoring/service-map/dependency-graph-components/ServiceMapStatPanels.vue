<script setup lang="ts">
// ServiceMapStatPanels — mandatory 8-card stat row (first block after header).
// The 6 core KPIs (Total, Healthy, Degraded, Unhealthy, Dependencies, Avg Error
// Rate) rounded up to 8 per the TFO stat-row rule (+ Avg Latency, Critical Paths).
// Values derived from real topology data via the composable's `stats`.
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

interface ServiceMapStats {
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  unhealthyServices: number;
  totalDependencies: number;
  avgErrorRate: number;
  avgLatency: number;
  criticalPaths: number;
}

defineProps<{ stats: ServiceMapStats }>();
const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statTotalServices')"
      :value="stats.totalServices"
      icon="carbon:application"
      accent="primary"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statHealthy')"
      :value="stats.healthyServices"
      icon="carbon:checkmark-outline"
      accent="success"
      value-color="#22c55e"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statDegraded')"
      :value="stats.degradedServices"
      icon="carbon:warning-alt"
      accent="warning"
      value-color="#f59e0b"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statUnhealthy')"
      :value="stats.unhealthyServices"
      icon="carbon:warning"
      accent="error"
      value-color="#ef4444"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statDependencies')"
      :value="stats.totalDependencies"
      icon="carbon:connect"
      accent="info"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statAvgErrorRate')"
      :value="`${stats.avgErrorRate}%`"
      icon="carbon:error-outline"
      accent="warning"
      value-color="#f59e0b"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statAvgLatency')"
      :value="`${stats.avgLatency} ms`"
      icon="carbon:time"
      accent="info"
    />
    <TfoStatCard
      :label="t('monitoring.serviceMap.dg.statCriticalPaths')"
      :value="stats.criticalPaths"
      icon="carbon:flow-connection"
      accent="error"
      value-color="#ef4444"
    />
  </div>
</template>
