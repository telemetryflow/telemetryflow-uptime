<script setup lang="ts">
// Monitor Detail — Uptime Statistics bars + Response Time Trends + Check History.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag, NTooltip } from "naive-ui";
import TfoVolumeBars from "@/platform/components/charts/TfoVolumeBars.vue";
import { TfoSectionLabel } from "@/platform";
import type { Monitor, UptimeStats } from "@/types/uptime";
import type { BarEntry } from "@/composables/useUptimeBars";

const { t } = useI18n();

interface UptimeWindow {
  label: string;
  value: number;
  color: string;
  bars: BarEntry[];
}

interface CheckHistoryBar {
  success: boolean;
  color: string;
  timestamp?: number;
  responseTime?: number;
  empty: boolean;
}

interface CheckHistoryBadges {
  count: number;
  duration: string;
  oldest: string;
  newest: string;
}

const props = defineProps<{
  monitor: Monitor;
  stats: UptimeStats | null;
  uptimeData: UptimeWindow[];
  responseTimeSeries: unknown[];
  checkHistoryBars: CheckHistoryBar[];
  checkHistoryBadges: CheckHistoryBadges;
  formatTimestamp: (ts: number) => string;
}>();

// Response-time trend derived from the [timestamp, ms] series (matches the
// Metrics "Volume Trend": time x-axis, ms y-axis) + min/avg/max/latest summary.
const rtPoints = computed<[number, number][]>(() => {
  const first = props.responseTimeSeries?.[0] as { data?: [number, number][] } | undefined;
  return first?.data ?? [];
});
const rtValues = computed(() => rtPoints.value.map((p) => p[1]));
const rtStats = computed(() => {
  const v = rtValues.value;
  if (!v.length) return { min: 0, avg: 0, max: 0, latest: 0 };
  return {
    min: Math.min(...v),
    max: Math.max(...v),
    avg: v.reduce((sum, n) => sum + n, 0) / v.length,
    latest: v[v.length - 1],
  };
});

// ── Stacked up/down bars ─────────────────────────────────────────────────────
// Bucket the non-empty check-history bars into N time buckets and count up/down
// per bucket, so the trend renders as stacked bars (Up green / Down red).
const rtBuckets = computed<{
  segments: { up: number; down: number }[];
  timestamps: number[];
  start: number;
  end: number;
}>(() => {
  const bars = props.checkHistoryBars.filter((b) => !b.empty && b.timestamp != null);
  if (!bars.length) return { segments: [], timestamps: [], start: 0, end: 0 };
  const times = bars.map((b) => b.timestamp as number);
  const minTs = Math.min(...times);
  const maxTs = Math.max(...times);
  const N = Math.min(24, Math.max(6, bars.length));
  const span = maxTs - minTs;
  const buckets = Array.from({ length: N }, () => ({ up: 0, down: 0 }));
  for (const bar of bars) {
    const ts = bar.timestamp as number;
    const idx =
      span > 0 ? Math.min(N - 1, Math.floor(((ts - minTs) / span) * N)) : 0;
    if (bar.success) buckets[idx].up += 1;
    else buckets[idx].down += 1;
  }
  const bucketSpan = span / N;
  const timestamps = Array.from({ length: N }, (_, i) =>
    Math.round(minTs + bucketSpan * (i + 0.5)),
  );
  return { segments: buckets, timestamps, start: minTs, end: maxTs };
});
const rtSegments = computed(() =>
  rtBuckets.value.segments.map((b) => [
    { value: b.up, color: "#22c55e", label: t("monitoring.uptime.health.up") },
    { value: b.down, color: "#ef4444", label: t("monitoring.uptime.health.down") },
  ]),
);
const rtSegTimestamps = computed(() => rtBuckets.value.timestamps);
</script>

