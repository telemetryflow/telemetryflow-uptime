<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import {
  NInput,
  NSelect,
  NSpace,
  NTag,
  NButton,
  NCard,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import type { EChartsOption } from "echarts";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoPageHeader, TfoSectionCard, TfoChartPanel } from "@/platform";
import { useDbMysqlStore } from "@/store/db-monitoring-mysql";
import { useAppStore } from "@/store/app";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import type { QueryDigest } from "@/types/db-monitoring-mysql";
import type { ChartSeries } from "@/utils/telemetry";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();
const route = useRoute();
const store = useDbMysqlStore();
const appStore = useAppStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const instanceId = computed(() => route.params.id as string);

const collapsedGraphs = ref(false);

function buildSeriesOption(series: ChartSeries[] | undefined): EChartsOption {
  return {
    tooltip: { trigger: "axis" },
    xAxis: { type: "time" as const },
    yAxis: { type: "value" as const },
    series: (series ?? []).map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
    })),
  };
}

/**
 * Flat zero-value timeseries spanning the global time range, used as an
 * explicit "no data" placeholder so the chart renders a zero line instead of
 * a blank panel (mirrors QANView.buildZeroTrendSeries).
 */
function buildZeroTrendSeries(label: string): ChartSeries[] {
  const { start, end } = appStore.globalTimeRange;
  const step = 60_000;
  const numBuckets = Math.max(1, Math.floor((end - start) / step));
  const data: [number, number][] = [];
  for (let i = 0; i < numBuckets; i++) data.push([start + i * step, 0]);
  return [{ name: label, data, color: "#ef4444" }];
}

// Avg latency (ms) aggregated by schema — single-point series per schema.
const latencyBySchemaSeries = computed<ChartSeries[]>(() => {
  const rows = store.queryDigests ?? [];
  if (!rows.length) return [];
  const agg = new Map<string, { totalMs: number; count: number }>();
  for (const r of rows) {
    const schema = r.schemaName || "unknown";
    const e = agg.get(schema) ?? { totalMs: 0, count: 0 };
    e.totalMs += (r.avgTimeUs ?? 0) / 1000;
    e.count++;
    agg.set(schema, e);
  }
  let i = 0;
  return Array.from(agg.entries())
    .map(([schema, { totalMs, count }]) => ({
      name: schema,
      data: [[Date.now(), Math.round((totalMs / count) * 100) / 100]] as [number, number][],
      color: SERIES_COLORS[i++ % SERIES_COLORS.length],
    }))
    .sort((a, b) => (b.data[0][1] as number) - (a.data[0][1] as number))
    .slice(0, 10);
});

// Slow-query trend — store exposes no time-bucketed series, so fall back to a
// zero/flat trend annotated with the slow-query count (avg time > 100ms).
const slowQueryTrendSeries = computed<ChartSeries[]>(() => {
  const slow = (store.queryDigests ?? []).filter(
    (r) => (r.avgTimeUs ?? 0) / 1000 > 100,
  );
  return buildZeroTrendSeries(
    t("monitoring.database.qan.slowLoadCount", { n: slow.length }),
  );
});

const latencyOption = computed<EChartsOption>(() => buildSeriesOption(latencyBySchemaSeries.value));
const slowQueryOption = computed<EChartsOption>(() => buildSeriesOption(slowQueryTrendSeries.value));
const sortField = ref("avg_time_us");
const sortOrder = ref("desc");
const schemaFilter = ref("");
const page = ref(1);

const columns = computed<DataTableColumns<QueryDigest>>(() => [
  {
    title: t("monitoring.database.mysql.queries.query"),
    key: "digestText",
    minWidth: 220,
    ellipsis: { tooltip: true },
  },
  { title: t("monitoring.database.mysql.queries.schema"), key: "schemaName", width: 120 },
  { title: t("monitoring.database.mysql.queries.calls"), key: "calls", width: 110, sorter: true },
  {
    title: t("monitoring.database.mysql.queries.avgTime"),
    key: "avgTimeUs",
    width: 110,
    sorter: true,
    render: (row) => `${(row.avgTimeUs / 1000).toFixed(2)}ms`,
  },
  {
    title: t("monitoring.database.mysql.queries.maxTime"),
    key: "maxTimeUs",
    width: 110,
    sorter: true,
    render: (row) => `${(row.maxTimeUs / 1000).toFixed(2)}ms`,
  },
  { title: t("monitoring.database.mysql.queries.rowsExamined"), key: "rowsExamined", width: 120, sorter: true },
  {
    title: t("monitoring.database.mysql.queries.noIndex"),
    key: "noIndexUsed",
    width: 110,
    render: (row) =>
      row.noIndexUsed
        ? h(NTag, { type: "warning", size: "small" }, () => t("monitoring.database.shared.yes"))
        : "",
  },
]);

onMounted(() => {
  store.loadQueryDigests(instanceId.value, {
    sort: sortField.value,
    order: sortOrder.value,
  });
});

onTimeRangeChange(() => {
  if (!instanceId.value) return;
  store.loadQueryDigests(instanceId.value, {
    sort: sortField.value,
    order: sortOrder.value,
  });
});
</script>

<template>
  <div class="query-analytics table-content">
    <TfoPageHeader
      :title="t('monitoring.database.mysql.queryAnalyticsPage.title')"
      :subtitle="t('monitoring.database.mysql.queryAnalyticsPage.subtitle')"
      icon="carbon:query"
    />

    <h2>{{ t('monitoring.database.mysql.queries.title') }}</h2>

    <!-- Performance Trends -->
    <TfoSectionCard
      :title="t('monitoring.database.qan.performanceTrends')"
      icon="carbon:analytics"
      v-model:collapsed="collapsedGraphs"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="QAN10112"
          signal="metrics"
          :title="t('monitoring.database.qan.chartAvgLatencyBySchema')"
          :subtitle="t('monitoring.database.qan.chartAvgLatencyBySchemaSubtitle')"
          unit="ms"
          icon="carbon:analytics"
          :option="latencyOption"
          :description="t('monitoring.database.qan.chartAvgLatencyDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="store.loadingDigests"
        />
        <TfoChartPanel
          widget-id="QAN10111"
          signal="metrics"
          :title="t('monitoring.database.qan.chartSlowQueryTrends')"
          :subtitle="t('monitoring.database.qan.chartSlowQueryTrendsSubtitle')"
          icon="carbon:warning-alt"
          :option="slowQueryOption"
          :description="t('monitoring.database.qan.chartSlowQueryDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="store.loadingDigests"
        />
      </div>
    </TfoSectionCard>

    <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'mysql-query-analytics'"
      :scroll-x="900"
      :columns="columns"
      :data="store.queryDigests"
      :loading="store.loadingDigests"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/query-analytics.scss"></style>
