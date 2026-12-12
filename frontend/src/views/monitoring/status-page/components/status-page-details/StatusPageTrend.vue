<script setup lang="ts">
// Status Page Trend — SAME design as the Uptime detail "Response Time Trends":
// a TfoVolumeBars stacked chart (per-bucket segments) in a bordered box with a
// rich hover tooltip, plus a row of small TFO stat cards below. Segments:
// Up / Issues / Down + incident Issue / Resolved.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoVolumeBars from "@/platform/components/charts/TfoVolumeBars.vue";
import { TfoStatCard, TfoSectionLabel } from "@/platform";

interface BarEntry {
  // statusLabel is a plain string on the shared BarEntry (useUptimeBars).
  statusLabel: string;
  timestamp: string;
  checkCount: number;
  color: string;
  success: boolean;
}

interface MonitorUptime {
  bars: BarEntry[];
  [key: string]: unknown;
}

interface IncidentEntry {
  triggeredAt: string;
  resolvedAt?: string;
  [key: string]: unknown;
}

const props = defineProps<{
  monitorUptimeData: MonitorUptime[];
  incidentTimeline: IncidentEntry[];
}>();

const { t } = useI18n();

// Shared bucketized counts — feeds both the chart segments and the stat cards.
const trendData = computed(() => {
  const monitors = (props.monitorUptimeData ?? []).filter(
    (m) => Array.isArray(m.bars) && m.bars.length > 0,
  );
  if (!monitors.length) return null;

  const refM = monitors.reduce((a, b) => (b.bars.length > a.bars.length ? b : a));
  const n = refM.bars.length;
  if (!n) return null;

  const times: number[] = [];
  for (let i = 0; i < n; i++) {
    const ts = Date.parse(refM.bars[i]?.timestamp ?? "");
    if (Number.isNaN(ts)) return null;
    times.push(ts);
  }

  const up = new Array<number>(n).fill(0);
  const issues = new Array<number>(n).fill(0);
  const down = new Array<number>(n).fill(0);
  const incidentIssue = new Array<number>(n).fill(0);
  const incidentResolved = new Array<number>(n).fill(0);

  for (const m of monitors) {
    for (let i = 0; i < n; i++) {
      const label = m.bars[i]?.statusLabel;
      if (label === "Up") up[i] += 1;
      else if (label === "Issues") issues[i] += 1;
      else if (label === "Down") down[i] += 1;
    }
  }

  const nearestBucket = (ms: number): number => {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < n; i++) {
      const d = Math.abs(times[i] - ms);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  };

  for (const inc of props.incidentTimeline ?? []) {
    const trg = Date.parse(inc.triggeredAt ?? "");
    if (!Number.isNaN(trg)) incidentIssue[nearestBucket(trg)] += 1;
    if (inc.resolvedAt) {
      const res = Date.parse(inc.resolvedAt);
      if (!Number.isNaN(res)) incidentResolved[nearestBucket(res)] += 1;
    }
  }

  return { times, up, issues, down, incidentIssue, incidentResolved };
});

// Per-bucket stacked segments (bottom → top), the shape TfoVolumeBars expects
// in the Uptime trend.
interface Segment {
  value: number;
  color: string;
  label: string;
}
const trendSegments = computed<Segment[][]>(() => {
  const d = trendData.value;
  if (!d) return [];
  return d.times.map((_, i) => [
    { value: d.up[i], color: "#22c55e", label: t("monitoring.statusPage.trend.up") },
    { value: d.issues[i], color: "#f59e0b", label: t("monitoring.statusPage.trend.issues") },
    { value: d.down[i], color: "#ef4444", label: t("monitoring.statusPage.trend.down") },
    { value: d.incidentIssue[i], color: "#f97316", label: t("monitoring.statusPage.trend.incidentIssue") },
    { value: d.incidentResolved[i], color: "#0ea5e9", label: t("monitoring.statusPage.trend.incidentResolved") },
  ]);
});
const trendTimestamps = computed(() => trendData.value?.times ?? []);
const trendWindow = computed(() => {
  const ts = trendData.value?.times ?? [];
  return { start: ts[0] ?? 0, end: ts[ts.length - 1] ?? 0 };
});

const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
const trendStats = computed(() => {
  const d = trendData.value;
  if (!d) return { up: 0, issues: 0, down: 0, incidents: 0 };
  return {
    up: sum(d.up),
    issues: sum(d.issues),
    down: sum(d.down),
    incidents: sum(d.incidentIssue) + sum(d.incidentResolved),
  };
});
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:chart-histogram" :label="t('monitoring.statusPage.trend.title')" />
    <div class="trend-chart-box">
      <TfoVolumeBars
        :segments="trendSegments"
        :timestamps="trendTimestamps"
        unit-label=""
        :width="560"
        :height="130"
        :axis-start-ms="trendWindow.start"
        :axis-end-ms="trendWindow.end"
        rich-tooltip
      />
    </div>
    <div class="grid grid--stats trend-stats">
      <TfoStatCard size="small" icon="carbon:checkmark-filled" accent="success" value-color="#22c55e" :label="t('monitoring.statusPage.trend.up')" :value="trendStats.up" />
      <TfoStatCard size="small" icon="carbon:warning" accent="warning" value-color="#f59e0b" :label="t('monitoring.statusPage.trend.issues')" :value="trendStats.issues" />
      <TfoStatCard size="small" icon="carbon:warning-hex" accent="error" value-color="#ef4444" :label="t('monitoring.statusPage.trend.down')" :value="trendStats.down" />
      <TfoStatCard size="small" icon="carbon:warning-alt" accent="info" value-color="#f97316" :label="t('monitoring.statusPage.trend.incidents')" :value="trendStats.incidents" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