<template>
  <!-- Uptime Statistics -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:meter" :label="t('monitoring.uptime.detail.uptime.statistics')" />
    <div
      v-if="uptimeData.length === 0"
      class="events-empty"
    >
      <TfoIcon
        icon="carbon:time"
        class="events-empty-icon"
        style="color: #3b82f6"
      />
      <span>{{ t('monitoring.uptime.detail.uptime.awaitingFirst') }}</span>
    </div>
    <div
      v-else
      class="uptime-stats-container"
    >
      <div
        v-for="item in uptimeData"
        :key="item.label"
        class="uptime-stat-row"
      >
        <div class="uptime-stat-label">
          <span>{{ item.label }}</span>
          <span
            class="uptime-stat-value"
            :style="{ color: item.color }"
          >
            {{ item.value.toFixed(2) }}%
          </span>
        </div>
        <div class="uptime-stat-bars">
          <NTooltip
            v-for="(bar, idx) in item.bars"
            :key="idx"
            trigger="hover"
            placement="top"
          >
            <template #trigger>
              <div
                class="uptime-stat-bar"
                :style="{
                  backgroundColor: bar.color,
                }"
              />
            </template>
            <div class="bar-tooltip">
              <div
                class="bar-tooltip-status"
                :style="{ color: bar.color }"
              >
                {{ bar.statusLabel }}
              </div>
              <div v-if="bar.avgResponseTime">
                {{ bar.avgResponseTime }}ms
              </div>
              <div class="bar-tooltip-time">
                {{ bar.timestamp }}
              </div>
            </div>
          </NTooltip>
        </div>
        <div class="uptime-stat-range-label">
          <span>{{ t('monitoring.uptime.detail.uptime.older') }}</span>
          <span>{{ t('monitoring.uptime.detail.uptime.recent') }}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Response Time Trends -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:chart-line" :label="t('monitoring.uptime.detail.uptime.responseTrends')" />
    <div
      v-if="responseTimeSeries.length === 0"
      class="events-empty"
    >
      <TfoIcon
        icon="carbon:chart-line"
        class="events-empty-icon"
        style="color: #3b82f6"
      />
      <span>{{ t('monitoring.uptime.detail.uptime.noResponseData') }}</span>
    </div>
    <div v-else>
      <div class="response-trend-box">
        <TfoVolumeBars
          :segments="rtSegments"
          :timestamps="rtSegTimestamps"
          :value-label="t('monitoring.uptime.detail.uptime.responseTime')"
          :width="560"
          :height="110"
          unit-label="checks"
          :axis-start-ms="rtBuckets.start"
          :axis-end-ms="rtBuckets.end"
          rich-tooltip
        />
      </div>
      <div class="grid grid--stats">
        <TfoStatCard size="small" icon="carbon:chart-minimum" accent="success" value-color="#22c55e" :label="t('monitoring.uptime.detail.uptime.rtMin')" :value="rtStats.min" format="ms" />
        <TfoStatCard size="small" icon="carbon:chart-maximum" accent="warning" value-color="#f59e0b" :label="t('monitoring.uptime.detail.uptime.rtMax')" :value="rtStats.max" format="ms" />
        <TfoStatCard size="small" icon="carbon:chart-average" accent="info" value-color="#3b82f6" :label="t('monitoring.uptime.detail.uptime.rtAvg')" :value="rtStats.avg" format="ms" />
        <TfoStatCard size="small" icon="carbon:time" accent="primary" value-color="#8b5cf6" :label="t('monitoring.uptime.detail.uptime.rtLatest')" :value="rtStats.latest" format="ms" />
      </div>
    </div>
  </div>

  <!-- Check History Bars -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:chart-histogram" :label="t('monitoring.uptime.detail.uptime.checkHistory')" />
    <div
      v-if="checkHistoryBadges.count > 0"
      class="check-history-badges"
    >
      <NTag
        size="small"
        :bordered="false"
        type="info"
        round
      >
        <template #icon>
          <TfoIcon icon="carbon:time" />
        </template>
        {{ checkHistoryBadges.duration }}
      </NTag>
      <NTag
        size="small"
        :bordered="false"
        type="success"
        round
      >
        <template #icon>
          <TfoIcon icon="carbon:checkmark" />
        </template>
        {{ t('monitoring.uptime.detail.uptime.checksCount', { n: checkHistoryBadges.count }) }}
      </NTag>
      <NTooltip
        trigger="hover"
        placement="top"
      >
        <template #trigger>
          <NTag
            size="small"
            :bordered="false"
            round
          >
            <template #icon>
              <TfoIcon icon="carbon:calendar" />
            </template>
            {{ checkHistoryBadges.oldest }} — {{ checkHistoryBadges.newest }}
          </NTag>
        </template>
        <span>{{ t('monitoring.uptime.detail.uptime.oldestToNewest') }}</span>
      </NTooltip>
    </div>
    <div class="check-history-container">
      <div class="history-bars">
        <NTooltip
          v-for="(bar, idx) in checkHistoryBars"
          :key="idx"
          trigger="hover"
          placement="top"
        >
          <template #trigger>
            <div
              class="history-bar"
              :style="{ backgroundColor: bar.color }"
            />
          </template>
          <div class="bar-tooltip">
            <div v-if="bar.empty">
              {{ t('monitoring.uptime.detail.uptime.noDataYet') }}
            </div>
            <template v-else>
              <div>{{ bar.success ? t('monitoring.uptime.detail.uptime.success') : t('monitoring.uptime.detail.uptime.failed') }}</div>
              <div v-if="bar.responseTime">
                {{ bar.responseTime }}ms
              </div>
              <div v-if="bar.timestamp">
                {{ formatTimestamp(bar.timestamp) }}
              </div>
            </template>
          </div>
        </NTooltip>
      </div>
      <div class="history-legend">
        <span>{{ t('monitoring.uptime.detail.uptime.older') }}</span>
        <span>{{ t('monitoring.uptime.detail.uptime.recent') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
