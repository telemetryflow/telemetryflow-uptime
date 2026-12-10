<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoEmptyState } from "@/platform";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { PredictionTimelinePoint } from "@/types/ai-intelligence";

const props = defineProps<{
  data: PredictionTimelinePoint[];
  loading: boolean;
}>();

const { t } = useI18n();

function formatBucket(ts: string) {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function healthColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#f59e0b";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}

function riskColor(prob: number): string {
  if (prob >= 0.7) return "#ef4444";
  if (prob >= 0.4) return "#f59e0b";
  return "#22c55e";
}

const totalPredictions = computed(() =>
  props.data.reduce((a, p) => a + p.count, 0),
);
const avgFailureProb = computed(() =>
  props.data.length
    ? props.data.reduce((s, p) => s + p.avgFailureProbability, 0) /
      props.data.length
    : 0,
);
const avgHealthScore = computed(() =>
  props.data.length
    ? props.data.reduce((s, p) => s + p.avgHealthScore, 0) / props.data.length
    : 0,
);

const option = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", confine: true },
  legend: { show: false },
  grid: { top: 16, right: 16, bottom: 28, left: 40 },
  xAxis: {
    type: "category",
    data: props.data.map((p) => formatBucket(p.bucket)),
    axisLabel: { fontSize: 10 },
  },
  yAxis: { type: "value", max: 100 },
  series: [
    {
      name: t("aiIntelligence.predictive.timeline.failureProb"),
      type: "bar",
      data: props.data.map((p) => Math.round(p.avgFailureProbability * 100)),
      itemStyle: { color: "#ef4444" },
    },
    {
      name: t("aiIntelligence.predictive.timeline.healthScore"),
      type: "line",
      smooth: true,
      showSymbol: false,
      data: props.data.map((p) => Math.round(p.avgHealthScore)),
      lineStyle: { color: "#22c55e", width: 2 },
      itemStyle: { color: "#22c55e" },
    },
  ],
}));

const queries = computed<QueryRow[]>(() => [
  {
    label: t("aiIntelligence.predictive.timeline.failureProb"),
    color: "#ef4444",
    query: "FETCH predictions AGGREGATE avg(failure_probability) BY bucket",
    enabled: true,
  },
  {
    label: t("aiIntelligence.predictive.timeline.healthScore"),
    color: "#22c55e",
    query: "FETCH predictions AGGREGATE avg(health_score) BY bucket",
    enabled: true,
  },
]);
</script>

<template>
  <div class="prediction-timeline">
    <TfoEmptyState
      v-if="!loading && data.length === 0"
      :title="t('aiIntelligence.predictive.timeline.noData')"
      icon="carbon:chart-timeline-variant"
    />
    <template v-else>
      <TfoChartPanel
        :title="t('aiIntelligence.predictive.timeline.chartTitle')"
        icon="carbon:chart-timeline-variant"
        :subtitle="t('aiIntelligence.predictive.timeline.subtitle')"
        widget-id="AIN10002"
        signal="predictions"
        :description="t('aiIntelligence.predictive.timeline.description')"
        :option="option"
        :loading="loading"
        :queries="queries"
        show-query-bar
        :query-collapsed="true"
      />

      <div class="timeline-stats">
        <div class="tstat">
          <div class="tstat-label">
            {{ t('aiIntelligence.predictive.timeline.totalPredictions') }}
          </div>
          <div class="tstat-value">
            {{ totalPredictions }}
          </div>
        </div>
        <div class="tstat">
          <div class="tstat-label">
            {{ t('aiIntelligence.predictive.timeline.avgFailureProb') }}
          </div>
          <div class="tstat-value" :style="{ color: riskColor(avgFailureProb) }">
            {{ data.length ? (avgFailureProb * 100).toFixed(1) + "%" : "—" }}
          </div>
        </div>
        <div class="tstat">
          <div class="tstat-label">
            {{ t('aiIntelligence.predictive.timeline.avgHealthScore') }}
          </div>
          <div class="tstat-value" :style="{ color: healthColor(avgHealthScore) }">
            {{ data.length ? Math.round(avgHealthScore) : "—" }}
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/components/PredictionTimeline.scss"></style>
