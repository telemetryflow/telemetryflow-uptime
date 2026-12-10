<script setup lang="ts">
import { h, ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoPageHeader, TfoChartPanel, TfoStatCard, TfoSectionCard, TfoFilterSection, TfoBadge, TfoSelect, TfoTextInput, timeCell } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import type { EChartsOption } from 'echarts'
import {
  NButton, NSpace, NTag, NEllipsis, NEmpty, NSpin,
  useMessage,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useQANStore } from "@/store/db-query-analytics";
import { useAppStore } from "@/store/app";
import type { QANQuery } from "@/types/db-query-analytics";
import type { ChartSeries } from "@/utils/telemetry";
import { SERIES_COLORS } from "@/utils/chartColors";
import { qanEngineMeta } from "@/components/qan/engineMeta";
import { TfoVolumeBars } from "@/platform";
import QANLoadBar from "@/components/qan/QANLoadBar.vue";
import QANDetailDrawer from "./QANDetailDrawer.vue";
function buildSeriesOption(series: ChartSeries[] | undefined, loading: boolean): EChartsOption {
  // NOTE: do NOT set `grid`, `legend`, `tooltip`, or `dataZoom` here. TfoChart
  // supplies the TFO standard — grid.bottom reserving room, a bottom-anchored
  // zoom slider, and a bottom legend below the x-axis — and those defaults are
  // merged BEFORE this option, so any grid/legend we set would override them and
  // make the slider + legend overlap the canvas. Only xAxis/yAxis/series here.
  return {
    xAxis: { type: 'time' as const },
    yAxis: { type: 'value' as const },
    series: (series ?? []).map(s => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
    })),
  }
}

// "Avg Latency by Schema" is a categorical comparison (schema → avg latency),
// NOT a time series — render it as a bar chart with schema names on the x-axis.
// (A time axis with a single x=0 point placed every series off-screen.)
const latencyOption = computed<EChartsOption>(() => {
  const items = latencyBySchemaSeries.value;
  return {
    xAxis: {
      type: 'category' as const,
      data: items.map(s => s.name),
      axisLabel: { interval: 0, rotate: items.length > 5 ? 30 : 0 } as Record<string, unknown>,
    },
    yAxis: { type: 'value' as const, name: 'ms' },
    series: [
      {
        type: 'bar' as const,
        data: items.map(s => ({
          value: s.data[0]?.[1] ?? 0,
          itemStyle: s.color ? { color: s.color } : undefined,
        })),
        barMaxWidth: 48,
      },
    ],
  }
})
// "Avg Latency by Schema" defaults to the bar display type (it is categorical);
// the panel's line/area/bar toggle still lets the user switch.
const latencyChartType = ref<'line' | 'area' | 'bar' | 'stacked-bar'>('bar')
const slowQueryOption = computed<EChartsOption>(() => buildSeriesOption(slowQueryTrendSeries.value, store.loading))

const store = useQANStore();
const appStore = useAppStore();
const message = useMessage();
const { t } = useI18n();

const collapsedTable = ref(false);
const collapsedGraphs = ref(false);
const showDetail = ref(false);

const pendingSearch = ref("");
const pendingEngines = ref<string[]>([]);
const pendingSchemas = ref<string[]>([]);
const pendingKinds = ref<string[]>([]);
const pendingSort = ref("totalDurationMs-DESC");

const sortOptions = computed(() => [
  { label: t("monitoring.database.qan.totalLoad"), value: "totalDurationMs-DESC" },
  { label: t("monitoring.database.qan.sortPctTotalLoad"), value: "loadPercentage-DESC" },
  { label: t("monitoring.database.qan.avgLatency"), value: "avgDurationMs-DESC" },
  { label: t("monitoring.database.qan.sortCallsCount"), value: "calls-DESC" },
  { label: t("monitoring.database.qan.sortPctTotalCalls"), value: "queryRatio-DESC" },
  { label: t("monitoring.database.qan.rowsExamined"), value: "rowsExamined-DESC" },
  { label: t("monitoring.database.qan.maxLatency"), value: "maxDurationMs-DESC" },
]);

