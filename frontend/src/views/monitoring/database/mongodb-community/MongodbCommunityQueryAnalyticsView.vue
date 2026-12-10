<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NTag,
  NButton,
  NSpace,
  NSelect,
  NDescriptions,
  NDescriptionsItem,
  NText,
  NTabs,
  NTabPane,
} from "naive-ui";
import { TfoPageHeader, TfoIcon, TfoCard, TfoSelect, TfoChartPanel, TfoSectionCard } from '@/platform'
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import { useAppStore } from "@/store/app";
import { timeCell } from "@/platform";
import { SERIES_COLORS } from "@/utils/chartColors";
import type { ChartSeries } from "@/utils/telemetry";
import type { EChartsOption } from "echarts";

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();
const appStore = useAppStore();
const { onTimeRangeChange, timeRange } = useDbGlobalTimeRange();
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
  const fps = store.fingerprints;
  if (!fps.length) return [];
  const agg = new Map<string, { totalMs: number; count: number }>();
  for (const f of fps) {
    const db = f.database || "unknown";
    const e = agg.get(db) ?? { totalMs: 0, count: 0 };
    e.totalMs += f.avgMillis ?? 0;
    e.count++;
    agg.set(db, e);
  }
  const now = Date.now();
  let i = 0;
  return Array.from(agg.entries())
    .map(([db, { totalMs, count }]) => ({
      name: db,
      data: [[now, Math.round((totalMs / count) * 100) / 100]] as [number, number][],
      color: SERIES_COLORS[i++ % SERIES_COLORS.length],
    }))
    .sort((a, b) => (b.data[0][1] as number) - (a.data[0][1] as number))
    .slice(0, 10);
});

const slowQueryTrendSeries = computed<ChartSeries[]>(() => {
  const slow = store.slowQueries;
  if (!slow.length) return buildZeroTrendSeries(t("monitoring.database.qan.chartSlowQueryTrends"));
  const step = 60_000;
  const buckets = new Map<number, number>();
  for (const q of slow) {
    const ts = new Date(q.timestamp).getTime();
    if (Number.isNaN(ts)) continue;
    const bucket = Math.floor(ts / step) * step;
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1);
  }
  if (!buckets.size) return buildZeroTrendSeries(t("monitoring.database.qan.chartSlowQueryTrends"));
  const data = Array.from(buckets.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([ts, count]) => [ts, count] as [number, number]);
  return [{ name: t("monitoring.database.qan.chartSlowQueryTrends"), data, color: "#ef4444" }];
});

const latencyOption = computed<EChartsOption>(() => buildSeriesOption(latencyBySchemaSeries.value));
const slowQueryOption = computed<EChartsOption>(() => buildSeriesOption(slowQueryTrendSeries.value));
const selectedInstanceId = ref<string | null>(null);
const selectedFingerprint = ref<any>(null);

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    selectedInstanceId.value = store.instances[0].id;
    await loadData();
  }
});

async function loadData() {
  if (!selectedInstanceId.value) return;
  const { from, to } = timeRange.value;
  await Promise.all([
    store.fetchSlowQueries(selectedInstanceId.value, { from, to }),
    store.fetchFingerprints(selectedInstanceId.value, { from, to }),
  ]);
}

onTimeRangeChange(() => loadData());

function goBack() {
  router.push({ name: "DbMongodbCommunityOverview" });
}

function showFingerprintDetail(fp: any) {
  selectedFingerprint.value = fp;
  layoutStore.toggleDetailPanel(true);
}

const instanceOptions = computed(() =>
  store.instances.map((inst) => ({
    label: inst.instanceAddress,
    value: inst.id,
  })),
);

const slowQueryCount = computed(() => store.slowQueries.length);
const fingerprintCount = computed(() => store.fingerprints.length);
const totalExecutions = computed(() =>
  store.fingerprints.reduce((sum: number, f: any) => sum + (f.totalCount ?? 0), 0),
);
const avgDurationMs = computed(() => {
  const fps = store.fingerprints;
  if (fps.length === 0) return 0;
  return fps.reduce((sum: number, f: any) => sum + (f.avgMillis ?? 0), 0) / fps.length;
});

