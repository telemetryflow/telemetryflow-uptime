<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// AnomalyEventDrawer — right-side detail panel on the shared TfoDetailPanel shell.
// Conforms to the TFO Right-Panel MINIMUM standard (7 parts): header+footer+TfoButton,
// stat-small strip, status banner, KV table (TfoKeyValueColor), trend + mini graphs
// (TfoChartPanel @240), and View Raw JSON. Parent contract (:event/:visible/
// :analyze-loading + @close/@analyze) is unchanged. Trend series are derived
// deterministically from the real anomaly record (mock-first, stable snapshots).
import { computed, watch, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import {
  TfoButton, TfoIcon, TfoStatCard, TfoSectionLabel, TfoSectionCard,
  TfoChartPanel, TfoKeyValueColor, TfoRawJsonSection, type ColorKeyValueRow,
} from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { formatDateTime } from "@/utils/format";
import { useLayoutStore } from "@/platform/stores/layout";
import type { AnomalyEvent } from "@/types/ai-intelligence";

const props = defineProps<{
  event: AnomalyEvent;
  visible: boolean;
  analyzeLoading: boolean;
}>();

const emit = defineEmits<{
  (e: "close"): void;
  (e: "analyze", id: string): void;
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(() => props.visible, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.visible) emit("close"); });
onUnmounted(() => { if (props.visible) layoutStore.toggleDetailPanel(false); });

type Accent = "error" | "warning";
function severityAccent(severity: string): Accent {
  return severity === "critical" ? "error" : "warning";
}
function scoreColor(score: number) {
  if (score >= 0.8) return "#ef4444";
  if (score >= 0.6) return "#f59e0b";
  return "#06b6d4";
}

const deviationPct = computed(() => {
  const e = props.event;
  if (!e || e.expectedValue === 0) return 0;
  return ((e.observedValue - e.expectedValue) / Math.abs(e.expectedValue)) * 100;
});

// ── Part 3: KV info rows (TfoKeyValueColor) ──────────────────────────────────
const infoRows = computed<ColorKeyValueRow[]>(() => {
  const e = props.event;
  if (!e) return [];
  const resource =
    e.resourceAttributes?.["service.name"] ||
    e.resourceAttributes?.["host.name"] ||
    Object.values(e.resourceAttributes ?? {})[0] ||
    "—";
  return [
    { key: t("aiIntelligence.anomaly.drawer.metric"), value: e.metricName, icon: "carbon:chart-custom", iconColor: "#3b82f6", mono: true },
    { key: t("aiIntelligence.anomaly.drawer.signalType"), value: e.signalType, icon: "carbon:category", iconColor: "#8b5cf6" },
    { key: t("aiIntelligence.anomaly.drawer.detectionMethod"), value: e.detectionMethod, icon: "carbon:function", iconColor: "#06b6d4" },
    { key: t("aiIntelligence.anomaly.drawer.kvDetector"), value: e.detectionRuleId, icon: "carbon:rule", iconColor: "#f59e0b", mono: true },
    { key: t("aiIntelligence.anomaly.drawer.kvResource"), value: String(resource), icon: "carbon:bare-metal-server", iconColor: "#22c55e" },
    { key: t("aiIntelligence.anomaly.drawer.kvBaseline"), value: e.expectedValue.toFixed(4), icon: "carbon:chart-average", iconColor: "#94a3b8", mono: true },
    { key: t("aiIntelligence.anomaly.drawer.kvDeviation"), value: `${deviationPct.value >= 0 ? "+" : ""}${deviationPct.value.toFixed(1)}%`, icon: "carbon:percentage", iconColor: scoreColor(e.anomalyScore), valueColor: scoreColor(e.anomalyScore) },
    { key: t("aiIntelligence.anomaly.drawer.correlatedSignals"), value: e.correlatedSignals.length, icon: "carbon:connect", iconColor: "#6366f1" },
    { key: t("aiIntelligence.anomaly.drawer.detectedAt"), value: formatDateTime(e.timestamp), icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
  ];
});

// ── Parts 4 + 5: deterministic trend + mini graphs ───────────────────────────
const N = 24;
const labels = computed(() => Array.from({ length: N }, (_, i) => `-${N - 1 - i}m`));
function genSeries(baseline: number, end: number, seed: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < N; i++) {
    const wobble = Math.sin((i + seed) * 0.6) * Math.abs(baseline || 1) * 0.05;
    let v = baseline + wobble;
    if (i >= N - 4) {
      const k = (i - (N - 4)) / 3;
      v = baseline + (end - baseline) * k * k;
    }
    out.push(Math.round(v * 10000) / 10000);
  }
  return out;
}
function lineOpt(series: { name: string; data: number[]; color: string; dashed?: boolean }[]): EChartsOption {
  return {
    tooltip: { trigger: "axis", confine: true },
    xAxis: { type: "category", data: labels.value, boundaryGap: false, axisLabel: { show: false } },
    yAxis: { type: "value", scale: true, axisLabel: { fontSize: 9 } },
    series: series.map((s) => ({
      name: s.name, type: "line", smooth: true, showSymbol: false, data: s.data,
      itemStyle: { color: s.color },
      lineStyle: s.dashed ? { type: "dashed", color: s.color } : { color: s.color },
      areaStyle: s.dashed ? undefined : { opacity: 0.1, color: s.color },
    })),
  };
}
const valueOption = computed<EChartsOption>(() => lineOpt([
  { name: t("aiIntelligence.anomaly.drawer.observed"), data: genSeries(props.event.expectedValue, props.event.observedValue, 1), color: "#ef4444" },
  { name: t("aiIntelligence.anomaly.drawer.expected"), data: Array(N).fill(Math.round(props.event.expectedValue * 10000) / 10000), color: "#94a3b8", dashed: true },
]));
const scoreOption = computed<EChartsOption>(() => lineOpt([
  { name: t("aiIntelligence.anomaly.drawer.anomalyScore"), data: genSeries(0.15, props.event.anomalyScore, 2), color: scoreColor(props.event.anomalyScore) },
]));
const zScoreOption = computed<EChartsOption>(() => lineOpt([
  { name: t("aiIntelligence.anomaly.drawer.zScore"), data: genSeries(0.3, props.event.zScore, 3), color: "#8b5cf6" },
]));
const deviationOption = computed<EChartsOption>(() => lineOpt([
  { name: t("aiIntelligence.anomaly.drawer.kvDeviation"), data: genSeries(2, deviationPct.value, 4), color: "#f59e0b" },
]));
</script>

