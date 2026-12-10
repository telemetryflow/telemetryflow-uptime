<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { h, ref, computed, toRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NTag,
  NCode,
  NTabs,
  NTabPane,
  NAlert,
} from "naive-ui";
import { TfoIcon, TfoStatCard, TfoModal, TfoBadge, TfoEmptyState, TfoQueryViewer, TfoKeyValueColor, TfoSectionCard, TfoChartPanel, TfoButton, TfoSectionLabel } from '@/platform'
import type { ColorKeyValueRow } from '@/platform'
import TfoRawJsonSection from '@/platform/components/detail/TfoRawJsonSection.vue'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import type { DataTableColumns } from "naive-ui";
import { useQANStore } from "@/store/db-query-analytics";
import { useAppStore } from "@/store/app";
import type { QANQueryExample, QANQueryTable } from "@/types/db-query-analytics";
import type { EChartsOption } from "echarts";
import { formatDateTime } from "@/utils/format";
import { copyToClipboard } from "@/utils/clipboard";

const props = defineProps<{ show: boolean }>();
const emit = defineEmits<{ "update:show": [value: boolean] }>();

const store = useQANStore();
const appStore = useAppStore();
const layoutStore = useLayoutStore();
const { t } = useI18n();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) {
      emit("update:show", false);
      store.clearSelection();
    }
  },
);

// ── Engine badge/banner metadata (shared with QANView table) ────────────────
import { qanEngineMeta } from "@/components/qan/engineMeta";
const engineMeta = computed(() => qanEngineMeta(store.selectedQuery?.engine));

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

// ── Latency distribution buckets ────────────────────────────────────────────
const bucketColors: Record<string, string> = {
  "< 1ms": "#18a058",
  "1-10ms": "#36ad6a",
  "10-100ms": "#f0a020",
  "100ms-1s": "#e88080",
  ">= 1s": "#d03050",
};

function bucketColor(range: string): string {
  return bucketColors[range] ?? "#666";
}

// ── Keyed table data (NDataTable expand requires unique row keys) ───────────
interface ExampleRow extends QANQueryExample {
  _key: string;
}
interface TableRow extends QANQueryTable {
  _key: string;
}

const examplesData = computed<ExampleRow[]>(() =>
  store.queryExamples.map((ex, i) => ({ ...ex, _key: `ex-${i}` })),
);
const tablesData = computed<TableRow[]>(() =>
  store.queryTables.map((tb, i) => ({ ...tb, _key: `tbl-${i}` })),
);

const exampleRowKey = (row: ExampleRow): string => row._key;
const tableRowKey = (row: TableRow): string => row._key;

// ── Trend chart options (Agent Details mini-chart reference: time axis,
// circle symbols, brand colors, soft area gradient; NO tooltip/grid/legend
// overrides — TfoChart supplies the TFO standard) ──────────────────────────
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };
function hhmm(v: number): string {
  const d = new Date(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function sparklineOption(
  spark: number[] | undefined,
  name: string,
  color: string,
  transform?: (v: number) => number,
): EChartsOption {
  if (!spark?.length) return { series: [] };
  // Buckets span the REQUESTED window (== appStore.globalTimeRange), matching
  // the backend bucket math AND the chart's pinned xAxis min/max. Anchoring to
  // Date.now() put points past axis max → ECharts clipped them → blank chart.
  const start = appStore.globalTimeRange.start;
  const end = appStore.globalTimeRange.end;
  const n = spark.length;
  const step = n > 1 ? (end - start) / (n - 1) : 0;
  const data = spark.map((v, i) => [
    Math.round(start + step * i),
    transform ? transform(v) : v,
  ] as [number, number]);
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle, formatter: (v: number) => hhmm(v) },
    },
    yAxis: {
      type: "value",
      splitLine: splitLineStyle,
      axisLabel: axisLabelStyle,
    },
    series: [
      {
        name,
        type: "line",
        data,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      },
    ],
  };
}

