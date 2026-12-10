<script setup lang="ts">
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { resourceIcons } from '@/utils';
import type { ReportMetric } from '@/types/report';

// Format metric value: integers → comma-separated (1,051), decimals → max 2dp (42.30)
function formatMetricValue(metric: ReportMetric): string {
  const v = metric.value;
  if (typeof v === 'string') return v;
  if (Number.isInteger(v)) return v.toLocaleString();
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

interface Props {
  metrics: ReportMetric[];
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Metrics',
});

// Get icon for metric based on label
function getMetricIcon(label: string): string {
  const labelLower = label.toLowerCase();

  if (labelLower.includes('cpu')) return resourceIcons.cpu.icon;
  if (labelLower.includes('memory')) return resourceIcons.memory.icon;
  if (labelLower.includes('disk')) return resourceIcons.disk.icon;
  if (labelLower.includes('network')) return resourceIcons.network.icon;
  if (labelLower.includes('alert')) return 'carbon:warning-alt';
  if (labelLower.includes('failed') || labelLower.includes('failure')) return 'carbon:close-outline';
  if (labelLower.includes('error')) return 'carbon:error';
  if (labelLower.includes('success') || labelLower.includes('resolved')) return 'carbon:checkmark';
  if (labelLower.includes('uptime') || labelLower.includes('availability')) return 'carbon:checkmark-filled';
  if (labelLower.includes('monitor') || labelLower.includes('active') || labelLower.includes('host')) return 'carbon:activity';
  if (labelLower.includes('rate')) return 'carbon:chart-line';
  if (labelLower.includes('time') || labelLower.includes('duration') || labelLower.includes('latency') || labelLower.includes('response') || labelLower.includes('peak')) return 'carbon:timer';
  if (labelLower.includes('user') || labelLower.includes('login')) return 'carbon:user';
  if (labelLower.includes('count') || labelLower.includes('total')) return 'carbon:data-check';

  return 'carbon:chart-line';
}

// Get color based on metric label (severity names take priority) then status
function getMetricColor(metric: ReportMetric): 'primary' | 'success' | 'warning' | 'error' | 'info' {
  const label = metric.label.toLowerCase();
  if (label === 'critical' || label === 'critical alerts') return 'error';
  if (label === 'warning' || label === 'warning alerts') return 'warning';
  if (label === 'info' || label === 'info alerts') return 'primary';
  if (metric.status === 'good') return 'success';
  if (metric.status === 'warning') return 'warning';
  if (metric.status === 'critical') return 'error';
  return 'primary';
}

// Get value color based on label (severity names take priority) then status
function getValueColor(metric: ReportMetric): string {
  const label = metric.label.toLowerCase();
  if (label === 'critical' || label === 'critical alerts') return '#ef4444';
  if (label === 'warning' || label === 'warning alerts') return '#f59e0b';
  if (label === 'info' || label === 'info alerts') return '#3b82f6';
  if (metric.status === 'good') return '#22c55e';
  if (metric.status === 'warning') return '#f59e0b';
  if (metric.status === 'critical') return '#ef4444';
  return '#3b82f6';
}

// Value + unit rendered as a single passthrough string (TfoStatCard has no unit slot).
function getStatValue(metric: ReportMetric): string {
  const base = formatMetricValue(metric);
  return metric.unit ? `${base} ${metric.unit}` : base;
}

// Trend → TfoStatCard delta. Neutral / missing trend renders no delta.
function getMetricDelta(metric: ReportMetric):
  | { value: string; direction: 'up' | 'down' | 'flat' }
  | undefined {
  if (!metric.trend || Math.abs(metric.trend) < 0.1) return undefined;
  return {
    value: `${Math.abs(metric.trend).toFixed(1)}%`,
    direction: metric.trend > 0 ? 'up' : 'down',
  };
}
</script>

<template>
  <div
    v-if="metrics && metrics.length > 0"
    class="grid grid--stats report-metrics-grid"
  >
    <TfoStatCard
      v-for="(metric, mIndex) in metrics"
      :key="mIndex"
      size="small"
      format="none"
      :label="metric.label"
      :value="getStatValue(metric)"
      :value-color="getValueColor(metric)"
      :icon="getMetricIcon(metric.label)"
      :accent="getMetricColor(metric)"
      :delta="getMetricDelta(metric)"
    />
  </div>
</template>