// KPI strip (Card Stat Panel small — 2×2) for the selected query fingerprint.
const kpiCards = computed(() => {
  const f = selectedFingerprint.value;
  if (!f) return [];
  return [
    {
      label: t("monitoring.database.mongodbCommunity.totalExecutions"),
      value: (f.totalCount ?? 0).toLocaleString(),
      icon: "carbon:play",
      valueColor: "#3b82f6",
    },
    {
      label: t("monitoring.database.mongodbCommunity.avgDuration"),
      value: `${(f.avgMillis ?? 0).toFixed(1)} ms`,
      icon: "carbon:time",
      valueColor: "#0ea5e9",
    },
    {
      label: t("monitoring.database.mongodbCommunity.maxDuration"),
      value: `${(f.maxMillis ?? 0).toFixed(1)} ms`,
      icon: "carbon:time",
      valueColor: (f.maxMillis ?? 0) > 500 ? "#ef4444" : "#f59e0b",
    },
    {
      label: t("monitoring.database.mongodbCommunity.totalDocsExamined"),
      value: (f.sumDocsExamined ?? 0).toLocaleString(),
      icon: "carbon:document",
      valueColor: "#8b5cf6",
    },
  ];
});

const slowQueryColumns = computed<any[]>(() => [
  {
    title: t("monitoring.database.mongodbCommunity.colTime"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.timestamp"),
    key: "timestamp",
    width: 180,
    render: (r: any) => timeCell(r.timestamp),
  },
  { title: t("monitoring.database.mongodbCommunity.colDatabase"), subtitle: t("monitoring.database.mongodbCommunity.colSub.database"), key: "database", width: 120 },
  { title: t("monitoring.database.mongodbCommunity.colCollection"), subtitle: t("monitoring.database.mongodbCommunity.colSub.collection"), key: "collection", width: 130 },
  {
    title: t("monitoring.database.mongodbCommunity.colOperation"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.operation"),
    key: "operation",
    width: 120,
    render(row: any) {
      const colors: Record<string, string> = {
        find: "info",
        aggregate: "warning",
        update: "success",
        insert: "success",
        delete: "error",
      };
      return h(
        NTag,
        { type: (colors[row.operation] || "default") as any, size: "small" },
        { default: () => row.operation },
      );
    },
  },
  { title: t("monitoring.database.mongodbCommunity.colFingerprint"), subtitle: t("monitoring.database.mongodbCommunity.colSub.fingerprint"), key: "fingerprint", minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: t("monitoring.database.mongodbCommunity.colDurationMs"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.millis"),
    key: "millis",
    width: 130,
    align: "right" as const,
    sorter: (a: any, b: any) => a.millis - b.millis,
  },
  {
    title: t("monitoring.database.mongodbCommunity.colDocsExamined"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.docsExamined"),
    key: "docsExamined",
    width: 130,
    align: "right" as const,
  },
  {
    title: t("monitoring.database.mongodbCommunity.colDocsReturned"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.docsReturned"),
    key: "docsReturned",
    width: 130,
    align: "right" as const,
  },
]);

const fingerprintColumns = computed<any[]>(() => [
  {
    title: t("monitoring.database.mongodbCommunity.colFingerprint"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.fingerprint"),
    key: "fingerprint",
    minWidth: 220,
    ellipsis: { tooltip: true },
    render(row: any) {
      return h(
        "a",
        {
          style: "cursor: pointer; color: #007aff;",
          onClick: () => showFingerprintDetail(row),
        },
        row.fingerprint,
      );
    },
  },
  { title: t("monitoring.database.mongodbCommunity.colOperation"), subtitle: t("monitoring.database.mongodbCommunity.colSub.operation"), key: "operation", width: 120 },
  { title: t("monitoring.database.mongodbCommunity.colDatabase"), subtitle: t("monitoring.database.mongodbCommunity.colSub.database"), key: "database", width: 120 },
  { title: t("monitoring.database.mongodbCommunity.colCollection"), subtitle: t("monitoring.database.mongodbCommunity.colSub.collection"), key: "collection", width: 130 },
  {
    title: t("monitoring.database.mongodbCommunity.colCount"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.totalCount"),
    key: "totalCount",
    width: 110,
    align: "right" as const,
    sorter: (a: any, b: any) => a.totalCount - b.totalCount,
  },
  { title: t("monitoring.database.mongodbCommunity.colAvgMs"), subtitle: t("monitoring.database.mongodbCommunity.colSub.avgMillis"), key: "avgMillis", width: 110, align: "right" as const },
  { title: t("monitoring.database.mongodbCommunity.colMaxMs"), subtitle: t("monitoring.database.mongodbCommunity.colSub.maxMillis"), key: "maxMillis", width: 110, align: "right" as const },
  {
    title: t("monitoring.database.mongodbCommunity.colDocsExamined"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.sumDocsExamined"),
    key: "sumDocsExamined",
    width: 130,
    align: "right" as const,
  },
]);
</script>

<template>
  <div class="mongodb-community-query-analytics">
    <TfoPageHeader
      :title="t('monitoring.database.mongodbCommunity.queryAnalyticsPage.title')"
      :subtitle="t('monitoring.database.mongodbCommunity.queryAnalyticsPage.subtitle')"
      icon="carbon:query"
    />

    <div class="page-header table-content">
      <h2>{{ t('monitoring.database.mongodbCommunity.queryAnalytics') }}</h2>
      <n-button @click="goBack">
        <template #icon>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
        {{ t('monitoring.database.mongodbCommunity.backToOverview') }}
      </n-button>
    </div>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.stats.slowQueries')"
        :value="slowQueryCount"
        icon="carbon:query"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.stats.fingerprints')"
        :value="fingerprintCount"
        icon="carbon:fingerprint-recognition"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.stats.executions')"
        :value="totalExecutions.toLocaleString()"
        icon="carbon:play"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbCommunity.stats.avgDuration')"
        :value="avgDurationMs.toFixed(1)"
        unit="ms"
        icon="carbon:time"
        accent="primary"
      />
    </div>

    <!-- Performance Trends -->
    <TfoSectionCard
      :title="t('monitoring.database.qan.performanceTrends')"
      icon="carbon:analytics"
      v-model:collapsed="collapsedTrends"
    >
      <div class="charts-grid-2">
        <TfoChartPanel
          widget-id="QAN10106"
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
        />
        <TfoChartPanel
          widget-id="QAN10105"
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

    <tfo-card>
      <n-space
        align="center"
        style="margin-bottom: 16px"
      >
        <n-text>{{ t('monitoring.database.mongodbCommunity.instanceLabel') }}:</n-text>
        <TfoSelect
          v-model:value="selectedInstanceId"
          :options="instanceOptions"
          :placeholder="t('monitoring.database.mongodbCommunity.selectInstance')"
          style="width: 400px"
          @update:value="loadData"
        />
      </n-space>

      <n-tabs
        type="line"
        animated
      >
        <n-tab-pane
          name="slow"
          :tab="t('monitoring.database.mongodbCommunity.tabSlowQueries')"
        >
          <TfoDataTable
            :scroll-x="1160"
            :columns="slowQueryColumns"
            :data="store.slowQueries"
            :loading="store.loading"
          />
        </n-tab-pane>

        <n-tab-pane
          name="fingerprints"
          :tab="t('monitoring.database.mongodbCommunity.queryFingerprints')"
        >
          <TfoDataTable
            :scroll-x="1050"
            :columns="fingerprintColumns"
            :data="store.fingerprints"
            :loading="store.loading"
          />
        </n-tab-pane>
      </n-tabs>
    </tfo-card>

    <TfoDetailPanel
      v-if="layoutStore.detailPanelOpen"
      :title="t('monitoring.database.mongodbCommunity.queryFingerprintDetail')"
    >
      <template
        v-if="selectedFingerprint"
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

      <n-descriptions
        v-if="selectedFingerprint"
        bordered
        :column="1"
      >
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colFingerprint')">
          {{
            selectedFingerprint.fingerprint
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colOperation')">
          {{
            selectedFingerprint.operation
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colDatabase')">
          {{
            selectedFingerprint.database
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.colCollection')">
          {{
            selectedFingerprint.collection
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.totalExecutions')">
          {{
            selectedFingerprint.totalCount
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.avgDuration')">
          {{
            selectedFingerprint.avgMillis.toFixed(1)
          }}
          ms
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.maxDuration')">
          {{
            selectedFingerprint.maxMillis.toFixed(1)
          }}
          ms
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.totalDocsExamined')">
          {{
            selectedFingerprint.sumDocsExamined.toLocaleString()
          }}
        </n-descriptions-item>
        <n-descriptions-item :label="t('monitoring.database.mongodbCommunity.totalDocsReturned')">
          {{
            selectedFingerprint.sumDocsReturned.toLocaleString()
          }}
        </n-descriptions-item>
      </n-descriptions>
    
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