// Subtitle aggregates derived from the SAME sparkline the graphs render, so
// the toolbar caption always matches what the chart plots (window-scoped).
const sparkSumMs = computed(() =>
  (store.selectedQuery?.loadSparkline ?? []).reduce((a, b) => a + b, 0),
);
const estCallsTotal = computed(() => {
  const avgLat = store.selectedQuery?.avgDurationMs || 1;
  return Math.round(sparkSumMs.value / avgLat);
});

const loadOption = computed<EChartsOption>(() =>
  sparklineOption(
    store.selectedQuery?.loadSparkline,
    t("monitoring.database.qan.seriesLoadMs"),
    "#0d9488",
  ),
);

const callsOption = computed<EChartsOption>(() => {
  const avgLat = store.selectedQuery?.avgDurationMs || 1;
  return sparklineOption(
    store.selectedQuery?.loadSparkline,
    t("monitoring.database.qan.seriesEstCalls"),
    "#22c55e",
    (v) => Math.round(v / avgLat),
  );
});

// Response Time Trends (Uptime pattern: min/avg/max/latest stat cards +
// mini graph of per-example duration over time)
const rtStats = computed(() => {
  const rows = examplesData.value
    .map((e) => ({ ts: parseDbTs(e.timestamp), d: e.durationMs }))
    .filter((r) => Number.isFinite(r.ts) && Number.isFinite(r.d));
  if (!rows.length) return null;
  const durations = rows.map((r) => r.d);
  const min = Math.min(...durations);
  const max = Math.max(...durations);
  const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
  // examples arrive DESC — "Latest" = the NEWEST timestamp
  const latest = [...rows].sort((a, b) => a.ts - b.ts)[rows.length - 1].d;
  return { min, max, avg, latest };
});