<template>
  <TfoDetailPanel
    v-if="visible"
    :title="t('aiIntelligence.anomaly.drawer.panelTitle')"
    :subtitle="event.metricName"
    icon="carbon:anomaly-detection"
  >
    <!-- Part 1: Card Stat Panel (small) — 2×3 -->
    <template #stats>
      <TfoStatCard size="small" icon="carbon:warning-alt" :accent="severityAccent(event.severity)"
        :label="t('aiIntelligence.anomaly.drawer.severity')" :value="event.severity.toUpperCase()" />
      <TfoStatCard size="small" icon="carbon:meter" :accent="event.anomalyScore >= 0.8 ? 'error' : 'warning'"
        :value-color="scoreColor(event.anomalyScore)" :label="t('aiIntelligence.anomaly.drawer.anomalyScore')" :value="event.anomalyScore.toFixed(3)" />
      <TfoStatCard size="small" icon="carbon:chart-line-data" accent="info" value-color="#06b6d4"
        :label="t('aiIntelligence.anomaly.drawer.sigmaLevel')" :value="`${event.sigmaLevel.toFixed(2)}σ`" />
      <TfoStatCard size="small" icon="carbon:function" accent="primary"
        :label="t('aiIntelligence.anomaly.drawer.zScore')" :value="event.zScore.toFixed(2)" />
      <TfoStatCard size="small" icon="carbon:raw-data" accent="error" value-color="#ef4444"
        :label="t('aiIntelligence.anomaly.drawer.observed')" :value="event.observedValue.toFixed(3)" />
      <TfoStatCard size="small" icon="carbon:chart-average" accent="info" value-color="#94a3b8"
        :label="t('aiIntelligence.anomaly.drawer.expected')" :value="event.expectedValue.toFixed(3)" />
    </template>

    <div class="drawer-body">
      <!-- Part 2: Status banner -->
      <div class="status-banner" :class="severityAccent(event.severity)">
        <TfoIcon icon="carbon:warning-alt-filled" :size="18" />
        <span>{{ t('aiIntelligence.anomaly.drawer.bannerText', {
          severity: event.severity.toUpperCase(),
          score: event.anomalyScore.toFixed(3),
          sigma: event.sigmaLevel.toFixed(2),
        }) }}</span>
      </div>

      <!-- Part 3: KV table (TfoKeyValueColor self-headers — no extra section label) -->
      <div class="detail-section">
        <TfoKeyValueColor :title="t('aiIntelligence.anomaly.drawer.metric')" icon="carbon:information" :rows="infoRows" />
      </div>

      <!-- Parts 4 + 5: trend + mini graphs (one section card, 2×2 @240) -->
      <TfoSectionCard :title="t('aiIntelligence.anomaly.drawer.trendsSection')" icon="carbon:chart-line">
        <div class="grid grid--2">
          <TfoChartPanel widget-id="ANM10040" signal="metrics" icon="carbon:chart-line-data" unit=""
            :title="t('aiIntelligence.anomaly.drawer.chartValueTitle')" :subtitle="t('aiIntelligence.anomaly.drawer.chartValueSub')"
            :description="t('aiIntelligence.anomaly.drawer.chartValueDesc')" :height="CHART_HEIGHT_MINI" :option="valueOption"
            :loading="analyzeLoading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="ANM10041" signal="metrics" icon="carbon:meter" unit=""
            :title="t('aiIntelligence.anomaly.drawer.chartScoreTitle')" :subtitle="t('aiIntelligence.anomaly.drawer.chartScoreSub')"
            :description="t('aiIntelligence.anomaly.drawer.chartScoreDesc')" :height="CHART_HEIGHT_MINI" :option="scoreOption"
            :loading="analyzeLoading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="ANM10042" signal="metrics" icon="carbon:function" unit="σ"
            :title="t('aiIntelligence.anomaly.drawer.chartZTitle')" :subtitle="t('aiIntelligence.anomaly.drawer.chartZSub')"
            :description="t('aiIntelligence.anomaly.drawer.chartZDesc')" :height="CHART_HEIGHT_MINI" :option="zScoreOption"
            :loading="analyzeLoading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="ANM10043" signal="metrics" icon="carbon:percentage" unit="%"
            :title="t('aiIntelligence.anomaly.drawer.chartDevTitle')" :subtitle="t('aiIntelligence.anomaly.drawer.chartDevSub')"
            :description="t('aiIntelligence.anomaly.drawer.chartDevDesc')" :height="CHART_HEIGHT_MINI" :option="deviationOption"
            :loading="analyzeLoading" show-query-bar :query-collapsed="true" />
        </div>
      </TfoSectionCard>

      <!-- LLM Analysis (kept) -->
      <div v-if="event.llmAnalysis" class="detail-section">
        <TfoSectionLabel icon="carbon:watson" :label="t('aiIntelligence.anomaly.drawer.aiAnalysis')" />
        <div class="analysis-summary">{{ event.llmAnalysis.summary }}</div>
        <div class="analysis-block">
          <div class="block-title">{{ t('aiIntelligence.anomaly.drawer.rootCauses') }}</div>
          <ul class="block-list">
            <li v-for="(cause, i) in event.llmAnalysis.rootCauses" :key="i">{{ cause }}</li>
          </ul>
        </div>
        <div class="analysis-block">
          <div class="block-title">{{ t('aiIntelligence.anomaly.drawer.impact') }}</div>
          <p class="block-text">{{ event.llmAnalysis.impact }}</p>
        </div>
        <div class="analysis-block">
          <div class="block-title">{{ t('aiIntelligence.anomaly.drawer.recommendations') }}</div>
          <ul class="block-list">
            <li v-for="(rec, i) in event.llmAnalysis.recommendations" :key="i">{{ rec }}</li>
          </ul>
        </div>
        <div class="confidence-row">
          {{ t('aiIntelligence.anomaly.drawer.confidence') }}
          <strong>{{ (event.llmAnalysis.confidence * 100).toFixed(0) }}%</strong>
        </div>
      </div>

      <!-- Analyze -->
      <div class="detail-section analyze-section">
        <TfoButton variant="primary" block :disabled="analyzeLoading" @click="emit('analyze', event.id)">
          <template #icon-left><TfoIcon icon="carbon:watson" /></template>
          {{ event.llmAnalysis ? t('aiIntelligence.anomaly.drawer.reanalyze') : t('aiIntelligence.anomaly.drawer.analyze') }}
        </TfoButton>
        <p class="analyze-hint">{{ t('aiIntelligence.anomaly.drawer.analyzeHint') }}</p>
      </div>

      <!-- Part 6: View Raw JSON -->
      <TfoRawJsonSection
        :data="event as unknown as Record<string, unknown>"
        :label="t('aiIntelligence.anomaly.drawer.rawJson')"
        :title="t('aiIntelligence.anomaly.drawer.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </div>

    <!-- Part 0: Footer -->
    <template #foot>
      <TfoButton variant="ghost" @click="emit('close')">
        <template #icon-left><TfoIcon icon="carbon:close" :size="16" /></template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/components/AnomalyEventDrawer.scss"></style>