function formatDuration(ms: number): string {
  if (!ms && ms !== 0) return "-";
  if (ms < 1) return `${(ms * 1000).toFixed(0)}\u00b5s`;
  if (ms < 1000) return `${ms.toFixed(1)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatNumber(n: number): string {
  if (!n && n !== 0) return "-";
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toLocaleString();
}

const latencyBySchemaSeries = computed<ChartSeries[]>(() => {
  const queries = store.queries;
  if (!queries.length) return [];

  const schemaAgg = new Map<string, { totalMs: number; count: number }>();
  for (const q of queries) {
    const schema = q.schema || "unknown";
    const e = schemaAgg.get(schema) ?? { totalMs: 0, count: 0 };
    e.totalMs += q.avgDurationMs;
    e.count++;
    schemaAgg.set(schema, e);
  }

  let i = 0;
  const result = Array.from(schemaAgg.entries())
    .map(([schema, { totalMs, count }]) => ({
      name: schema,
      data: [[0, Math.round((totalMs / count) * 100) / 100] as [number, number]],
      color: SERIES_COLORS[i++ % SERIES_COLORS.length],
    }))
    .sort((a, b) => (b.data[0][1] as number) - (a.data[0][1] as number))
    .slice(0, 10);

  return result;
});

/**
 * Build a flat zero-value timeseries spanning the global time range.
 * Used as an explicit "no slow queries" placeholder so the chart renders an
 * empty zero line instead of falling through to the registry query pipeline
 * (which would surface a "No data returned" error).
 */
function buildZeroTrendSeries(label: string): ChartSeries[] {
  const { start, end } = appStore.globalTimeRange;
  const step = 60_000; // 1 minute
  const numBuckets = Math.max(1, Math.floor((end - start) / step));
  const data: [number, number][] = [];
  for (let i = 0; i < numBuckets; i++) {
    data.push([start + i * step, 0]);
  }
  return [{ name: label, data, color: "#ef4444" }];
}

const slowQueryTrendSeries = computed<ChartSeries[] | undefined>(() => {
  const queries = store.queries;
  if (!queries.length) return undefined;

  const slow = queries.filter((q) => q.avgDurationMs > 100);
  if (!slow.length) {
    return buildZeroTrendSeries(t("monitoring.database.qan.slowLoadZero"));
  }

  const maxLen = Math.max(...slow.map((q) => q.loadSparkline?.length ?? 0));
  if (maxLen === 0) {
    return buildZeroTrendSeries(t("monitoring.database.qan.slowLoadCount", { n: slow.length }));
  }

  const aggregated = new Array(maxLen).fill(0);
  for (const q of slow) {
    const spark = q.loadSparkline;
    if (!spark) continue;
    for (let i = 0; i < spark.length && i < maxLen; i++) {
      aggregated[i] += spark[i];
    }
  }

  const now = Date.now();
  const step = 60_000;
  const trendStart = now - maxLen * step;

  return [
    {
      name: t("monitoring.database.qan.slowLoadCount", { n: slow.length }),
      data: aggregated.map(
        (v, i) => [trendStart + i * step, v] as [number, number],
      ),
      color: "#ef4444",
    },
  ];
});

const columns = computed<DataTableColumns<QANQuery>>(() => [
  {
    title: t("monitoring.database.qan.colQuery"),
    subtitle: t('monitoring.database.qan.sub.query'),
    key: "fingerprint",
    minWidth: 250,
    ellipsis: { tooltip: true },
    render: (row) =>
      h("div", { style: "font-family: monospace; font-size: 11px; line-height: 1.4" }, [
        // queryText = real SQL (live example); fingerprint is a 32-char hash,
        // used only when no example text exists.
        h(NEllipsis, { style: "max-width: 100%" }, { default: () => row.queryText || row.fingerprint }),
      ]),
  },
  {
    title: t("monitoring.database.shared.colSchema"),
    subtitle: t('monitoring.database.qan.sub.schema'),
    key: "schema",
    width: 150,
    render: (row) =>
      h(NTag, { size: "small", type: "info", bordered: false }, { default: () => row.schema }),
  },
  {
    title: t("monitoring.database.shared.engine"),
    subtitle: t('monitoring.database.qan.sub.engine'),
    key: "engine",
    width: 150,
    render: (row) => {
      const meta = qanEngineMeta(row.engine);
      return h(
        NTag,
        {
          size: "small",
          type: meta.variant === "default" ? undefined : meta.variant,
          bordered: false,
        },
        {
          default: () =>
            h("span", { style: "display: inline-flex; align-items: center; gap: 5px" }, [
              h(TfoIcon, { icon: meta.icon, size: 12 }),
              row.engine,
            ]),
        },
      );
    },
  },
  {
    title: t("monitoring.database.qan.colLoad"),
    subtitle: t('monitoring.database.qan.sub.load'),
    key: "totalDurationMs",
    width: 150,
    sorter: true,
    render: (row) =>
      h("div", { style: "display: flex; flex-direction: column; align-items: flex-start; gap: 4px" }, [
        h("span", { style: "font-weight: 600; font-size: 11px" }, formatDuration(row.totalDurationMs)),
        h(QANLoadBar, { percentage: row.loadPercentage ?? 0, width: 120, label: "" }),
      ]),
  },
  {
    title: t("monitoring.database.qan.colLoadGraph"),
    subtitle: t('monitoring.database.qan.sub.loadGraph'),
    key: "loadSparkline",
    width: 150,
    render: (row) => {
      const spark = row.loadSparkline ?? [];
      if (!spark.length) {
        return h("span", { style: "color: var(--n-text-color-3)" }, "—");
      }
      // Logs Volume Trend pattern: sparkline buckets span the global time
      // range (1-min steps, newest last) — interpolate per-bar epoch-ms so
      // the rich TFO tooltip shows the real timestamp per bucket.
      const start = appStore.globalTimeRange.start;
      const end = appStore.globalTimeRange.end;
      const n = spark.length;
      const span = end - start;
      const timestamps =
        n > 1
          ? spark.map((_, i) => start + (span * i) / (n - 1))
          : [start];
      return h(
        "div",
        { style: "display: flex; justify-content: center; width: 100%" },
        [
          h(TfoVolumeBars, {
            data: spark,
            color: "#0d9488",
            richTooltip: true,
            unitLabel: "ms",
            valueLabel: "Load",
            timestamps,
            width: 100,
            height: 28,
          }),
        ],
      );
    },
  },
  {
    title: t("monitoring.database.qan.colPctLoad"),
    subtitle: t('monitoring.database.qan.sub.pctLoad'),
    key: "loadPercentage",
    width: 110,
    sorter: true,
    render: (row) =>
      h(
        "span",
        {
          style:
            (row.loadPercentage ?? 0) > 50
              ? "color: var(--n-error-color); font-weight: 600; font-size: 11px"
              : (row.loadPercentage ?? 0) > 20
                ? "color: var(--n-warning-color); font-weight: 600; font-size: 11px"
                : "",
        },
        `${(row.loadPercentage ?? 0).toFixed(1)}%`,
      ),
  },
  {
    title: t("monitoring.database.qan.avgLatency"),
    subtitle: t('monitoring.database.qan.sub.avgLatency'),
    key: "avgDurationMs",
    width: 130,
    sorter: true,
    render: (row) => formatDuration(row.avgDurationMs),
  },
  {
    title: t("monitoring.database.qan.maxLatency"),
    subtitle: t('monitoring.database.qan.sub.maxLatency'),
    key: "maxDurationMs",
    width: 130,
    sorter: true,
    render: (row) =>
      h(
        "span",
        { style: row.maxDurationMs > 1000 ? "color: var(--n-error-color); font-weight: 600" : "" },
        formatDuration(row.maxDurationMs),
      ),
  },
  {
    title: t("monitoring.database.qan.colCalls"),
    subtitle: t('monitoring.database.qan.sub.calls'),
    key: "calls",
    width: 110,
    sorter: true,
    render: (row) => formatNumber(row.calls),
  },
  {
    title: t("monitoring.database.qan.colPctCalls"),
    subtitle: t('monitoring.database.qan.sub.pctCalls'),
    key: "queryRatio",
    width: 110,
    sorter: true,
    render: (row) =>
      h(
        "span",
        { style: "color: var(--n-text-color-2)" },
        `${(row.queryRatio ?? 0).toFixed(1)}%`,
      ),
  },
  {
    title: t("monitoring.database.qan.rowsExamined"),
    subtitle: t('monitoring.database.qan.sub.rowsExamined'),
    key: "rowsExamined",
    width: 130,
    sorter: true,
    render: (row) => formatNumber(row.rowsExamined),
  },
  {
    title: t("monitoring.database.qan.colNoIndex"),
    subtitle: t('monitoring.database.qan.sub.noIndex'),
    key: "noIndexUsed",
    width: 120,
    render: (row) =>
      row.noIndexUsed
        ? h(NTag, { size: "small", type: "warning" }, { default: () => t("monitoring.database.qan.yesUpper") })
        : h("span", { style: "color: var(--n-text-color-3)" }, "-"),
  },
  {
    title: t("monitoring.database.shared.lastSeen"),
    subtitle: t('monitoring.database.qan.sub.lastSeen'),
    key: "lastSeen",
    width: 150,
    render: (row) =>
      row.lastSeen ? timeCell(row.lastSeen) : "-",
  },
]);

function handleRowClick(row: QANQuery) {
  store.fetchQueryDetail(row.queryId, row.engine);
  showDetail.value = true;
}

function handleApply() {
  store.setSearch(pendingSearch.value);
  store.setEngines(pendingEngines.value as any);
  store.setSchemas(pendingSchemas.value);
  store.setQueryKinds(pendingKinds.value);
  const [field, order] = pendingSort.value.split("-") as [string, "ASC" | "DESC"];
  store.setSort(field, order);
}

function handleReset() {
  pendingSearch.value = "";
  pendingEngines.value = [];
  pendingSchemas.value = [];
  pendingKinds.value = [];
  pendingSort.value = "totalDurationMs-DESC";
  store.setSearch("");
  store.setEngines([]);
  store.setSchemas([]);
  store.setQueryKinds([]);
  store.setSort("totalDurationMs", "DESC");
}

function handleRefresh() {
  store.fetchQueries();
  store.fetchFilters();
}

watch(
  () => appStore.globalTimeRange,
  () => {
    store.fetchQueries();
    store.fetchFilters();
  },
  { deep: true },
);

onMounted(() => {
  store.fetchQueries();
  store.fetchFilters();
});
</script>

<template>
  <div class="dbm-page">
    <TfoPageHeader
      :title="t('monitoring.database.qan.title')"
      :subtitle="t('monitoring.database.qan.subtitle')"
      icon="carbon:query"
    />

    <!-- Stat Panels -->
    <div class="stats-panel-grid">
      <TfoStatCard
        :label="t('monitoring.database.qan.totalQueries')"
        :value="store.stats.totalQueries"
        icon="carbon:query-queue"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.totalCalls')"
        :value="formatNumber(store.stats.totalCalls)"
        icon="carbon:report"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.totalLoad')"
        :value="formatDuration(store.stats.totalLoadMs)"
        icon="carbon:timer"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.avgLatency')"
        :value="formatDuration(store.stats.avgLatency)"
        icon="carbon:time"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.maxLatency')"
        :value="formatDuration(store.stats.maxLatency)"
        icon="carbon:stopwatch"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.slowQueries1s')"
        :value="store.stats.slowQueries"
        icon="carbon:warning-alt"
        accent="error"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.rowsExamined')"
        :value="formatNumber(store.stats.totalRowsExamined)"
        icon="carbon:table"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.qan.noIndexUsed')"
        :value="store.stats.noIndexCount"
        icon="carbon:filter-remove"
        accent="error"
      />
    </div>

    <!-- Filter Section -->
    <TfoFilterSection
      :title="t('monitoring.database.shared.filters')"
      icon="carbon:filter"
    >
      <template #actions>
        <TfoBadge :variant="store.activeFilterCount > 0 ? 'info' : 'default'">
          <span class="badge-number">{{ store.activeFilterCount }}</span>
          {{ t('monitoring.database.qan.active') }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton type="primary" size="small" @click="handleApply">
            <template #icon><TfoIcon icon="carbon:checkmark" /></template>
            {{ t('common.apply') }}
          </NButton>
          <NButton ghost size="small" @click="handleRefresh">
            <template #icon><TfoIcon icon="carbon:renew" /></template>
            {{ t('common.refresh') }}
          </NButton>
          <!-- <NButton ghost size="small" @click="handleReset">
            <template #icon><TfoIcon icon="carbon:close" /></template>
            {{ t('monitoring.database.qan.reset') }}
          </NButton> -->
        </div>
      </template>
        <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
            <TfoTextInput
              v-model:value="pendingSearch"
              :placeholder="t('monitoring.database.qan.searchPlaceholder')"
              clearable
              class="filter-select"
              @keydown.enter="handleApply"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.database.shared.engine') }}</label>
            <TfoSelect
              v-model:value="pendingEngines"
              :options="store.engineOptions"
              :placeholder="t('monitoring.database.shared.allEngines')"
              class="filter-select"
              multiple
              clearable
              filterable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:catalog" /> {{ t('monitoring.database.shared.colSchema') }}</label>
            <TfoSelect
              v-model:value="pendingSchemas"
              :options="store.schemaOptions"
              :placeholder="t('monitoring.database.qan.allSchemas')"
              class="filter-select"
              multiple
              clearable
              filterable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:code" /> {{ t('monitoring.database.qan.queryKind') }}</label>
            <TfoSelect
              v-model:value="pendingKinds"
              :options="store.queryKindOptions"
              :placeholder="t('monitoring.database.qan.allKinds')"
              class="filter-select"
              multiple
              clearable
              filterable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:sort-ascending" /> {{ t('monitoring.database.qan.sortBy') }}</label>
            <TfoSelect
              v-model:value="pendingSort"
              :options="sortOptions"
              class="filter-select"
            />
          </div>
        </div>
    </TfoFilterSection>

    <!-- Performance Trends -->
    <TfoSectionCard
      :title="t('monitoring.database.qan.performanceTrends')"
      icon="carbon:analytics"
      v-model:collapsed="collapsedGraphs"
    >
        <div class="charts-grid-2">
          <TfoChartPanel
            widget-id="QAN10108"
            signal="metrics"
            :title="t('monitoring.database.qan.chartAvgLatencyBySchema')"
            :subtitle="t('monitoring.database.qan.chartAvgLatencyBySchemaSubtitle')"
            unit="ms"
            icon="carbon:analytics"
            :option="latencyOption"
            :description="t('monitoring.database.qan.chartAvgLatencyDesc')"
            show-query-bar
            :query-collapsed="true"
            :loading="store.loading"
            v-model:chart-type="latencyChartType"
          />
          <TfoChartPanel
            widget-id="QAN10107"
            signal="metrics"
            :title="t('monitoring.database.qan.chartSlowQueryTrends')"
            :subtitle="t('monitoring.database.qan.chartSlowQueryTrendsSubtitle')"
            icon="carbon:warning-alt"
            :option="slowQueryOption"
            :description="t('monitoring.database.qan.chartSlowQueryDesc')"
            show-query-bar
            :query-collapsed="true"
            :loading="store.loading"
          />
        </div>
    </TfoSectionCard>

    <!-- Query Table Section -->
    <TfoSectionCard
      :title="t('monitoring.database.shared.queryAnalytics')"
      icon="carbon:data-table"
      v-model:collapsed="collapsedTable"
    >
      <template #actions>
        <span class="section-badge badge-info">
          <span class="badge-number">{{ store.total }}</span> {{ t('monitoring.database.qan.queries') }}
        </span>
      </template>
      <div class="table-content">
        <div
          v-if="store.loading && store.queries.length === 0"
          class="loading-state"
        >
          <NSpin size="medium" />
          <span class="loading-text">{{ t('monitoring.database.qan.loadingQueries') }}</span>
        </div>

        <div
          v-else-if="!store.loading && store.queries.length === 0"
          class="empty-state"
        >
          <TfoIcon
            icon="carbon:query-queue"
            width="48"
            class="empty-icon"
          />
          <h3 class="empty-title">
            {{ store.error ? t('monitoring.database.qan.failedLoad') : t('monitoring.database.qan.noQueryData') }}
          </h3>
          <p class="empty-subtitle">
            {{
              store.error
                ? store.error
                : t('monitoring.database.qan.emptySubtitle')
            }}
          </p>
          <NButton
            v-if="store.error"
            @click="handleRefresh"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('monitoring.database.qan.retry') }}
          </NButton>
        </div>

        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="query-analytics-qanview"
          v-else
          :columns="columns"
          :data="store.queries"
          :loading="store.loading"
          :row-key="(row: QANQuery) => row.queryId"
          clickable
          remote
          :item-count="store.total"
          :page="store.currentPage"
          :page-size="store.pageSize"
          :scroll-x="1890"
          :max-height="600"
          @row-click="handleRowClick"
          @update:page="(p: number) => store.setPage(p)"
          @update:page-size="(ps: number) => { store.pageSize = ps; store.setPage(1); }"
        />
      </div>
    </TfoSectionCard>

    <!-- Detail Drawer -->
    <QANDetailDrawer v-model:show="showDetail" />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/query-analytics/QANView.scss"></style>
