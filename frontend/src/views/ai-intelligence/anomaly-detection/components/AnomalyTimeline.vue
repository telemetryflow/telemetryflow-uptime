<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoEmptyState, TfoStatCard } from "@/platform";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { AnomalyTimelinePoint } from "@/types/ai-intelligence";

const props = defineProps<{
  data: AnomalyTimelinePoint[];
  loading: boolean;
}>();

const { t } = useI18n();

function formatBucket(ts: string) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const totalEvents = computed(() =>
  props.data.reduce((a, p) => a + p.total, 0),
);
const totalCritical = computed(() =>
  props.data.reduce((a, p) => a + p.critical, 0),
);
const totalWarning = computed(() =>
  props.data.reduce((a, p) => a + p.warning, 0),
);
const peakHour = computed(() =>
  props.data.length
    ? formatBucket(
        props.data.reduce((best, p) => (p.total > best.total ? p : best)).bucket,
      )
    : "—",
);

// NOTE: do NOT set grid / legend / dataZoom here — TfoChart injects the standard
// TFO bottom stack (legend · slider · x-axis). Setting them re-stacks the chart
// and overlaps the zoom slider (TFO chart standard).
const option = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
  xAxis: {
    type: "category",
    data: props.data.map((p) => formatBucket(p.bucket)),
    axisLabel: { fontSize: 10 },
  },
  yAxis: { type: "value" },
  series: [
    {
      name: t("aiIntelligence.anomaly.timeline.critical"),
      type: "bar",
      stack: "events",
      data: props.data.map((p) => p.critical),
      itemStyle: { color: "#ef4444" },
    },
    {
      name: t("aiIntelligence.anomaly.timeline.warning"),
      type: "bar",
      stack: "events",
      data: props.data.map((p) => p.warning),
      itemStyle: { color: "#f59e0b" },
    },
  ],
}));

const queries = computed<QueryRow[]>(() => [
  {
    label: t("aiIntelligence.anomaly.timeline.critical"),
    color: "#ef4444",
    query: 'FETCH anomaly_events AGGREGATE count BY bucket WHERE severity="critical"',
    enabled: true,
  },
  {
    label: t("aiIntelligence.anomaly.timeline.warning"),
    color: "#f59e0b",
    query: 'FETCH anomaly_events AGGREGATE count BY bucket WHERE severity="warning"',
    enabled: true,
  },
]);
</script>

<template>
  <div class="anomaly-timeline">
    <TfoEmptyState
      v-if="!loading && data.length === 0"
      :title="t('aiIntelligence.anomaly.timeline.noData')"
      icon="carbon:chart-bar"
    />
    <template v-else>
      <TfoChartPanel
        :title="t('aiIntelligence.anomaly.timeline.chartTitle')"
        icon="carbon:chart-bar"
        :subtitle="t('aiIntelligence.anomaly.timeline.subtitle')"
        widget-id="AIN10001"
        signal="events"
        chart-type="bar"
        :description="t('aiIntelligence.anomaly.timeline.description')"
        :option="option"
        :loading="loading"
        :queries="queries"
        show-query-bar
        :query-collapsed="true"
      />

      <div class="grid grid--stats timeline-stats">
        <TfoStatCard
          size="small"
          :label="t('aiIntelligence.anomaly.timeline.totalEvents')"
          :value="totalEvents"
          icon="carbon:chart-bar"
          value-color="#3b82f6"
        />
        <TfoStatCard
          size="small"
          :label="t('aiIntelligence.anomaly.timeline.critical')"
          :value="totalCritical"
          icon="carbon:warning-alt"
          value-color="#ef4444"
        />
        <TfoStatCard
          size="small"
          :label="t('aiIntelligence.anomaly.timeline.warning')"
          :value="totalWarning"
          icon="carbon:warning"
          value-color="#f59e0b"
        />
        <TfoStatCard
          size="small"
          :label="t('aiIntelligence.anomaly.timeline.peakHour')"
          :value="peakHour"
          icon="carbon:time"
          value-color="#8b5cf6"
        />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/components/AnomalyTimeline.scss"></style>
