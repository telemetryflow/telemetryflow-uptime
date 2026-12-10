<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// TraceOperationDetailDrawer — right-side TfoDetailPanel showing the full RED
// metrics breakdown for a single operation row from the Trace Monitor table.
//
// Design reference: InfraVMDetailsPanel (same TfoDetailPanel shell + TfoStatCard
// stats + TfoSectionCard chart groups + TfoKeyValueTable + TfoRawJsonSection).
// Every visual element is a self-contained TFO component — no raw divs, no
// external SCSS dependency, renders identically in any context.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoIcon, TfoStatCard, TfoKeyValueColor, TfoButton, type ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import { generateChartSeries } from "@/utils/telemetry";
import config from "@/config";
import type { OperationMetrics } from "@/types";

const props = defineProps<{
  show: boolean;
  operation: OperationMetrics | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();
const appStore = useAppStore();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

// ── Defer chart mount until the drawer is open + sized ────────────────────────
// ECharts (autoresize) initializes at 0×0 if it mounts while the drawer is still
// animating in — the header renders but the canvas stays collapsed ("terpotong").
// Gating the chart section on `chartsReady` (set a tick after the panel opens)
// makes ECharts initialize against the real, full-size container.
const chartsReady = ref(false);
let chartsTimer: ReturnType<typeof setTimeout> | null = null;
watch(() => props.show, (v) => {
  if (chartsTimer) { clearTimeout(chartsTimer); chartsTimer = null; }
  if (v) {
    chartsReady.value = false;
    chartsTimer = setTimeout(() => { chartsReady.value = true; }, 280);
  } else {
    chartsReady.value = false;
  }
}, { immediate: true });
onUnmounted(() => { if (chartsTimer) clearTimeout(chartsTimer); });

// ── Mini charts (mock when config.useMock; empty otherwise) ──────────────────
const mockOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

// Chart data: rich mock series when config.useMock; otherwise a FLAT baseline at
// the operation's real aggregate value across the time range. This guarantees a
// visible line (never an empty/collapsed chart) even without time-series data —
// the drawer's stat cards + details already carry the real numbers.
function seriesData(seed: string, value: number, jitter: number): [number, number][] {
  if (config.useMock) {
    return generateChartSeries(seed, value, jitter, mockOpts.value).data as [number, number][];
  }
  const { start, end } = appStore.globalTimeRange;
  const n = 12;
  const step = (end - start) / (n - 1);
  const v = Number.isFinite(value) ? value : 0;
  return Array.from({ length: n }, (_, i) => [Math.round(start + step * i), v]);
}

const latencyChartOption = computed<EChartsOption>(() => {
  if (!props.operation) {
    return { xAxis: { type: "time" }, yAxis: { type: "value" }, series: [] };
  }
  const op = props.operation;
  const label = `${op.operation}`;
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "ms" },
    tooltip: { trigger: "axis" },
    series: [
      { name: `${label} P50`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("p50", op.latencyP50, op.latencyP50 * 0.12),
        itemStyle: { color: "#22c55e" } },
      { name: `${label} P75`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("p75", op.latencyP75, op.latencyP75 * 0.12),
        itemStyle: { color: "#84cc16" } },
      { name: `${label} P90`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("p90", op.latencyP90, op.latencyP90 * 0.12),
        itemStyle: { color: "#eab308" } },
      { name: `${label} P95`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("p95", op.latencyP95, op.latencyP95 * 0.12),
        itemStyle: { color: "#f59e0b" } },
      { name: `${label} P99`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("p99", op.latencyP99, op.latencyP99 * 0.12),
        itemStyle: { color: "#ef4444" } },
      { name: `${label} AVG`, type: "line" as const, smooth: true, showSymbol: false,
        data: seriesData("avg", op.latencyAvg, op.latencyAvg * 0.12),
        itemStyle: { color: "#06b6d4" } },
    ],
  };
});

const errorChartOption = computed<EChartsOption>(() => {
  if (!props.operation) {
    return { xAxis: { type: "time" }, yAxis: { type: "value" }, series: [] };
  }
  const op = props.operation;
  const errData = seriesData("err", op.errorRate, 0.5);
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "%", min: 0, max: 100 },
    tooltip: { trigger: "axis" },
    series: [{
      name: `${op.operation} Error Rate`,
      type: "line" as const,
      data: errData,
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.1 },
      itemStyle: { color: "#ef4444" },
    }],
  };
});

const rateChartOption = computed<EChartsOption>(() => {
  if (!props.operation) {
    return { xAxis: { type: "time" }, yAxis: { type: "value" }, series: [] };
  }
  const op = props.operation;
  const rateData = seriesData("rate", op.requestRate, op.requestRate * 0.1);
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", name: "req/s" },
    tooltip: { trigger: "axis" },
    series: [{
      name: `${op.operation} Request Rate`,
      type: "line" as const,
      data: rateData,
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.1 },
      itemStyle: { color: "#3b82f6" },
    }],
  };
});