// ClickHouse DateTime64 arrives as "YYYY-MM-DD HH:MM:SS.mmm" (space, no TZ).
// new Date() on that string parses LOCAL time in Chrome (Invalid Date in
// Safari) — points shift by the UTC offset and fall OUTSIDE the pinned axis
// window, so ECharts clips the whole series (blank QAN10203). Normalize to
// a real UTC instant instead.
function parseDbTs(ts: string): number {
  if (!ts) return NaN;
  const iso = ts.trim().includes("T") ? ts.trim() : ts.trim().replace(" ", "T");
  const withZone = /[Zz]|[+-]\d\d:?$|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`;
  const ms = Date.parse(withZone);
  return Number.isFinite(ms) ? ms : Date.parse(ts);
}

const rtOption = computed<EChartsOption>(() => {
  const pts = examplesData.value
    .map((e) => [parseDbTs(e.timestamp), e.durationMs] as [number, number])
    .filter(([ts]) => Number.isFinite(ts));
  if (pts.length < 2) return { series: [] };
  const color = "#8b5cf6";
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle, formatter: (v: number) => hhmm(v) },
    },
    yAxis: { type: "value", splitLine: splitLineStyle, axisLabel: axisLabelStyle },
    series: [
      {
        name: t("monitoring.database.qan.chartResponseTime"),
        type: "line",
        data: pts,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      },
    ],
  };
});

// ── Examples expand render (scrollable code block) ─────────────────────────
function renderExampleExpand(row: ExampleRow) {
  const children: ReturnType<typeof h>[] = [
    h(NCode, { code: row.queryText, language: "sql", wordWrap: true }),
  ];
  if (row.error) {
    children.push(
      h("div", { class: "example-expand-error" }, `${row.error}`),
    );
  }
  const meta: string[] = [];
  if (row.user) meta.push(t("monitoring.database.qan.exampleUser", { value: row.user }));
  if (row.host) meta.push(t("monitoring.database.qan.exampleHost", { value: row.host }));
  if (meta.length) {
    children.push(
      h("div", { class: "example-expand-meta" }, meta.join("   \u2022   ")),
    );
  }
  return h("div", { class: "example-expand" }, children as any);
}

// ── Example detail modal (opens on row click) ──────────────────────────────
const showExampleModal = ref(false);
const selectedExample = ref<ExampleRow | null>(null);

const exampleMetaRows = computed<ColorKeyValueRow[]>(() => {
  if (!selectedExample.value) return [];
  const rows: ColorKeyValueRow[] = [];
  if (selectedExample.value.timestamp) {
    rows.push({ key: "Timestamp", value: formatDateTime(selectedExample.value.timestamp), icon: "carbon:time", iconColor: "#f59e0b", mono: true });
  }
  const userHost = [selectedExample.value.user, selectedExample.value.host].filter(Boolean).join("@");
  if (userHost) rows.push({ key: "User @ Host", value: userHost, icon: "carbon:user", iconColor: "#6366f1", mono: true });
  if (selectedExample.value.schema) rows.push({ key: "Schema", value: selectedExample.value.schema, icon: "carbon:catalog", iconColor: "#14b8a6" });
  return rows;
});

const exampleJsonRef = computed(() => {
  if (!selectedExample.value) return null;
  const { _key, ...rest } = selectedExample.value;
  return rest;
});

function openExampleModal(row: ExampleRow) {
  selectedExample.value = row;
  showExampleModal.value = true;
}

async function copyExampleQuery() {
  if (!selectedExample.value?.queryText) return;
  const ok = await copyToClipboard(selectedExample.value.queryText);
  if (ok) {
    // message handled by copyToClipboard toast
  }
}

// ── Table columns (Time column → standard datetime format, 10px rows) ──────
const exampleColumns = computed<DataTableColumns<ExampleRow>>(() => [
  {
    type: "expand",
    expandable: () => true,
    renderExpand: renderExampleExpand,
  },
  {
    title: t("monitoring.database.shared.time"),
    subtitle: "Execution timestamp of the sampled query",
    key: "timestamp",
    width: 170,
    sorter: (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    render: (r) =>
      r.timestamp
        ? h("span", { class: "qan-dt-time" }, formatDateTime(r.timestamp))
        : "-",
  },
  {
    title: t("monitoring.database.qan.colDuration"),
    subtitle: "Execution time of this sample",
    key: "durationMs",
    width: 110,
    sorter: (a, b) => a.durationMs - b.durationMs,
    render: (r) => formatDuration(r.durationMs),
  },
  {
    title: t("monitoring.database.qan.colRowsSent"),
    subtitle: "Rows returned to the client",
    key: "rowsSent",
    width: 110,
    sorter: (a, b) => a.rowsSent - b.rowsSent,
    render: (r) => formatNumber(r.rowsSent),
  },
  {
    title: t("monitoring.database.qan.rowsExamined"),
    subtitle: "Rows read from storage — high vs sent = missing index",
    key: "rowsExamined",
    width: 120,
    sorter: (a, b) => a.rowsExamined - b.rowsExamined,
    render: (r) => formatNumber(r.rowsExamined),
  },
  {
    title: t("monitoring.database.qan.colQuery"),
    subtitle: "Full SQL text with literal values — click row for details",
    key: "queryText",
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (r) =>
      h(
        "div",
        { style: "font-family: monospace; font-size: 10px; line-height: 1.4" },
        r.queryText,
      ),
  },
]);

// Augmented column type — adds the `subtitle` caption consumed by TfoDataTable's
// two-line header standard (see TfoDataTable resolvedColumns).
type QanTableColumn<T> = DataTableColumns<T>[number] & { subtitle?: string };

const tableColumns = [

  {
    title: "Schema",
    subtitle: "Database namespace of the table",
    key: "schema",
    width: 110,
    sorter: "default",
  },
  {
    title: "Table",
    subtitle: "Table referenced by the query",
    key: "table",
    width: 120,
    sorter: "default",
  },
  {
    title: "Access Type",
    subtitle: "Seq/Full Scan signals a missing index",
    key: "accessType",
    width: 130,
    sorter: "default",
    render: (r) =>
      h(
        NTag,
        {
          size: "small",
          type:
            r.accessType === "Seq Scan" || r.accessType === "Full Scan"
              ? "warning"
              : "success",
          bordered: false,
        },
        () => r.accessType,
      ),
  },
  {
    title: "Rows Read",
    subtitle: "Rows the engine loaded from this table",
    key: "rowsRead",
    width: 110,
    sorter: (a, b) => a.rowsRead - b.rowsRead,
    render: (r) => formatNumber(r.rowsRead),
  },
  {
    title: "Index Used",
    subtitle: "Index that satisfied the lookup",
    key: "indexUsed",
    minWidth: 130,
    sorter: "default",
    render: (r) =>
      r.indexUsed
        ? h(
            NTag,
            { size: "small", type: "success", bordered: false },
            () => r.indexUsed!,
          )
        : h("span", { style: "color: var(--n-text-color-3)" }, "-"),
  },
] as QanTableColumn<TableRow>[];

// Raw JSON payload for TfoRawJsonSection
const selectedQueryRaw = computed(() => store.selectedQuery as unknown as Record<string, unknown> | null);

// Tabs (segment rails — Logs pattern)
const detailTabs = computed(() => [
  { name: "examples", label: t("monitoring.database.qan.tabExamples"), icon: "carbon:query-queue" },
  { name: "tables", label: t("monitoring.database.qan.tabTables"), icon: "carbon:table" },
  { name: "explain", label: t("monitoring.database.qan.tabExplain"), icon: "carbon:terminal" },
]);
const activeTab = ref("examples");
</script>

<template>
  <TfoDetailPanel
    v-if="props.show"
    :title="store.selectedQuery ? 'Query Pattern Detail' : 'Loading...'"
    :loading="store.detailLoading"
  >
    <!-- HEADER (#stats): Card-Stat-Panel small — Uptime drawer pattern -->
    <template
      v-if="store.selectedQuery"
      #stats
    >
      <!-- 8 Card-Stat-Panel small · 4 columns × 2 rows · full-width symmetric -->
      <div class="grid grid--stats">
        <TfoStatCard
          size="small"
          icon="carbon:report"
          accent="info"
          :label="t('monitoring.database.qan.colCalls')"
          :value="formatNumber(store.selectedQuery.calls)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:time"
          accent="primary"
          :label="t('monitoring.database.qan.avgLatency')"
          :value="formatDuration(store.selectedQuery.avgDurationMs)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
          accent="primary"
          label="P95"
          :value="formatDuration(store.selectedQuery.p95DurationMs ?? 0)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
          accent="warning"
          label="P99"
          :value="formatDuration(store.selectedQuery.p99DurationMs ?? 0)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:stopwatch"
          :accent="store.selectedQuery.maxDurationMs > 1000 ? 'error' : 'warning'"
          :label="t('monitoring.database.qan.maxLatency')"
          :value="formatDuration(store.selectedQuery.maxDurationMs)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:table"
          accent="primary"
          :label="t('monitoring.database.qan.rowsExamined')"
          :value="formatNumber(store.selectedQuery.rowsExamined)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:data-view"
          accent="info"
          :label="t('monitoring.database.qan.colRowsSent')"
          :value="formatNumber(store.selectedQuery.rowsSent)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:meter"
          accent="success"
          :label="t('monitoring.database.qan.colPctLoad')"
          :value="`${(store.selectedQuery.loadPercentage ?? 0).toFixed(1)}%`"
        />
      </div>
    </template>

    <!-- FOOTER: Close button — Uptime drawer pattern -->
    <template #foot>
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>

    <!-- BODY -->
    <template v-if="store.selectedQuery">
      <div class="detail-content">
        <!-- Status banner (engine tinted) -->
        <div
          class="status-banner"
          :style="{ backgroundColor: engineMeta.banner.bg, color: engineMeta.banner.color, borderColor: engineMeta.banner.border }"
        >
          <TfoIcon :icon="engineMeta.icon" />
          <span><strong>{{ store.selectedQuery.engine.toUpperCase() }}</strong> - {{ store.selectedQuery.schema }}</span>
        </div>

        <!-- Query — Description Box (ReadOnly) -->
        <div class="detail-section">
          <TfoSectionLabel icon="carbon:sql" label="Query">
            <template #actions>
              <div style="display: flex; align-items: center; gap: 6px">
                <TfoBadge variant="info" icon="carbon:catalog">
                  {{ store.selectedQuery.schema }}
                </TfoBadge>
                <TfoBadge
                  v-if="store.selectedQuery.queryKind"
                  variant="default"
                  icon="carbon:code"
                >
                  {{ store.selectedQuery.queryKind }}
                </TfoBadge>
              </div>
            </template>
          </TfoSectionLabel>
          <TfoQueryViewer
            :data="store.selectedQuery.queryText || store.selectedQuery.fingerprint"
            no-header
          />
        </div>

        <!-- Time Distribution — Box Border -->
        <div
          v-if="store.timeDistribution.length"
          class="detail-section"
        >
          <TfoSectionLabel icon="carbon:chart-histogram" label="Latency Distribution" />
          <div class="box-border distribution-box">
            <div class="distribution-bar">
              <div
                v-for="bucket in store.timeDistribution"
                :key="bucket.range"
                class="distribution-segment"
                :style="{
                  width: `${bucket.percentage}%`,
                  background: bucketColor(bucket.range),
                }"
                :label="`${bucket.range}: ${bucket.percentage}%`"
              />
            </div>
            <div class="distribution-legend">
              <span
                v-for="bucket in store.timeDistribution"
                :key="bucket.range"
                class="legend-item"
              >
                <span
                  class="legend-dot"
                  :style="{ background: bucketColor(bucket.range) }"
                />
                {{ bucket.range }} ({{ bucket.percentage }}%)
              </span>
            </div>
          </div>
        </div>

        <!-- Load Trends — TfoChartPanel mini ×2 (Agent Details reference) -->
        <TfoSectionCard
          :title="t('monitoring.database.qan.loadTrends')"
          icon="carbon:chart-line"
        >
          <div class="grid grid--2">
            <TfoChartPanel
              :title="t('monitoring.database.qan.chartQueryLoad')"
              icon="carbon:meter"
              widget-id="QAN10201"
              signal="metrics"
              :description="t('monitoring.database.qan.chartQueryLoad')"
              :subtitle="`${t('monitoring.database.qan.windowTotal')}: ${formatDuration(sparkSumMs)}`"
              :option="loadOption"
              unit="ms"
              :height="CHART_HEIGHT_MINI"
              :loading="store.detailLoading"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              :title="t('monitoring.database.qan.chartQueryCalls')"
              icon="carbon:report"
              widget-id="QAN10202"
              signal="metrics"
              :description="t('monitoring.database.qan.chartQueryCalls')"
              :subtitle="`${t('monitoring.database.qan.windowTotal')}: ~${formatNumber(estCallsTotal)}`"
              :option="callsOption"
              unit="count"
              :height="CHART_HEIGHT_MINI"
              :loading="store.detailLoading"
              show-query-bar
              :query-collapsed="true"
            />
          </div>
        </TfoSectionCard>

        <!-- Response Time Trends (Uptime Details pattern) -->
        <TfoSectionCard
          v-if="rtStats"
          :title="t('monitoring.database.qan.responseTimeTrends')"
          icon="carbon:chart-line-smooth"
        >
          <div class="grid grid--stats">
            <TfoStatCard
              size="small"
              icon="carbon:chart-minimum"
              accent="success"
              value-color="#22c55e"
              label="Min"
              :value="formatDuration(rtStats.min)"
            />
            <TfoStatCard
              size="small"
              icon="carbon:chart-average"
              accent="info"
              value-color="#3b82f6"
              label="Avg"
              :value="formatDuration(rtStats.avg)"
            />
            <TfoStatCard
              size="small"
              icon="carbon:chart-maximum"
              accent="warning"
              value-color="#f59e0b"
              label="Max"
              :value="formatDuration(rtStats.max)"
            />
            <TfoStatCard
              size="small"
              icon="carbon:time"
              accent="primary"
              value-color="#8b5cf6"
              label="Latest"
              :value="formatDuration(rtStats.latest)"
            />
          </div>
          <TfoChartPanel
            class="rt-trend"
            :title="t('monitoring.database.qan.chartResponseTime')"
            icon="carbon:chart-line-smooth"
            widget-id="QAN10203"
            signal="metrics"
            :description="t('monitoring.database.qan.chartResponseTime')"
            :subtitle="rtStats ? `avg ${formatDuration(rtStats.avg)} · max ${formatDuration(rtStats.max)}` : ''"
            :option="rtOption"
            unit="ms"
            :height="CHART_HEIGHT_MINI"
            :loading="store.detailLoading"
            show-query-bar
            :query-collapsed="true"
          />
        </TfoSectionCard>

        <!-- Tabs: Examples / Tables / Explain — segment rails (Logs pattern) -->
        <div class="detail-section">
          <NTabs
            :value="activeTab"
            type="segment"
            animated
            class="qan-tabs"
            @update:value="activeTab = $event"
          >
            <NTabPane
              v-for="tab in detailTabs"
              :key="tab.name"
              :name="tab.name"
            >
              <template #tab>
                <div class="tab-label">
                  <TfoIcon
                    :icon="tab.icon"
                    class="tab-icon"
                  />
                  <span>{{ tab.label }}</span>
                </div>
              </template>

              <div class="tab-content">
                <!-- Examples -->
                <template v-if="tab.name === 'examples'">
                  <TfoDataTable
                    v-if="store.queryExamples.length"
                    title="Examples"
                    subtitle="Sample executions of this query fingerprint"
                    icon="carbon:query-queue"
                    show-count
                    :count-label="t('monitoring.database.shared.records')"
                    searchable
                    search-placeholder="Search examples..."
                    exportable
                    export-filename="query-analytics-examples"
                    :scroll-x="760"
                    :columns="exampleColumns"
                    :data="examplesData"
                    :row-key="exampleRowKey"
                    clickable
                    @row-click="openExampleModal"
                  />
                  <TfoEmptyState
                    v-else
                    title="No sample queries available"
                    icon="carbon:query-queue"
                  />
                </template>

                <!-- Tables -->
                <template v-else-if="tab.name === 'tables'">
                  <TfoDataTable
                    v-if="store.queryTables.length"
                    title="Tables"
                    subtitle="Table access profile for this query"
                    icon="carbon:table"
                    show-count
                    :count-label="t('monitoring.database.shared.records')"
                    searchable
                    search-placeholder="Search tables..."
                    exportable
                    export-filename="query-analytics-tables"
                    :scroll-x="600"
                    :columns="tableColumns"
                    :data="tablesData"
                    :row-key="tableRowKey"
                  />
                  <TfoEmptyState
                    v-else
                    title="No table access data available"
                    icon="carbon:table"
                  />
                </template>

                <!-- Explain -->
                <template v-else>
                  <template v-if="store.queryExplain">
                    <div class="explain-pane">
                    <!-- 4 Card-Stat-Panel small · symmetric full-width -->
                    <div class="grid grid--stats explain-stats">
                      <TfoStatCard
                        v-if="(store.queryExplain as any)?.cacheHitRatio !== undefined"
                        size="small"
                        icon="carbon:meter"
                        :accent="(store.queryExplain as any).cacheHitRatio >= 90 ? 'success' : (store.queryExplain as any).cacheHitRatio >= 50 ? 'warning' : 'error'"
                        label="Cache Hit Ratio"
                        :value="`${(store.queryExplain as any).cacheHitRatio}%`"
                      />
                      <TfoStatCard
                        v-if="store.selectedQuery"
                        size="small"
                        icon="carbon:data-share"
                        :accent="store.selectedQuery.tmpDiskTables > 0 ? 'warning' : 'default'"
                        label="Temp Disk Tables"
                        :value="formatNumber(store.selectedQuery.tmpDiskTables ?? 0)"
                      />
                      <TfoStatCard
                        v-if="store.selectedQuery"
                        size="small"
                        icon="carbon:filter-remove"
                        :accent="store.selectedQuery.noIndexUsed ? 'error' : 'success'"
                        label="No Index Used"
                        :value="store.selectedQuery.noIndexUsed ? 'YES' : 'NO'"
                      />
                      <TfoStatCard
                        v-if="store.selectedQuery"
                        size="small"
                        icon="carbon:data-base"
                        accent="info"
                        label="Rows Affected"
                        :value="formatNumber(store.selectedQuery.rowsAffected ?? 0)"
                      />
                    </div>
                    <!-- Execution Context — standard section-label pattern -->
                    <div class="detail-section explain-section">
                      <TfoSectionLabel icon="carbon:terminal" label="Execution Context" />
                      <NCode
                        :code="String((store.queryExplain as any)?.plan ?? JSON.stringify(store.queryExplain, null, 2))"
                        language="sql"
                        word-wrap
                      />
                    </div>
                    </div>
                  </template>
                  <TfoEmptyState
                    v-else
                    title="No execution data available"
                    icon="carbon:terminal"
                  />
                </template>
              </div>
            </NTabPane>
          </NTabs>
        </div>

        <!-- View Raw JSON — TfoRawJsonSection (canonical) -->
        <TfoRawJsonSection
          v-if="selectedQueryRaw"
          :data="selectedQueryRaw"
          :label="t('monitoring.database.qan.rawJsonTitle')"
          :title="t('common.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Error banner for the selected example (kept from modal) -->
        <NAlert
          v-if="false"
          type="error"
        >
          placeholder
        </NAlert>
      </div>
    </template>

    <TfoEmptyState
      v-else-if="!store.detailLoading"
      title="No query selected"
      icon="carbon:query-queue"
    />
  </TfoDetailPanel>

  <!-- ─── Example Detail Modal ─── -->
  <TfoModal
    :show="showExampleModal"
    preset="card"
    title="Query Pattern Detail"
    :style="{ maxWidth: '780px', width: '95vw' }"
    @update:show="showExampleModal = $event"
  >
    <div
      v-if="selectedExample"
      class="example-modal"
    >
      <!-- Full query text — standard line-numbered query viewer -->
      <TfoQueryViewer
        :data="selectedExample.queryText"
        :max-height="240"
      />

      <!-- Metrics — TFO Card Stat Panel (small) -->
      <div class="example-modal__section">
        <TfoSectionLabel icon="carbon:analytics" label="Metrics" />
        <div class="grid grid--stats">
          <TfoStatCard
            size="small"
            icon="carbon:timer"
            accent="info"
            label="Duration"
            :value="formatDuration(selectedExample.durationMs)"
          />
          <TfoStatCard
            size="small"
            icon="carbon:table"
            accent="primary"
            label="Rows Examined"
            :value="formatNumber(selectedExample.rowsExamined)"
          />
          <TfoStatCard
            size="small"
            icon="carbon:data-view"
            accent="primary"
            label="Rows Sent"
            :value="formatNumber(selectedExample.rowsSent)"
          />
          <TfoStatCard
            size="small"
            icon="carbon:string-text"
            accent="warning"
            label="Query Size"
            :value="`${selectedExample.queryText?.length ?? 0} chars`"
          />
        </div>
      </div>

      <!-- Metadata -->
      <div class="example-modal__section">
        <TfoKeyValueColor
          title="Metadata"
          icon="carbon:information"
          :rows="exampleMetaRows"
        />
      </div>

      <!-- Error message (if any) -->
      <NAlert
        v-if="selectedExample.error"
        type="error"
        :show-icon="true"
      >
        <template #icon>
          <TfoIcon icon="carbon:warning" />
        </template>
        {{ selectedExample.error }}
      </NAlert>

      <!-- Raw JSON — TfoRawJsonSection -->
      <TfoRawJsonSection
        :data="exampleJsonRef ?? {}"
        :label="t('monitoring.database.qan.rawJsonTitle')"
        :title="t('common.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </div>

    <template #action>
      <div class="tfo-modal-footer">
        <TfoButton
          variant="ghost"
          @click="showExampleModal = false"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.close') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          @click="copyExampleQuery"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:copy" />
          </template>
          {{ t('monitoring.database.qan.copyQuery') }}
        </TfoButton>
      </div>
    </template>
  </TfoModal>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/query-analytics/QANDetailDrawer.scss"></style>
