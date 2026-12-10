<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon, TfoSectionCard , TfoSelect} from '@/platform'
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  NButton,
  NSpace,
  NTag,
  NSpin,
  NCode,
} from "naive-ui";
import type { DataTableColumns, DataTableSortState } from "naive-ui";
import { useDbPostgresqlStore } from "@/store/db-monitoring-postgresql";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import { useAppStore } from "@/store/app";
import { TfoChartPanel } from "@/platform";
import { SERIES_COLORS } from "@/utils/chartColors";
import type { ChartSeries } from "@/utils/telemetry";
import type { EChartsOption } from "echarts";
import QueryTimeHeatmap from "./components/QueryTimeHeatmap.vue";
import type { QueryPerformance } from "@/types/db-monitoring-postgresql";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useDbPostgresqlStore();
const appStore = useAppStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const layoutStore = useLayoutStore();
const collapsedTrends = ref(false);

function buildSeriesOption(series: ChartSeries[] | undefined): EChartsOption {
  return {
    tooltip: { trigger: "axis" as const },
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

/** Flat zero-value timeseries spanning the global range so charts never blank. */
function buildZeroTrendSeries(label: string, color = "#ef4444"): ChartSeries[] {
  const { start, end } = appStore.globalTimeRange;
  const step = 60_000;
  const numBuckets = Math.max(1, Math.floor((end - start) / step));
  const data: [number, number][] = [];
  for (let i = 0; i < numBuckets; i++) data.push([start + i * step, 0]);
  return [{ name: label, data, color }];
}

const latencyBySchemaSeries = computed<ChartSeries[]>(() => {
  const queries = store.queries;
  if (!queries.length) return [];
  const now = Date.now();
  let i = 0;
  return [...queries]
    .sort((a, b) => (b.meanExecTimeMs ?? 0) - (a.meanExecTimeMs ?? 0))
    .slice(0, 10)
    .map((q) => ({
      name: q.fingerprint || q.queryid,
      data: [[now, Math.round((q.meanExecTimeMs ?? 0) * 100) / 100]] as [number, number][],
      color: SERIES_COLORS[i++ % SERIES_COLORS.length],
    }));
});

const slowQueryTrendSeries = computed<ChartSeries[]>(() => {
  const slow = store.queries.filter((q) => (q.meanExecTimeMs ?? 0) > 100);
  return buildZeroTrendSeries(
    t("monitoring.database.qan.chartSlowQueryTrends"),
    slow.length ? "#ef4444" : "#94a3b8",
  );
});

const latencyOption = computed<EChartsOption>(() => buildSeriesOption(latencyBySchemaSeries.value));
const slowQueryOption = computed<EChartsOption>(() => buildSeriesOption(slowQueryTrendSeries.value));

const instanceId = computed(
  () => (route.query.instanceId as string) || store.instances[0]?.id || "",
);
const selectedQuery = ref<QueryPerformance | null>(null);
const sortKey = ref("totalExecTimeMs");
const sortOrder = ref<"ascend" | "descend">("descend");

const sortOptions = computed(() => [
  { label: t('monitoring.database.postgresql.queries.sortTotalTime'), value: "totalExecTimeMs" },
  { label: t('monitoring.database.postgresql.queries.sortMeanTime'), value: "meanExecTimeMs" },
  { label: t('monitoring.database.postgresql.queries.sortMaxTime'), value: "maxExecTimeMs" },
  { label: t('monitoring.database.postgresql.queries.colCalls'), value: "calls" },
  { label: t('monitoring.database.postgresql.queries.colRows'), value: "rows" },
  { label: t('monitoring.database.postgresql.queries.colCacheHit'), value: "sharedBlksHitPct" },
]);

const columns = computed<DataTableColumns<QueryPerformance>>(() => [
  {
    title: t('monitoring.database.postgresql.queries.colFingerprint'),
    key: "fingerprint",
    ellipsis: { tooltip: true },
    minWidth: 220,
  },
  {
    title: t('monitoring.database.postgresql.queries.colQueryId'),
    key: "queryid",
    width: 110,
  },
  {
    title: t('monitoring.database.postgresql.queries.colCalls'),
    key: "calls",
    sorter: true,
    width: 110,
    render: (row) => row.calls.toLocaleString(),
  },
  {
    title: t('monitoring.database.postgresql.queries.colTotalMs'),
    key: "totalExecTimeMs",
    sorter: true,
    width: 120,
    render: (row) => row.totalExecTimeMs.toFixed(1),
  },
  {
    title: t('monitoring.database.postgresql.queries.colMeanMs'),
    key: "meanExecTimeMs",
    sorter: true,
    width: 110,
    render: (row) => row.meanExecTimeMs.toFixed(2),
  },
  {
    title: t('monitoring.database.postgresql.queries.colMaxMs'),
    key: "maxExecTimeMs",
    sorter: true,
    width: 110,
    render: (row) => row.maxExecTimeMs.toFixed(1),
  },
  {
    title: t('monitoring.database.postgresql.queries.colRows'),
    key: "rows",
    sorter: true,
    width: 110,
    render: (row) => row.rows.toLocaleString(),
  },
  {
    title: t('monitoring.database.postgresql.queries.colCacheHit'),
    key: "sharedBlksHitPct",
    sorter: true,
    width: 110,
    render: (row) =>
      h(
        NTag,
        {
          type:
            row.sharedBlksHitPct > 99
              ? "success"
              : row.sharedBlksHitPct > 95
                ? "warning"
                : "error",
          size: "small",
        },
        () => `${row.sharedBlksHitPct.toFixed(1)}%`,
      ),
  },
  {
    title: t('monitoring.database.postgresql.queries.colTempBlks'),
    key: "tempBlksWritten",
    sorter: true,
    width: 110,
    render: (row) =>
      row.tempBlksWritten > 0
        ? h(NTag, { type: "warning", size: "small" }, () =>
            String(row.tempBlksWritten),
          )
        : "0",
  },
]);

// ── KPI strip (Card Stat Panel small — 2×2): per-query stats from real data ──
const kpiCards = computed(() => {
  const q = selectedQuery.value;
  if (!q) return [];
  return [
    {
      label: t("monitoring.database.postgresql.queries.colCalls"),
      value: q.calls.toLocaleString(),
      icon: "carbon:repeat",
      valueColor: "#3b82f6",
    },
    {
      label: t("monitoring.database.postgresql.queries.sortMeanTime"),
      value: `${q.meanExecTimeMs.toFixed(2)} ms`,
      icon: "carbon:time",
      valueColor: q.meanExecTimeMs > 100 ? "#ef4444" : "#10b981",
    },
    {
      label: t("monitoring.database.postgresql.queries.sortTotalTime"),
      value: `${q.totalExecTimeMs.toFixed(1)} ms`,
      icon: "carbon:chart-line",
      valueColor: "#f59e0b",
    },
    {
      label: t("monitoring.database.postgresql.queries.colRows"),
      value: q.rows.toLocaleString(),
      icon: "carbon:table",
      valueColor: "#8b5cf6",
    },
  ];
});

function handleRowClick(row: QueryPerformance) {
  selectedQuery.value = row;
  layoutStore.toggleDetailPanel(true);
}

function handleSortStateChange(sortState: DataTableSortState | null) {
  if (sortState) {
    sortKey.value =
      ((sortState as any).columnKey as string) ?? "totalExecTimeMs";
    sortOrder.value = sortState.order as "ascend" | "descend";
  }
}

onMounted(async () => {
  // Ensure instances are loaded first so `instanceId` can resolve to the first
  // instance, then always fetch its queries (previously, when no instance was
  // selected on first load the queries table stayed empty).
  if (!instanceId.value) {
    await store.fetchInstances();
  }
  if (instanceId.value) {
    await store.fetchQueries(instanceId.value, {
      sortBy: sortKey.value,
      order: sortOrder.value === "descend" ? "DESC" : "ASC",
    });
  }
});

onTimeRangeChange(() => {
  if (!instanceId.value) return;
  store.fetchQueries(instanceId.value, {
    sortBy: sortKey.value,
    order: sortOrder.value === "descend" ? "DESC" : "ASC",
  });
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.postgresql.queryAnalyticsPage.title')"
      :subtitle="t('monitoring.database.postgresql.queryAnalyticsPage.subtitle')"
      icon="carbon:query"
    />

    <!-- Header -->
    <TfoSectionCard
      :title="t('monitoring.database.postgresql.queries.queryAnalytics')"
      icon="carbon:query"
    >
      <template #actions>
        <TfoSelect
          v-model:value="sortKey"
          :options="sortOptions"
          style="width: 140px"
        />
      </template>
    </TfoSectionCard>

    <!-- Performance Trends -->
    <TfoSectionCard
      :title="t('monitoring.database.qan.performanceTrends')"
      icon="carbon:analytics"
      v-model:collapsed="collapsedTrends"
    >
      <div class="charts-grid-2">
        <TfoChartPanel
          widget-id="QAN10104"
          signal="metrics"
          :title="t('monitoring.database.qan.chartAvgLatencyBySchema')"
          :subtitle="t('monitoring.database.qan.chartAvgLatencyBySchemaSubtitle')"
          unit="ms"
          icon="carbon:analytics"
          :option="latencyOption"
          :description="t('monitoring.database.qan.chartAvgLatencyDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="store.loadingQueries"
        />
        <TfoChartPanel
          widget-id="QAN10103"
          signal="metrics"
          :title="t('monitoring.database.qan.chartSlowQueryTrends')"
          :subtitle="t('monitoring.database.qan.chartSlowQueryTrendsSubtitle')"
          icon="carbon:warning-alt"
          :option="slowQueryOption"
          :description="t('monitoring.database.qan.chartSlowQueryDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="store.loadingQueries"
        />
      </div>
    </TfoSectionCard>

    <!-- Heatmap -->
    <TfoSectionCard
      :title="t('monitoring.database.postgresql.queries.queryTimeDistribution')"
      icon="carbon:heatmap"
    >
      <QueryTimeHeatmap :instance-id="instanceId" />
    </TfoSectionCard>

    <!-- Queries Table -->
    <NSpin
      v-if="store.loadingQueries"
      size="large"
      class="flex justify-center py-20"
    />
    <TfoSectionCard
      v-else
      :title="t('monitoring.database.postgresql.queries.queriesTitle')"
      icon="carbon:query-queue"
    >
      <div class="table-content">
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'postgresql-query-analytics'"
          :scroll-x="1110"
          :columns="columns"
          :data="store.queries"
          :row-key="(row: QueryPerformance) => row.queryid"
          size="small"
          @row-click="(row: QueryPerformance) => handleRowClick(row)"
          @update:sorter="handleSortStateChange"
        />
      </div>
    </TfoSectionCard>

    <!-- Query Detail Panel -->
    <TfoDetailPanel
      v-if="layoutStore.detailPanelOpen"
      :title="selectedQuery ? t('monitoring.database.postgresql.queries.queryTitle', { id: selectedQuery.queryid }) : t('monitoring.database.postgresql.queries.queryDetail')"
    >
      <template
        v-if="selectedQuery"
        #stats
      >
        <TfoStatCard
          v-for="c in kpiCards"
          :key="c.label"
          size="small"
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :value-color="c.valueColor"
        />
      </template>

      <NSpace
        v-if="selectedQuery"
        vertical
      >
        <h4 class="font-semibold">
          {{ t('monitoring.database.postgresql.queries.queryText') }}
        </h4>
        <NCode
          :code="selectedQuery.queryText"
          language="sql"
          word-wrap
        />

        <h4 class="font-semibold mt-4">
          {{ t('monitoring.database.postgresql.queries.statistics') }}
        </h4>
        <NSpace vertical>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.colCalls') }}:</strong> {{ selectedQuery.calls.toLocaleString() }}
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.sortTotalTime') }}:</strong>
            {{ selectedQuery.totalExecTimeMs.toFixed(1) }} ms
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.sortMeanTime') }}:</strong>
            {{ selectedQuery.meanExecTimeMs.toFixed(2) }} ms
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.sortMaxTime') }}:</strong>
            {{ selectedQuery.maxExecTimeMs.toFixed(1) }} ms
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.colRows') }}:</strong> {{ selectedQuery.rows.toLocaleString() }}
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.cacheHit') }}:</strong>
            {{ selectedQuery.sharedBlksHitPct.toFixed(1) }}%
          </div>
          <div>
            <strong>{{ t('monitoring.database.postgresql.queries.tempBlocksWritten') }}:</strong>
            {{ selectedQuery.tempBlksWritten }}
          </div>
        </NSpace>
      </NSpace>
    
    <!-- Standard footer — Close (TFO button standard) -->
    <template #foot>
      <n-button
        type="primary"
        ghost
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </n-button>
    </template>
</TfoDetailPanel>
  </div>
</template>
