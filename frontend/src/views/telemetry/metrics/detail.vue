<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoIcon, TfoPageHeader, TfoSectionCard, TfoSelect, TfoButton } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import { useMetricsStore } from "@/store/metrics";

const { t } = useI18n();

const tsCollapsed = ref(false);
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const metricsStore = useMetricsStore();

const metricName = computed(() => route.params.name as string);

const detailChartType = ref<ChartDisplayType>("area");

const chartData = computed(() => {
  return metricsStore.querySeries.map((series) => ({
    name:
      Object.entries(series.labels)
        .map(([k, v]) => `${k}="${v}"`)
        .join(", ") || series.metric,
    data: series.values.map((v) => [v.timestamp, v.value] as [number, number]),
  }));
});

const metadata = computed(() => {
  return metricsStore.metadata.find((m) => m.name === metricName.value);
});

onMounted(async () => {
  const { start, end } = appStore.globalTimeRange;
  await Promise.all([
    metricsStore.fetchRangeData(metricName.value, start, end),
    metricsStore.fetchMetadata(metricName.value),
    metricsStore.fetchLabels(metricName.value),
  ]);
});

// Refresh when global time range changes
watch(() => appStore.globalTimeRange, async ({ start, end }) => {
  await metricsStore.fetchRangeData(metricName.value, start, end);
}, { deep: true });

// ── Auto-refresh timer (global refresh interval) ──
let refreshTimer: ReturnType<typeof setInterval> | null = null;

function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      const { start, end } = appStore.globalTimeRange;
      metricsStore.fetchRangeData(metricName.value, start, end);
    }, appStore.refreshInterval);
  }
}

onMounted(() => startTimer());
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
watch(() => appStore.refreshInterval, () => startTimer());

function goBack() {
  router.push("/metrics");
}

const detailTsOption = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' },
  yAxis: { type: 'value', name: metadata.value?.unit ?? '' },
  series: chartData.value.map((s) => ({
    type: detailChartType.value === 'bar' ? ('bar' as const) : ('line' as const),
    name: s.name,
    data: s.data,
    areaStyle: detailChartType.value === 'area' ? {} : undefined,
    smooth: detailChartType.value !== 'bar',
  })),
}));
</script>

<template>
  <div class="metric-detail-page">
    <TfoPageHeader
      :title="t('telemetry.metrics.detail.pageTitle')"
      :subtitle="t('telemetry.metrics.detail.pageSubtitle')"
      icon="carbon:chart-line"
    />

    <!-- Header -->
    <div class="page-header">
      <TfoButton
        variant="ghost"
        @click="goBack"
      >
        <template #icon-left>
          <TfoIcon icon="arrow-left" />
        </template>
        {{ t('common.back') }}
      </TfoButton>
      <div class="metric-info">
        <h1 class="metric-name">
          {{ metricName }}
        </h1>
        <div
          v-if="metadata"
          class="metric-meta"
        >
          <n-tag
            size="small"
            type="info"
          >
            {{ metadata.type }}
          </n-tag>
          <span
            v-if="metadata.unit"
            class="metric-unit"
          >{{ t('telemetry.metrics.unit') }}: {{ metadata.unit }}</span>
        </div>
      </div>
    </div>

    <!-- Description -->
    <TfoCard
      v-if="metadata?.help"
      size="small"
    >
      <p class="metric-description">
        {{ metadata.help }}
      </p>
    </TfoCard>

    <!-- Chart -->
    <TfoSectionCard
      :title="t('telemetry.metrics.sectionTimeSeries')"
      icon="chart-line"
      v-model:collapsed="tsCollapsed"
    >
      <TfoChartPanel
        v-model:chart-type="detailChartType"
        :title="t('telemetry.metrics.timeSeries')"
        icon="chart-line"
        :option="detailTsOption"
        :unit="metadata?.unit ?? ''"
        :loading="metricsStore.loading"
        widget-id="MET10007"
        signal="metrics"
        :description="t('telemetry.metrics.detailDescription')"
        :subtitle="t('telemetry.metrics.timeSeriesSubtitle')"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Labels -->
    <TfoCard
      v-if="Object.keys(metricsStore.labels).length > 0"
      :title="t('telemetry.metrics.labels')"
      size="small"
    >
      <div class="labels-grid">
        <div
          v-for="(values, label) in metricsStore.labels"
          :key="label"
          class="label-item"
        >
          <span class="label-name">{{ label }}</span>
          <TfoSelect
            :options="values.map((v) => ({ label: v, value: v }))"
            :placeholder="t('telemetry.metrics.allValues')"
            size="small"
            clearable
            style="min-width: 150px"
          />
        </div>
      </div>
    </TfoCard>
  </div>
</template>
