<script setup lang="ts">
import { ref, computed, onMounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NTag, NInput } from "naive-ui";
import type { EChartsOption } from "echarts";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import { TfoCard, TfoSectionCard } from "@/platform";
import { useAppStore, useLogsStore } from "@/store";
import { levelColors, formatCompactNumber } from "@/utils";
import { usePagination } from "@/composables/usePagination";
import type { ServiceBreakdown, LogPattern } from "@/types";

const { t } = useI18n();
const appStore = useAppStore();
const logsStore = useLogsStore();

const volumeChartsCollapsed = ref(false);
const volumeChartType = ref<"line" | "bar" | "area" | "stacked-bar">("bar");
const serviceChartType = ref<"line" | "bar" | "area" | "stacked-bar">("bar");

// Service Breakdown search and pagination
const serviceSearchQuery = ref("");
const { paginationConfig: servicePaginationConfig } = usePagination(10);

// Filtered service breakdowns
const filteredServiceBreakdowns = computed(() => {
  if (!serviceSearchQuery.value) return logsStore.serviceBreakdowns;
  const query = serviceSearchQuery.value.toLowerCase();
  return logsStore.serviceBreakdowns.filter(
    (s) =>
      s.service.toLowerCase().includes(query) ||
      s.topError.toLowerCase().includes(query),
  );
});

// Fetch real analytics data on mount (API falls back to mock when useMock=true)
onMounted(async () => {
  if (logsStore.logPatterns.length === 0) {
    const { start, end } = appStore.globalTimeRange;
    await logsStore.fetchAnalytics(start, end);
  }
});

// React to global time range changes
watch(
  () => appStore.globalTimeRange,
  async ({ start, end }) => {
    await logsStore.fetchAnalytics(start, end);
  },
  { deep: true },
);

// Log Volume by Level — time-series format ([timestamp, value] pairs),
// shared by the line/area AND bar branches so tooltips render the standard
// `yyyy-mm-dd hh:mm:ss` header.
const logVolumeLegendSeries = computed(() => {
  if (logsStore.volumeData.length === 0) return [];
  const timestamps = logsStore.volumeData.map((v) => v.timestamp);
  return [
    {
      name: t("telemetry.logs.levels.trace"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.trace || 0] as [number, number],
      ),
      color: levelColors.trace.color,
    },
    {
      name: t("telemetry.logs.levels.debug"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.debug || 0] as [number, number],
      ),
      color: levelColors.debug.color,
    },
    {
      name: t("telemetry.logs.levels.info"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.info || 0] as [number, number],
      ),
      color: levelColors.info.color,
    },
    {
      name: t("telemetry.logs.levels.warn"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.warn || 0] as [number, number],
      ),
      color: levelColors.warn.color,
    },
    {
      name: t("telemetry.logs.levels.error"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.error || 0] as [number, number],
      ),
      color: levelColors.error.color,
    },
    {
      name: t("telemetry.logs.levels.fatal"),
      data: timestamps.map(
        (t, i) =>
          [t, logsStore.volumeData[i].byLevel?.fatal || 0] as [number, number],
      ),
      color: levelColors.fatal.color,
    },
  ];
});

// Log Volume by Service (mock)
const serviceVolumeCategories = computed(() => {
  return logsStore.serviceBreakdowns.map((s) => s.service);
});

const serviceVolumeSeries = computed(() => {
  return [
    {
      name: t("telemetry.logs.analytics.seriesLogs"),
      data: logsStore.serviceBreakdowns.map((s) => s.totalLogs),
      color: "#3b82f6",
    },
    {
      name: t("telemetry.logs.analytics.seriesErrors"),
      data: logsStore.serviceBreakdowns.map((s) => s.errorCount),
      color: "#ef4444",
    },
  ];
});

// Series data for zoom modal legend (using index as pseudo-timestamp for category charts)
const serviceVolumeLegendSeries = computed(() => {
  const baseTime = Date.now();
  return [
    {
      name: t("telemetry.logs.analytics.seriesLogs"),
      data: logsStore.serviceBreakdowns.map(
        (s, i) => [baseTime + i * 1000, s.totalLogs] as [number, number],
      ),
      color: "#3b82f6",
    },
    {
      name: t("telemetry.logs.analytics.seriesErrors"),
      data: logsStore.serviceBreakdowns.map(
        (s, i) => [baseTime + i * 1000, s.errorCount] as [number, number],
      ),
      color: "#ef4444",
    },
  ];
});

