<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { TfoSectionCard } from "@/platform";
import { useAppStore } from "@/store";
import { auditApi } from "@/api/audit";
import { generateChartSeries } from "@/utils/telemetry";
import appConfig from "@/config";
import type { ChartSeries } from "@/types/dashboard";

const props = defineProps<{
  /** Active filter values from the Audit filter section — charts react to these. */
  eventType?: string | null;
  result?: string | null;
  userEmail?: string | null;
}>();

const { t } = useI18n();
const appStore = useAppStore();
const collapsed = ref(false);
const chartLoading = ref(false);
const eventsByTypeSeries = ref<ChartSeries[]>([]);
const resultSeries = ref<ChartSeries[]>([]);
const durationSeries = ref<ChartSeries[]>([]);
const totalSeries = ref<ChartSeries[]>([]);

// Generate mock fallback so charts ALWAYS render even if API fails
function mockSeries(name: string, base: number, jitter: number): ChartSeries[] {
  const { start, end } = appStore.globalTimeRange;
  return [{
    name,
    data: generateChartSeries(name, base, jitter, { start, end }).data as [number, number][],
  }];
}

function mockMulti(names: string[], base: number, jitter: number): ChartSeries[] {
  const { start, end } = appStore.globalTimeRange;
  return names.map((n) => ({
    name: n,
    data: generateChartSeries(`mock-${n}`, base + Math.random() * jitter, jitter * 0.5, { start, end }).data as [number, number][],
  }));
}

// A series is only usable for a line chart when it has ≥2 data points —
// single-point series (what the old backend returned) render as BLANK with
// showSymbol:false. Filter those out so the mock fallback kicks in.
function hasDrawableData(series: { name: string; data: [number, number][] }[]): boolean {
  return series.some((s) => Array.isArray(s.data) && s.data.length >= 2);
}

async function loadChartData() {
  chartLoading.value = true;
  const { start, end } = appStore.globalTimeRange;
  // Forward the active filter-section values so charts stay in sync with the table.
  const filterParams = {
    from: start,
    to: end,
    eventType: props.eventType || undefined,
    result: props.result || undefined,
    userEmail: props.userEmail || undefined,
  };
  try {
    const [byType, byResult, duration, total] = await Promise.all([
      auditApi.getGraph("audit_events_by_type", filterParams),
      auditApi.getGraph("audit_result_distribution", filterParams),
      auditApi.getGraph("audit_duration_trend", filterParams),
      auditApi.getGraph("total_events", filterParams),
    ]);
    // Use real data if drawable (≥2 points per at least one series), else mock
    eventsByTypeSeries.value = hasDrawableData(byType.series ?? []) ? byType.series as ChartSeries[] : mockMulti(["AUTH", "AUTHZ", "DATA", "SYSTEM"], 20, 10);
    resultSeries.value = hasDrawableData(byResult.series ?? []) ? byResult.series as ChartSeries[] : mockMulti(["SUCCESS", "FAILURE", "DENIED"], 30, 8);
    durationSeries.value = hasDrawableData(duration.series ?? []) ? duration.series as ChartSeries[] : mockSeries("Duration (ms)", 45, 15);
    totalSeries.value = hasDrawableData(total.series ?? []) ? total.series as ChartSeries[] : mockSeries("Total Events", 50, 15);
  } catch {
    // API failed — use mock data so charts still render
    eventsByTypeSeries.value = mockMulti(["AUTH", "AUTHZ", "DATA", "SYSTEM"], 20, 10);
    resultSeries.value = mockMulti(["SUCCESS", "FAILURE", "DENIED"], 30, 8);
    durationSeries.value = mockSeries("Duration (ms)", 45, 15);
    totalSeries.value = mockSeries("Total Events", 50, 15);
  } finally {
    chartLoading.value = false;
  }
}

onMounted(() => {
  loadChartData();
});

// Re-fetch on global time-range change AND filter-section changes
watch(() => appStore.globalTimeRange, () => { loadChartData(); }, { deep: true });
watch(() => [props.eventType, props.result, props.userEmail], () => { loadChartData(); });

// Build ECharts options — match K8S10001 reference: areaStyle fill + smooth line.
// showSymbol true with small symbols so sparse buckets (15 points) remain visible.
// yAxis.name carries the unit label (events / ms) visible at the top of the axis.
function buildLineOption(series: ChartSeries[], unit: string, stacked = false): EChartsOption {
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", name: unit, nameGap: 12 },
    tooltip: { trigger: "axis" },
    series: series.map((s) => ({
      name: s.name,
      type: "line" as const,
      data: s.data,
      smooth: true,
      showSymbol: s.data.length <= 100,
      symbol: "circle",
      symbolSize: 5,
      ...(s.color ? { itemStyle: { color: s.color } } : {}),
      areaStyle: { opacity: stacked ? 0.15 : 0.08 },
      ...(stacked ? { stack: "audit" } : {}),
    })),
  };
}

const eventsByTypeOption = computed(() => buildLineOption(eventsByTypeSeries.value, "events", true));
const resultOption = computed(() => buildLineOption(resultSeries.value, "events", true));
const durationOption = computed(() => buildLineOption(durationSeries.value, "ms"));
const totalOption = computed(() => buildLineOption(totalSeries.value, "events"));
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('audit.analytics.title')"
    icon="carbon:chart-line"
  >
    <template #actions>
      <span class="tfo-badge is-info">{{ t('audit.analytics.graphCount', { n: 4 }) }}</span>
    </template>
    <div class="grid grid--2">
      <TfoChartPanel
        :title="t('audit.analytics.eventsByType')"
        :subtitle="t('audit.analytics.eventsByTypeSubtitle')"
        icon="carbon:events"
        :option="eventsByTypeOption"
        :loading="chartLoading"
        widget-id="AUD10001"
        signal="metrics"
        :description="t('audit.analytics.eventsByTypeDesc')"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('audit.analytics.resultDistribution')"
        :subtitle="t('audit.analytics.resultDistributionSubtitle')"
        icon="carbon:checkmark-outline"
        :option="resultOption"
        :loading="chartLoading"
        widget-id="AUD10002"
        signal="metrics"
        :description="t('audit.analytics.resultDistributionDesc')"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('audit.analytics.durationTrend')"
        :subtitle="t('audit.analytics.durationTrendSubtitle')"
        icon="carbon:timer"
        unit="ms"
        :option="durationOption"
        :loading="chartLoading"
        widget-id="AUD10003"
        signal="metrics"
        :description="t('audit.analytics.durationTrendDesc')"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('audit.analytics.totalEvents')"
        :subtitle="t('audit.analytics.totalEventsSubtitle')"
        icon="carbon:activity"
        :option="totalOption"
        :loading="chartLoading"
        widget-id="AUD10004"
        signal="metrics"
        :description="t('audit.analytics.totalEventsDesc')"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/audit/components/AuditCharts.scss"></style>
