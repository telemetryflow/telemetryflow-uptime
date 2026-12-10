<script setup lang="ts">
// Monitor Detail — 4 KPI stat cards for the drawer `#stats` slot.
// Mirrors AgentDetailsPanel's #stats row (small TfoStatCards, accent-colored).
// The key/value summary grid now lives in the panel body (see MonitorDetailPanel).
import { useI18n } from "vue-i18n";
import type { Monitor, UptimeStats } from "@/types/uptime";

const { t } = useI18n();

defineProps<{
  monitor: Monitor;
  stats: UptimeStats | null;
  statusColor: string;
  formatInterval: (seconds: number) => string;
}>();
</script>

<template>
  <TfoStatCard
    size="small"
    icon="carbon:status-change"
    :accent="monitor.status === 'up' ? 'success' : monitor.status === 'degraded' ? 'warning' : 'error'"
    :value-color="statusColor"
    :label="t('monitoring.uptime.detail.stats.status')"
    :value="monitor.status.toUpperCase()"
  />
  <TfoStatCard
    size="small"
    icon="carbon:chart-line"
    accent="success"
    value-color="#22c55e"
    :label="t('monitoring.uptime.detail.stats.uptime24h')"
    :value="`${(stats?.uptime24h ?? monitor.uptimeStats?.uptime24h ?? (monitor.status === 'up' ? 100 : 0)).toFixed(1)}%`"
  />
  <TfoStatCard
    size="small"
    icon="carbon:time"
    accent="primary"
    value-color="#3b82f6"
    :label="t('monitoring.uptime.detail.stats.response')"
    :value="`${(stats?.avgResponseTime24h ?? monitor.uptimeStats?.avgResponseTime24h ?? monitor.lastResponseTime ?? 0).toFixed(0)}ms`"
  />
  <TfoStatCard
    size="small"
    icon="carbon:timer"
    accent="info"
    value-color="#06b6d4"
    :label="t('monitoring.uptime.detail.stats.interval')"
    :value="formatInterval(monitor.interval)"
  />
</template>
