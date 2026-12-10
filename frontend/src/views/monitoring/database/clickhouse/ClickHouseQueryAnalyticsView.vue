<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { NSpace, NTag, NSpin } from 'naive-ui';
import { TfoPageHeader, TfoSelect, TfoTextInput, TfoSectionCard, TfoChartPanel } from '@/platform';
import type { DataTableColumns } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import { useDbClickhouseStore } from '@/store/db-monitoring-clickhouse';
import { useAppStore } from '@/store/app';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import type { QueryFingerprintAggregate } from '@/types/db-monitoring-clickhouse';
import type { ChartSeries } from '@/utils/telemetry';
import { SERIES_COLORS } from '@/utils/chartColors';
import QueryDetailDrawer from './components/QueryDetailDrawer.vue';
import { SubViewHeader } from './components';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useDbClickhouseStore();
const appStore = useAppStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();

const instanceId = computed(() => route.params.id as string);

const collapsedGraphs = ref(false);

function buildSeriesOption(series: ChartSeries[] | undefined): EChartsOption {
  return {
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'time' as const },
    yAxis: { type: 'value' as const },
    series: (series ?? []).map((s) => ({
      type: 'line' as const,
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
  return [{ name: label, data, color: '#ef4444' }];
}

// Avg latency (ms) aggregated by query kind — single-point series per kind.
const latencyByKindSeries = computed<ChartSeries[]>(() => {
  const rows = queryRows.value;
  if (!rows.length) return [];
  const agg = new Map<string, { totalMs: number; count: number }>();
  for (const r of rows) {
    const kind = r.query_kind || 'unknown';
    const e = agg.get(kind) ?? { totalMs: 0, count: 0 };
    e.totalMs += r.avg_duration_ms ?? 0;
    e.count++;
    agg.set(kind, e);
  }
  let i = 0;
  return Array.from(agg.entries())
    .map(([kind, { totalMs, count }]) => ({
      name: kind,
      data: [[Date.now(), Math.round((totalMs / count) * 100) / 100]] as [number, number][],
      color: SERIES_COLORS[i++ % SERIES_COLORS.length],
    }))
    .sort((a, b) => (b.data[0][1] as number) - (a.data[0][1] as number))
    .slice(0, 10);
});

// Slow-query trend — store exposes no time-bucketed series, so fall back to a
// zero/flat trend annotated with the slow-query count.
const slowQueryTrendSeries = computed<ChartSeries[]>(() => {
  const slow = queryRows.value.filter((r) => (r.avg_duration_ms ?? 0) > 100);
  return buildZeroTrendSeries(
    t('monitoring.database.qan.slowLoadCount', { n: slow.length }),
  );
});

const latencyOption = computed<EChartsOption>(() => buildSeriesOption(latencyByKindSeries.value));
const slowQueryOption = computed<EChartsOption>(() => buildSeriesOption(slowQueryTrendSeries.value));

function goBack() {
  router.push(`/db-monitoring/clickhouse/instances/${instanceId.value}`);
}
const queryKindFilter = ref<string | null>(null);
const minDuration = ref<string>('');
const showDetail = ref(false);
const selectedQuery = ref<QueryFingerprintAggregate | null>(null);

type QueryColumn = DataTableColumns<QueryFingerprintAggregate>[number] & { subtitle?: string };

function openQueryDetail(row: QueryFingerprintAggregate) {
  selectedQuery.value = row;
  showDetail.value = true;
}

const columns = computed<QueryColumn[]>(() => [
  { title: t('monitoring.database.clickhouse.queries.columns.fingerprint'), subtitle: t('monitoring.database.clickhouse.colSub.fingerprint'), key: 'query_fingerprint', ellipsis: { tooltip: true }, minWidth: 300, render: (row) => h('span', { class: 'cursor-pointer text-blue-400 hover:underline', onClick: () => openQueryDetail(row) }, row.query_fingerprint) },
  { title: t('monitoring.database.clickhouse.queries.columns.kind'), subtitle: t('monitoring.database.clickhouse.colSub.kind'), key: 'query_kind', width: 120, render: (row) => h(NTag, { size: 'small' }, () => row.query_kind) },
  { title: t('monitoring.database.clickhouse.queries.columns.count'), subtitle: t('monitoring.database.clickhouse.colSub.count'), key: 'total_count', sorter: true, width: 110, render: (row) => row.total_count.toLocaleString() },
  { title: t('monitoring.database.clickhouse.queries.columns.avgMs'), subtitle: t('monitoring.database.clickhouse.colSub.avgMs'), key: 'avg_duration_ms', sorter: true, width: 110, render: (row) => row.avg_duration_ms.toFixed(1) },
  { title: t('monitoring.database.clickhouse.queries.columns.p95Ms'), subtitle: t('monitoring.database.clickhouse.colSub.p95Ms'), key: 'p95_duration_ms', sorter: true, width: 110, render: (row) => row.p95_duration_ms.toFixed(1) },
  { title: t('monitoring.database.clickhouse.queries.columns.p99Ms'), subtitle: t('monitoring.database.clickhouse.colSub.p99Ms'), key: 'p99_duration_ms', sorter: true, width: 110, render: (row) => row.p99_duration_ms.toFixed(1) },
  { title: t('monitoring.database.clickhouse.queries.columns.readRows'), subtitle: t('monitoring.database.clickhouse.colSub.readRows'), key: 'total_read_rows', sorter: true, width: 130, render: (row) => row.total_read_rows.toLocaleString() },
  { title: t('monitoring.database.clickhouse.queries.columns.memory'), subtitle: t('monitoring.database.clickhouse.colSub.memory'), key: 'total_memory_usage', sorter: true, width: 110, render: (row) => `${(row.total_memory_usage / 1024 / 1024).toFixed(0)} MB` },
  { title: t('monitoring.database.clickhouse.queries.columns.errors'), subtitle: t('monitoring.database.clickhouse.colSub.errors'), key: 'error_count', sorter: true, width: 120, render: (row) => h(NTag, { type: row.error_count > 0 ? 'error' : 'default', size: 'small' }, () => String(row.error_count)) },
]);

const queryRows = computed(() => store.queries?.data ?? []);
const totalFingerprints = computed(() => queryRows.value.length);
const totalExecutions = computed(() =>
  queryRows.value.reduce((sum, q) => sum + (q.total_count ?? 0), 0),
);
const avgDurationMs = computed(() => {
  const rows = queryRows.value;
  if (rows.length === 0) return 0;
  return rows.reduce((sum, q) => sum + (q.avg_duration_ms ?? 0), 0) / rows.length;
});
const totalErrors = computed(() =>
  queryRows.value.reduce((sum, q) => sum + (q.error_count ?? 0), 0),
);

const kindOptions = computed(() => [
  { label: t('monitoring.database.shared.all'), value: '' },
  { label: 'Select', value: 'Select' },
  { label: 'Insert', value: 'Insert' },
  { label: 'Create', value: 'Create' },
  { label: 'Alter', value: 'Alter' },
]);

onMounted(async () => {
  const { from, to } = store.getTimeRangeDates();
  await store.fetchQueries(instanceId.value, { from, to });
});

onTimeRangeChange(() => {
  const { from, to } = store.getTimeRangeDates();
  store.fetchQueries(instanceId.value, { from, to });
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.clickhouse.queryAnalyticsPage.title')"
      :subtitle="t('monitoring.database.clickhouse.queryAnalyticsPage.subtitle')"
      icon="carbon:query"
    />

    <SubViewHeader
      :title="t('monitoring.database.clickhouse.queries.title')"
      icon="carbon:query"
      @back="goBack"
    >
      <template #actions>
        <NSpace>
          <TfoSelect
            v-model:value="queryKindFilter"
            :options="kindOptions"
            :placeholder="t('monitoring.database.clickhouse.queries.queryKind')"
            clearable
            style="width: 120px"
          />
          <TfoTextInput
            v-model:value="minDuration"
            :placeholder="t('monitoring.database.clickhouse.queries.minDuration')"
            clearable
            style="width: 160px"
          />
        </NSpace>
      </template>
    </SubViewHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.queries.stats.fingerprints')"
        :value="totalFingerprints"
        icon="carbon:query"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.queries.stats.executions')"
        :value="totalExecutions.toLocaleString()"
        icon="carbon:play"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.queries.stats.avgDuration')"
        :value="avgDurationMs.toFixed(1)"
        unit="ms"
        icon="carbon:time"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.queries.stats.errors')"
        :value="totalErrors"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <!-- Performance Trends -->
    <TfoSectionCard
      :title="t('monitoring.database.qan.performanceTrends')"
      icon="carbon:analytics"
      v-model:collapsed="collapsedGraphs"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="QAN10102"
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
          widget-id="QAN10101"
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

    <NSpin
      v-if="store.loadingQueries"
      size="large"
      class="flex justify-center py-20"
    />

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-query-analytics-view"
      v-else
      :title="t('monitoring.database.clickhouse.queries.title')"
      icon="carbon:query"
      :columns="columns"
      :scroll-x="1320"
      :data="store.queries?.data ?? []"
      :row-key="(row: QueryFingerprintAggregate) => row.query_fingerprint"
    />

    <QueryDetailDrawer
      v-model:show="showDetail"
      :fingerprint="selectedQuery?.query_fingerprint ?? null"
      :query-kind="selectedQuery?.query_kind ?? null"
      :total-count="selectedQuery?.total_count ?? null"
      :avg-duration-ms="selectedQuery?.avg_duration_ms ?? null"
      :p95-duration-ms="selectedQuery?.p95_duration_ms ?? null"
      :total-read-rows="selectedQuery?.total_read_rows ?? null"
      :sample-query="selectedQuery?.sample_query ?? null"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseQueryAnalyticsView.scss"></style>