// ── Details table ────────────────────────────────────────────────────────────
const detailRows = computed<ColorKeyValueRow[]>(() => {
  const op = props.operation;
  if (!op) return [];
  return [
    { key: t("telemetry.traces.fields.service"), value: op.service, icon: "carbon:application", iconColor: "#6366f1" },
    { key: t("telemetry.traces.fields.operation"), value: op.operation, icon: "carbon:function", iconColor: "#0ea5e9", mono: true },
    { key: t("telemetry.traces.fields.kind"), value: op.spanKind, icon: "carbon:flow", iconColor: "#14b8a6" },
    { key: t("telemetry.traces.monitor.colReqPerSec"), value: `${op.requestRate.toFixed(2)} req/s`, icon: "carbon:chart-line", iconColor: "#3b82f6", mono: true },
    { key: t("telemetry.traces.monitor.colErrorRate"), value: `${op.errorRate.toFixed(2)}%`, icon: "carbon:warning-alt", iconColor: "#ef4444", valueColor: op.errorRate > 0 ? "#ef4444" : undefined, mono: true },
    { key: t("telemetry.traces.monitor.colImpact"), value: `${op.impactScore.toFixed(0)} / 100`, icon: "carbon:meter", iconColor: "#f59e0b", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="operation ? operation.operation : ''"
    icon="carbon:analytics"
  >
    <!-- Second header line: the service (source) as a code-styled chip -->
    <template
      v-if="operation?.service"
      #title-extra
    >
      <span :title="operation.service">{{ operation.service }}</span>
    </template>
    <!-- Stats row: latency percentiles -->
    <template v-if="operation" #stats>
      <TfoStatCard size="small" icon="carbon:chart-line" accent="success" value-color="#22c55e"
        :label="t('telemetry.traces.monitor.colP50')" :value="operation.latencyP50.toFixed(1)" />
      <TfoStatCard size="small" icon="carbon:chart-line" accent="warning" value-color="#f59e0b"
        :label="t('telemetry.traces.monitor.colP95')" :value="operation.latencyP95.toFixed(1)" />
      <TfoStatCard size="small" icon="carbon:chart-line" accent="error" value-color="#ef4444"
        :label="t('telemetry.traces.monitor.colP99')" :value="operation.latencyP99.toFixed(1)" />
      <TfoStatCard size="small" icon="carbon:chart-average" accent="info" value-color="#06b6d4"
        :label="t('telemetry.traces.monitor.colAvg')" :value="operation.latencyAvg.toFixed(1)" />
    </template>

    <template v-if="operation">
      <!-- Latency trend chart -->
      <TfoSectionCard
        v-if="chartsReady"
        :title="t('telemetry.traces.monitor.latency')"
        icon="carbon:chart-line"
      >
        <TfoChartPanel
          :title="t('telemetry.traces.monitor.latency')"
          icon="carbon:chart-line"
          :option="latencyChartOption"
          unit="ms"
          widget-id="TRC10020"
          signal="traces"
          :description="t('telemetry.traces.monitor.latencyDesc')"
          :height="CHART_HEIGHT_MINI"
          :subtitle="t('telemetry.traces.monitor.latencySubtitle')"
          show-query-bar
          :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- Request rate + Error rate side-by-side -->
      <TfoSectionCard
        v-if="chartsReady"
        :title="t('telemetry.traces.monitor.redMetrics')"
        icon="carbon:dashboard"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            :title="t('telemetry.traces.monitor.requestRate')"
            icon="carbon:chart-line"
            :option="rateChartOption"
            unit="req/s"
            widget-id="TRC10022"
            signal="traces"
            :description="t('telemetry.traces.monitor.requestRateDesc')"
            :height="CHART_HEIGHT_MINI"
            :subtitle="t('telemetry.traces.monitor.requestRateSubtitle')"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            :title="t('telemetry.traces.monitor.errorRate')"
            icon="carbon:warning-alt"
            :option="errorChartOption"
            unit="%"
            widget-id="TRC10021"
            signal="traces"
            :description="t('telemetry.traces.monitor.errorRateDesc')"
            :height="CHART_HEIGHT_MINI"
            :subtitle="t('telemetry.traces.monitor.errorRateSubtitle')"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Details Table -->
      <TfoKeyValueColor
        :title="t('telemetry.traces.monitor.operationDetails')"
        icon="carbon:information"
        :rows="detailRows"
      />

      <!-- Raw JSON — self-contained TFO component, no external CSS needed -->
      <TfoRawJsonSection
        :data="{ ...operation }"
        :label="t('monitoring.infra.detail.rawJsonTitle')"
        :title="t('monitoring.infra.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template v-if="operation" #foot>
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('update:show', false)"
      >
        <template #icon-left><TfoIcon icon="carbon:close" :size="16" /></template>
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