// Service breakdown table columns
const serviceColumns = [
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.logs.analytics.colService"), caption: t("telemetry.logs.analytics.colServiceCap") }),
    key: "service",
    sorter: (a: ServiceBreakdown, b: ServiceBreakdown) =>
      a.service.localeCompare(b.service),
    render: (row: ServiceBreakdown) =>
      h("span", { style: { fontWeight: 600 } }, row.service),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.logs.analytics.colTotalLogs"), caption: t("telemetry.logs.analytics.colTotalLogsCap") }),
    key: "totalLogs",
    width: 150,
    sorter: (a: ServiceBreakdown, b: ServiceBreakdown) =>
      a.totalLogs - b.totalLogs,
    render: (row: ServiceBreakdown) => formatCompactNumber(row.totalLogs),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.logs.analytics.colErrorRate"), caption: t("telemetry.logs.analytics.colErrorRateCap") }),
    key: "errorPercentage",
    width: 150,
    sorter: (a: ServiceBreakdown, b: ServiceBreakdown) =>
      a.errorPercentage - b.errorPercentage,
    render: (row: ServiceBreakdown) => {
      const pct = row.errorPercentage;
      const color = pct > 2 ? "#ef4444" : pct > 1 ? "#f59e0b" : "#22c55e";
      const bg    = pct > 2 ? "rgba(239,68,68,0.12)" : pct > 1 ? "rgba(245,158,11,0.12)" : "rgba(34,197,94,0.12)";
      const label = `${pct.toFixed(2)}%`;
      return h("div", { class: "error-rate-cell" }, [
        h(NTag, {
          size: "small",
          bordered: false,
          style: { color, backgroundColor: bg, fontWeight: "700", fontFamily: "monospace" },
        }, () => label),
      ]);
    },
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.logs.analytics.colTopError"), caption: t("telemetry.logs.analytics.colTopErrorCap") }),
    key: "topError",
    ellipsis: { tooltip: true },
    sorter: (a: ServiceBreakdown, b: ServiceBreakdown) =>
      a.topError.localeCompare(b.topError),
    render: (row: ServiceBreakdown) =>
      h(NTag, { size: "small", type: "error" }, () => row.topError),
  },
];

// Note: ErrorAggregation type is used in the template for error items

// Log patterns with mini bar charts
function getPatternBarData(pattern: LogPattern) {
  // Generate mock trend data for the pattern
  const hours = 12;
  return Array.from({ length: hours }, (_, i) => ({
    hour: i,
    count: Math.floor((pattern.count / hours) * (0.5 + Math.random())),
  }));
}

function getLevelColor(level: string): string {
  return levelColors[level as keyof typeof levelColors]?.color || "#6b7280";
}

// containLabel: true agar y-axis label tidak terpotong.
// left/right hanya override; bottom & top dibiarkan ke default TfoChart
// (bottom: 86 sudah memperhitungkan dataZoom slider + legend).
const CHART_GRID = {
  containLabel: true,
  left: '20px',
  right: '30px',
  top: '30px',
} as const;

const logVolumeByLevelOption = computed<EChartsOption>(() => {
  if (volumeChartType.value === 'line' || volumeChartType.value === 'area') {
    return {
      xAxis: { type: 'time' },
      yAxis: { type: 'value' },
      series: logVolumeLegendSeries.value.map((s) => ({
        type: 'line' as const,
        name: s.name,
        data: s.data,
        itemStyle: s.color ? { color: s.color } : undefined,
        areaStyle: volumeChartType.value === 'area' ? {} : undefined,
        stack: 'volume',
        smooth: true,
      })),
    };
  }
  // Bar uses a `type:'time'` axis with [timestamp, value] pairs (same source as
  // the line/area branch) so the shared TfoChart tooltip renders the standard
  // `yyyy-mm-dd hh:mm:ss` header instead of a time-only category label.
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: logVolumeLegendSeries.value.map((s) => ({
      type: 'bar' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      stack: 'volume',
    })),
  };
});

const serviceVolumeOption = computed<EChartsOption>(() => {
  if (serviceChartType.value === 'line' || serviceChartType.value === 'area') {
    return {
      xAxis: { type: 'category', data: serviceVolumeCategories.value },
      yAxis: { type: 'value' },
      series: serviceVolumeLegendSeries.value.map((s) => ({
        type: 'line' as const,
        name: s.name,
        data: s.data.map(([, v]) => v),
        itemStyle: s.color ? { color: s.color } : undefined,
        areaStyle: serviceChartType.value === 'area' ? {} : undefined,
        smooth: true,
      })),
    };
  }
  return {
    xAxis: { type: 'category', data: serviceVolumeCategories.value },
    yAxis: { type: 'value' },
    series: serviceVolumeSeries.value.map((s) => ({
      type: 'bar' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
    })),
  };
});
</script>

