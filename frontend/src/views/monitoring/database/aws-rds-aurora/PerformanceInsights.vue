<script setup lang="ts">
import { ref, onMounted, computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoPageHeader, TfoIcon, TfoStatCard, TfoSectionCard, TfoChartPanel } from '@/platform'
import {
  NCard, NSpace, NDatePicker, NSelect, NSpin, NTag,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import WaitEventBreakdown from './components/WaitEventBreakdown.vue';
import type { AuroraTopSQL } from '@/types/db-monitoring-aws-rds-aurora';
import type { EChartsOption } from 'echarts';

const props = defineProps<{ clusterId: string }>();
const { t } = useI18n();
const store = useDbAwsRdsAuroraStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();

const dateRange = ref<[number, number]>([Date.now() - 3600000, Date.now()]);
const loading = computed(() => store.loadingPerformanceInsights);
const pi = computed(() => store.performanceInsights);

const sqlColumns = computed<DataTableColumns<AuroraTopSQL>>(() => [
  {
    title: t('monitoring.database.awsRdsAurora.performance.colSqlText'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colSqlTextSub'),
    key: 'sqlText',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: (row) => {
      const truncated = row.sqlText.length > 80 ? row.sqlText.substring(0, 80) + '...' : row.sqlText;
      return truncated;
    },
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colLoadAas'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colLoadAasSub'),
    key: 'loadAas',
    width: 110,
    align: 'right',
    sorter: (a, b) => a.loadAas - b.loadAas,
    render: (row) => h('span', {
      class: 'font-medium',
      style: { color: row.loadAas > 2 ? '#d03050' : row.loadAas > 1 ? '#f0a020' : 'inherit' },
    }, row.loadAas.toFixed(2)),
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colCallsPerSec'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colCallsPerSecSub'),
    key: 'callsPerSecond',
    width: 110,
    align: 'right',
    render: (row) => row.callsPerSecond.toFixed(1),
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colAvgLatency'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colAvgLatencySub'),
    key: 'avgLatencyMs',
    width: 110,
    align: 'right',
    sorter: (a, b) => a.avgLatencyMs - b.avgLatencyMs,
    render: (row) => {
      const color = row.avgLatencyMs > 50 ? '#d03050' : row.avgLatencyMs > 10 ? '#f0a020' : 'inherit';
      return h('span', { style: { color } }, row.avgLatencyMs.toFixed(1) + ' ms');
    },
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colRowsExamined'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colRowsExaminedSub'),
    key: 'rowsExamined',
    width: 110,
    align: 'right',
    render: (row) => row.rowsExamined.toLocaleString(),
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colRowsSent'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colRowsSentSub'),
    key: 'rowsSent',
    width: 110,
    align: 'right',
    render: (row) => row.rowsSent.toLocaleString(),
  },
  {
    title: t('monitoring.database.awsRdsAurora.performance.colWaitEvent'),
    subtitle: t('monitoring.database.awsRdsAurora.performance.colWaitEventSub'),
    key: 'waitEvent',
    width: 160,
    render: (row) => h(NTag, {
      size: 'small',
      bordered: false,
      type: row.waitEvent.includes('aurora') ? 'warning' : 'default',
    }, () => row.waitEvent),
  },
]);

const auroraEventCount = computed(() =>
  pi.value?.waitEvents.filter(e => e.isAuroraStorage).length ?? 0
);

const waitEventColor = (event: { isAuroraStorage: boolean; waitEventType: string }) =>
  event.isAuroraStorage
    ? '#f0a020'
    : event.waitEventType === 'CPU'
      ? '#2080f0'
      : event.waitEventType === 'IO'
        ? '#18a058'
        : event.waitEventType === 'Lock'
          ? '#d03050'
          : '#8a2be2';

const dbLoadOption = computed<EChartsOption>(() => {
  const events = pi.value?.waitEvents ?? [];
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
    },
    xAxis: { type: 'value', name: '%', max: 100 },
    yAxis: {
      type: 'category',
      data: events.map((e) => e.waitEvent),
      inverse: true,
    },
    series: [
      {
        type: 'bar',
        data: events.map((e) => ({
          value: Number(e.pct.toFixed(1)),
          itemStyle: { color: waitEventColor(e) },
        })),
        barMaxWidth: 24,
        label: { show: true, position: 'right', formatter: '{c}%' },
      },
    ],
  };
});

const auroraLoadPct = computed(() => {
  if (!pi.value) return 0;
  const auroraLoad = pi.value.waitEvents
    .filter(e => e.isAuroraStorage)
    .reduce((sum, e) => sum + e.totalLoad, 0);
  return pi.value.totalLoad > 0 ? (auroraLoad / pi.value.totalLoad * 100).toFixed(1) : '0';
});

onMounted(async () => {
  await store.fetchPerformanceInsights(props.clusterId);
});

onTimeRangeChange(() => {
  if (props.clusterId) store.fetchPerformanceInsights(props.clusterId);
});
</script>

<template>
  <div class="space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.performancePage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.performancePage.subtitle')"
      icon="carbon:meter"
    />

    <!-- Stat row (first content block) -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.performance.totalLoad')"
        :value="pi?.totalLoad.toFixed(2) ?? 0"
        unit="AAS"
        icon="carbon:meter"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.performance.auroraStorage')"
        :value="auroraLoadPct ?? 0"
        unit="%"
        icon="carbon:data-volume"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.performance.waitEventsCount')"
        :value="pi?.waitEvents.length ?? 0"
        icon="carbon:time"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.performance.topSqlCount')"
        :value="pi?.topSQL.length ?? 0"
        icon="carbon:sql"
        accent="success"
      />
    </div>

    <!-- Controls -->
    <TfoCard size="small">
      <NSpace
        align="center"
        :size="12"
      >
        <h3 class="text-lg font-semibold">
          {{ t('monitoring.database.awsRdsAurora.performance.title') }}
        </h3>
        <NDatePicker
          v-model:value="dateRange"
          type="datetimerange"
          size="small"
          clearable
        />
      </NSpace>
    </TfoCard>

    <NSpin
      v-if="loading"
      size="large"
      class="flex justify-center py-12"
    />

    <template v-else-if="pi">
      <!-- Database Load by Wait Event -->
      <TfoSectionCard
        :title="t('monitoring.database.awsRdsAurora.performance.dbLoadByWaitEvent')"
        :subtitle="t('monitoring.database.awsRdsAurora.performance.dbLoadByWaitEventSubtitle')"
        icon="carbon:chart-bar"
      >
        <TfoChartPanel
          widget-id="DBM11561"
          signal="metrics"
          :title="t('monitoring.database.awsRdsAurora.performance.dbLoadByWaitEvent')"
          :subtitle="t('monitoring.database.awsRdsAurora.performance.dbLoadByWaitEventSubtitle')"
          icon="carbon:chart-bar"
          unit="%"
          :option="dbLoadOption"
          :description="t('monitoring.database.awsRdsAurora.performance.dbLoadDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="loading"
        />
      </TfoSectionCard>

      <!-- Top SQL Table -->
      <TfoCard
        :title="t('monitoring.database.awsRdsAurora.performance.topSqlStatements')"
        size="small"
      >
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'aws-rds-aurora-performance-insights'"
          :scroll-x="930"
          :columns="sqlColumns"
          :data="pi.topSQL"
        />
      </TfoCard>

      <!-- Wait Event Breakdown -->
      <WaitEventBreakdown
        :wait-events="pi.waitEvents"
        :total-load="pi.totalLoad"
      />
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/PerformanceInsights.scss"></style>