<template>
  <div class="analytics-tab">
    <!-- Charts Row -->
    <TfoSectionCard
      :title="t('telemetry.logs.analytics.sectionVolume')"
      icon="chart-bar"
      v-model:collapsed="volumeChartsCollapsed"
    >
      <div class="charts-row">
        <!-- graphId: LOG10002 -->
        <TfoChartPanel
          v-model:chart-type="volumeChartType"
          :title="t('telemetry.logs.analytics.volumeByLevel')"
          icon="chart-bar"
          :option="logVolumeByLevelOption"
          unit="logs"
          widget-id="LOG10002"
          signal="logs"
          :loading="logsStore.loading"
          :subtitle="t('telemetry.logs.analytics.volumeByLevelSubtitle')"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- graphId: LOG10003 -->
        <TfoChartPanel
          v-model:chart-type="serviceChartType"
          :title="t('telemetry.logs.analytics.volumeByService')"
          icon="chart-bar"
          :option="serviceVolumeOption"
          unit="logs"
          widget-id="LOG10003"
          signal="logs"
          :loading="logsStore.loading"
          :subtitle="t('telemetry.logs.analytics.volumeByServiceSubtitle')"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Patterns and Errors Row -->
    <div class="analysis-row">
      <!-- Log Patterns with Mini Graphs -->
      <TfoCard
        :title="t('telemetry.logs.analytics.logPatterns')"
        icon="carbon:catalog"
        class="patterns-card"
      >
        <template #actions>
          <n-tag
            size="small"
            type="info"
          >
            {{ t('telemetry.logs.analytics.patternsCount', { n: logsStore.logPatterns.length }) }}
          </n-tag>
        </template>
        <div class="patterns-list">
          <div
            v-for="pattern in logsStore.logPatterns"
            :key="pattern.id"
            class="pattern-item"
          >
            <div class="pattern-header">
              <div class="pattern-info">
                <n-tag
                  :style="{
                    backgroundColor: getLevelColor(pattern.level) + '20',
                    color: getLevelColor(pattern.level),
                  }"
                  size="small"
                  :bordered="false"
                >
                  {{ pattern.level.toUpperCase() }}
                </n-tag>
                <span class="pattern-text">{{ pattern.pattern }}</span>
              </div>
              <div class="pattern-stats">
                <span class="pattern-count">{{
                  formatCompactNumber(pattern.count)
                }}</span>
                <span class="pattern-percentage">{{ pattern.percentage.toFixed(1) }}%</span>
              </div>
            </div>
            <!-- Mini Bar Graph -->
            <div class="pattern-mini-chart">
              <div class="mini-bars">
                <div
                  v-for="(bar, i) in getPatternBarData(pattern)"
                  :key="i"
                  class="mini-bar"
                  :style="{
                    height: `${Math.max(4, (bar.count / pattern.count) * 100)}%`,
                    backgroundColor: getLevelColor(pattern.level),
                  }"
                  :title="t('telemetry.logs.analytics.barLogs', { n: bar.count })"
                />
              </div>
            </div>
            <div class="pattern-example">
              <TfoIcon
                icon="document"
                class="example-icon"
              />
              <span>{{ pattern.examples[0] }}</span>
            </div>
          </div>
        </div>
      </TfoCard>

      <!-- Top Errors -->
      <TfoCard
        :title="t('telemetry.logs.analytics.topErrors')"
        icon="error"
        class="errors-card"
      >
        <template #actions>
          <n-tag
            size="small"
            type="error"
          >
            {{ t('telemetry.logs.analytics.errorsCount', { n: logsStore.topErrors.length }) }}
          </n-tag>
        </template>
        <div class="errors-list">
          <div
            v-for="(error, index) in logsStore.topErrors"
            :key="index"
            class="error-item"
          >
            <div class="error-rank">
              {{ index + 1 }}
            </div>
            <div class="error-content">
              <div class="error-message">
                {{ error.message }}
              </div>
              <div class="error-meta">
                <span class="error-count">
                  <TfoIcon icon="error" />
                  {{ t('telemetry.logs.analytics.occurrences', { n: error.count }) }}
                </span>
                <span class="error-services">
                  <TfoIcon icon="application" />
                  {{ error.services.join(", ") }}
                </span>
              </div>
            </div>
            <div class="error-bar">
              <div
                class="error-bar-fill"
                :style="{
                  width: `${(error.count / logsStore.topErrors[0].count) * 100}%`,
                }"
              />
            </div>
          </div>
        </div>
      </TfoCard>
    </div>

    <!-- Service Breakdown Table -->
    <TfoDataTable
      :title="t('telemetry.logs.analytics.serviceBreakdown')"
      icon="application"
      :columns="serviceColumns"
      :data="filteredServiceBreakdowns"
      :row-key="(row: ServiceBreakdown) => row.service"
      :scroll-x="1000"
      striped
      exportable
      export-filename="service-breakdown"
      show-count
      :count-label="t('telemetry.logs.analytics.servicesCountLabel')"
      :pagination="{
        ...servicePaginationConfig,
        itemCount: filteredServiceBreakdowns.length,
      }"
    >
      <template #header-extra-left>
        <n-input
          v-model:value="serviceSearchQuery"
          :placeholder="t('telemetry.logs.analytics.searchPlaceholder')"
          size="small"
          clearable
          class="search-input"
        >
          <template #prefix>
            <TfoIcon icon="search" />
          </template>
        </n-input>
      </template>
    </TfoDataTable>
  </div>
</template>
