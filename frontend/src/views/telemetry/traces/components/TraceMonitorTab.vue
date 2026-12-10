<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from "vue";
import type { EChartsOption } from "echarts";
import { NButton, NProgress, NTag } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoEmptyState, TfoSpinner, TfoChartPanel, TfoFilterSection, TfoCard, TfoSectionCard, TfoSelect } from "@/platform";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import TfoTableTitleCell from "@/platform/components/tables/TfoTableTitleCell.vue";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";
import type { MonitorMetrics, OperationMetrics, SpanKind } from "@/types";
import type { ChartSeries } from "@/types/dashboard";
import config from "@/config";
import { generateChartSeries } from "@/utils/telemetry";
import { useAppStore } from "@/store";
import { useTraceAlerting } from "../useTraceAlerting";
import TraceOperationDetailDrawer from "./TraceOperationDetailDrawer.vue";

const { t } = useI18n();
const appStore = useAppStore();

const {
  traceAlertRules,
  showAlertModal,
  editingAlertRule,
  alertInitialName,
  alertInitialDescription,
  alertInitialQuery,
  fetchTraceAlertRules,
  findRuleForTarget,
  openAlertForTarget,
  handleModalSave,
} = useTraceAlerting();

onMounted(() => {
  void fetchTraceAlertRules();
});

/** Open the alert modal prefilled from a RED-metric operation row (latency signal). */
function handleOperationAlert(row: OperationMetrics) {
  openAlertForTarget({ service: row.service, operation: row.operation, signal: "duration" });
}

// ── Operation detail drawer ──────────────────────────────────────────────────
const showOperationDetail = ref(false);
const selectedOperation = ref<OperationMetrics | null>(null);

function handleViewOperation(row: OperationMetrics) {
  selectedOperation.value = row;
  showOperationDetail.value = true;
}
const mockTimeOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

const pagination = reactive({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
  showSizePicker: true,
  prefix({ itemCount }: { itemCount: number | undefined }) {
    return t("telemetry.traces.monitor.totalOperations", {
      n: (itemCount ?? 0).toLocaleString(),
    });
  },
  onUpdatePage: (page: number) => {
    pagination.page = page;
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
  },
});

const props = defineProps<{
  services: string[];
  monitorMetrics: MonitorMetrics[];
  operationMetrics: OperationMetrics[];
  loading?: boolean;
  selectedService: string | null;
  selectedSpanKind: SpanKind | null;
}>();

const emit = defineEmits<{
  (e: "service-change", service: string | null): void;
  (e: "span-kind-change", spanKind: SpanKind | null): void;
}>();

const spanKindOptions = computed(() => [
  { label: t("telemetry.traces.monitor.all"), value: "" },
  { label: t("telemetry.traces.monitor.server"), value: "server" },
  { label: t("telemetry.traces.monitor.client"), value: "client" },
  { label: t("telemetry.traces.monitor.producer"), value: "producer" },
  { label: t("telemetry.traces.monitor.consumer"), value: "consumer" },
  { label: t("telemetry.traces.monitor.internal"), value: "internal" },
]);

const sectionCollapsed = ref(false);

// Get tag type based on span kind
function getSpanKindTagType(
  spanKind: string,
): "default" | "info" | "success" | "warning" | "error" | "primary" {
  switch (spanKind.toLowerCase()) {
    case "server":
      return "info";
    case "client":
      return "success";
    case "internal":
      return "warning";
    case "producer":
      return "primary";
    case "consumer":
      return "error";
    default:
      return "default";
  }
}

const serviceOptions = computed(() =>
  props.services.map((s) => ({ label: s, value: s })),
);

// ─── Series computeds for RegistryGraphPanel override ─────────────────────────

const latencySeries = computed<ChartSeries[] | undefined>(() => {
  if (config.useMock) {
    return [
      generateChartSeries("P50", 120, 30, mockTimeOpts.value),
      generateChartSeries("P75", 250, 50, mockTimeOpts.value),
      generateChartSeries("P90", 500, 80, mockTimeOpts.value),
      generateChartSeries("P95", 800, 120, mockTimeOpts.value),
      generateChartSeries("P99", 1200, 200, mockTimeOpts.value),
      generateChartSeries("AVG", 350, 60, mockTimeOpts.value),
    ];
  }
  // Real: ClickHouse trace duration percentiles from monitor metrics API
  if (props.monitorMetrics.length === 0) return undefined;
  const metrics = props.monitorMetrics;
  return [
    { name: "P50", data: metrics.map((m) => [m.timestamp, m.latency.p50] as [number, number]), color: "#22c55e" },
    { name: "P75", data: metrics.map((m) => [m.timestamp, m.latency.p75] as [number, number]), color: "#84cc16" },
    { name: "P90", data: metrics.map((m) => [m.timestamp, m.latency.p90] as [number, number]), color: "#f59e0b" },
    { name: "P95", data: metrics.map((m) => [m.timestamp, m.latency.p95] as [number, number]), color: "#f97316" },
    { name: "P99", data: metrics.map((m) => [m.timestamp, m.latency.p99] as [number, number]), color: "#ef4444" },
    { name: "AVG", data: metrics.map((m) => [m.timestamp, m.latency.avg] as [number, number]), color: "#06b6d4" },
  ];
});

const errorRateSeries = computed<ChartSeries[] | undefined>(() => {
  if (config.useMock) {
    return [generateChartSeries("Error Rate", 2.5, 0.5, mockTimeOpts.value)];
  }
  // Real: ClickHouse error rate from monitor metrics API
  if (props.monitorMetrics.length === 0) return undefined;
  const metrics = props.monitorMetrics;
  return [{ name: "Error Rate", data: metrics.map((m) => [m.timestamp, m.errorRate] as [number, number]), color: "#ef4444" }];
});

const requestRateSeries = computed<ChartSeries[] | undefined>(() => {
  if (config.useMock) {
    return [generateChartSeries("Request Rate", 45, 10, mockTimeOpts.value)];
  }
  // Real: ClickHouse request rate from monitor metrics API
  if (props.monitorMetrics.length === 0) return undefined;
  const metrics = props.monitorMetrics;
  return [{ name: "Request Rate", data: metrics.map((m) => [m.timestamp, m.requestRate] as [number, number]), color: "#3b82f6" }];
});

const requestRateOption = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' },
  yAxis: { type: 'value', name: 'req/s' },
  series: (requestRateSeries.value ?? []).map((s) => ({
    type: 'line' as const,
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
    smooth: true,
  })),
}));

const errorRateOption = computed<EChartsOption>(() => ({
  // nameGap:12 keeps the "%" y-axis unit tucked near the axis so top:30 fits it.
  xAxis: { type: 'time' },
  yAxis: { type: 'value', name: '%', min: 0, max: 100, nameGap: 12 },
  series: (errorRateSeries.value ?? []).map((s) => ({
    type: 'line' as const,
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
    smooth: true,
  })),
}));

const latencyOption = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' },
  yAxis: { type: 'value', name: 'ms' },
  series: (latencySeries.value ?? []).map((s) => ({
    type: 'line' as const,
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
    smooth: true,
  })),
}));

// Operations table columns (computed so the Action column reflects existing
// trace alert rules reactively).
const operationsColumns = computed(() => {
  // touch the rules ref so the action column re-renders when rules change
  void traceAlertRules.value;
  return [
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colServiceOperation"), caption: t("telemetry.traces.monitor.capServiceSpanKind") }),
    key: "operation",
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row: OperationMetrics) =>
      h(TfoTableTitleCell, { title: row.operation, subtitle: row.service, size: "sm" }),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colP50"), caption: t("telemetry.traces.monitor.capMedianLatency"), align: "right" }),
    key: "latencyP50",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyP50 - b.latencyP50,
    render: (row: OperationMetrics) => row.latencyP50.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colP75"), caption: t("telemetry.traces.monitor.cap75th"), align: "right" }),
    key: "latencyP75",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyP75 - b.latencyP75,
    render: (row: OperationMetrics) => row.latencyP75.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colP90"), caption: t("telemetry.traces.monitor.cap90th"), align: "right" }),
    key: "latencyP90",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyP90 - b.latencyP90,
    render: (row: OperationMetrics) => row.latencyP90.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colP95"), caption: t("telemetry.traces.monitor.cap95th"), align: "right" }),
    key: "latencyP95",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyP95 - b.latencyP95,
    render: (row: OperationMetrics) => row.latencyP95.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colP99"), caption: t("telemetry.traces.monitor.cap99th"), align: "right" }),
    key: "latencyP99",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyP99 - b.latencyP99,
    render: (row: OperationMetrics) => row.latencyP99.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colAvg"), caption: t("telemetry.traces.monitor.capMeanLatency"), align: "right" }),
    key: "latencyAvg",
    width: 120,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.latencyAvg - b.latencyAvg,
    render: (row: OperationMetrics) => row.latencyAvg.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colErrorRate"), caption: t("telemetry.traces.monitor.capErrorsTotal") }),
    key: "errorRate",
    width: 150,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.errorRate - b.errorRate,
    render: (row: OperationMetrics) => {
      // errorRate from backend is already 0–100 (percentage)
      const percentage = row.errorRate.toFixed(2);
      const status =
        row.errorRate > 10
          ? "error"
          : row.errorRate > 1
            ? "warning"
            : "success";
      return h("div", { class: "error-rate-cell" }, [
        h(NProgress, {
          type: "line",
          percentage: Math.min(row.errorRate, 100),
          status,
          showIndicator: false,
          height: 6,
          style: "width: 60px",
        }),
        h("span", { class: "error-rate-text" }, `${percentage}%`),
      ]);
    },
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colReqPerSec"), caption: t("telemetry.traces.monitor.capRequestsSec"), align: "right" }),
    key: "requestRate",
    width: 90,
    align: "right" as const,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.requestRate - b.requestRate,
    render: (row: OperationMetrics) => row.requestRate.toFixed(2),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("telemetry.traces.monitor.colImpact"), caption: t("telemetry.traces.monitor.capErrorVolume") }),
    key: "impactScore",
    width: 120,
    sorter: (a: OperationMetrics, b: OperationMetrics) =>
      a.impactScore - b.impactScore,
    render: (row: OperationMetrics) => {
      return h("div", { class: "impact-cell" }, [
        h(NProgress, {
          type: "line",
          percentage: row.impactScore,
          status:
            row.impactScore > 70
              ? "error"
              : row.impactScore > 40
                ? "warning"
                : "success",
          showIndicator: false,
          height: 6,
          style: "width: 60px",
        }),
        h("span", { class: "impact-text" }, `${row.impactScore.toFixed(0)}`),
      ]);
    },
  },
  {
    title: t("telemetry.traces.action"),
    key: "actions",
    width: 100,
    fixed: "right" as const,
    align: "center" as const,
    render: (row: OperationMetrics) => {
      const existing = findRuleForTarget({
        service: row.service,
        operation: row.operation,
        signal: "duration",
      });
      return h(TfoTableActions, {
        actions: [
          {
            key: "view",
            icon: "magnify",
            label: t("telemetry.traces.monitor.viewOperation"),
          },
          {
            key: "create-alert",
            icon: existing ? "edit" : "notification",
            label: existing ? t("telemetry.traces.alerts.editAlert") : t("telemetry.traces.alerts.createAlert"),
          },
        ],
        onAction: (key: string) => {
          if (key === "view") handleViewOperation(row);
          else if (key === "create-alert") handleOperationAlert(row);
        },
      });
    },
  },
  ];
});

function handleServiceChange(value: string | null) {
  pagination.page = 1;
  emit("service-change", value);
}

function handleSpanKindChange(value: string) {
  pagination.page = 1;
  emit("span-kind-change", value ? (value as SpanKind) : null);
}

/** Apply / Refresh — re-emit the current service to force a metrics reload. */
function handleApply() {
  pagination.page = 1;
  emit("service-change", props.selectedService);
}
function handleRefresh() {
  emit("service-change", props.selectedService);
}
</script>

<template>
  <div class="trace-monitor-tab">
    <!-- Filters -->
    <TfoFilterSection :title="t('telemetry.traces.monitor.filters')" icon="filter">
      <template #actions>
        <div class="filter-buttons">
          <NButton type="primary" size="small" @click="handleApply">
            <template #icon><TfoIcon icon="carbon:checkmark" /></template>
            {{ t('common.apply') }}
          </NButton>
          <NButton ghost size="small" class="filter-btn-ghost" @click="handleRefresh">
            <template #icon><TfoIcon icon="carbon:renew" /></template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:cloud-services" />
            {{ t('telemetry.traces.fields.service') }}
          </label>
          <TfoSelect
            :value="selectedService"
            :options="serviceOptions"
            :placeholder="t('telemetry.traces.monitor.allServices')"
            size="small"
            class="filter-select"
            clearable
            filterable
            @update:value="handleServiceChange"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:categories" />
            {{ t('telemetry.traces.fields.kind') }}
          </label>
          <TfoSelect
            :value="selectedSpanKind || ''"
            :options="spanKindOptions"
            :placeholder="t('telemetry.traces.monitor.all')"
            size="small"
            class="filter-select"
            clearable
            @update:value="handleSpanKindChange"
          />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSpinner v-if="loading && monitorMetrics.length === 0" />

    <template v-else-if="monitorMetrics.length > 0 || operationMetrics.length > 0">
      <!-- RED Metrics Section -->
      <TfoSectionCard
        :title="t('telemetry.traces.monitor.redMetrics')"
        icon="carbon:chart-line"
        v-model:collapsed="sectionCollapsed"
      >
        <template #actions>
          <span class="tfo-badge is-info">{{ t('telemetry.traces.monitor.graphsCount', { n: 3 }) }}</span>
        </template>

        <div class="monitor-charts">
          <div class="monitor-charts__row">
            <TfoChartPanel
              :title="t('telemetry.traces.monitor.requestRate')"
              icon="carbon:chart-line"
              :option="requestRateOption"
              unit="req/s"
              widget-id="TRC10016"
              signal="traces"
              :description="t('telemetry.traces.monitor.requestRateDesc')"
              :loading="loading"
              :subtitle="t('telemetry.traces.monitor.requestRateSubtitle')"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              :title="t('telemetry.traces.monitor.errorRate')"
              icon="carbon:chart-line"
              :option="errorRateOption"
              unit="%"
              widget-id="TRC10015"
              signal="traces"
              :description="t('telemetry.traces.monitor.errorRateDesc')"
              :loading="loading"
              :subtitle="t('telemetry.traces.monitor.errorRateSubtitle')"
              show-query-bar
              :query-collapsed="true"
            />
          </div>
          <TfoChartPanel
            :title="t('telemetry.traces.monitor.latency')"
            icon="carbon:chart-line"
            :option="latencyOption"
            unit="ms"
            widget-id="TRC10014"
            signal="traces"
            :description="t('telemetry.traces.monitor.latencyDesc')"
            :loading="loading"
            :subtitle="t('telemetry.traces.monitor.latencySubtitle')"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- datatableId: TRC30002 — Trace Monitor Operations -->
      <TfoDataTable
        :title="t('telemetry.traces.monitor.operationsTitle')"
        :subtitle="t('telemetry.traces.monitor.operationsSubtitle')"
        icon="carbon:analytics"
        show-count
        :count-label="t('telemetry.traces.monitor.operationsCount')"
        :columns="operationsColumns"
        :data="operationMetrics"
        :row-key="(row: OperationMetrics) => `${row.service}-${row.operation}`"
        searchable
        :search-placeholder="t('telemetry.traces.monitor.searchOperations')"
        exportable
        export-filename="trace-operation-metrics"
        :scroll-x="1410"
        :pagination="pagination"
        striped
        class="traces-table"
      >
        <template
          v-if="operationMetrics.length === 0"
          #empty
        >
          <TfoEmptyState
            icon="carbon:analytics"
            :title="t('telemetry.traces.monitor.noOperations')"
            :body="t('telemetry.traces.monitor.noOperationsBody')"
          />
        </template>
      </TfoDataTable>
    </template>

    <TfoEmptyState
      v-else
      icon="analytics"
      :title="t('telemetry.traces.monitor.noMonitorData')"
      :body="t('telemetry.traces.monitor.noMonitorDataBody')"
    />

    <!-- Operation Detail Drawer -->
    <TraceOperationDetailDrawer
      v-model:show="showOperationDetail"
      :operation="selectedOperation"
    />

    <!-- Alert Rule Create/Edit Modal — queryTarget: "traces" -->
    <AlertRuleFormModal
      v-model:show="showAlertModal"
      :rule="editingAlertRule"
      :initial-name="editingAlertRule ? '' : alertInitialName"
      :initial-description="editingAlertRule ? '' : alertInitialDescription"
      :initial-query="editingAlertRule ? '' : alertInitialQuery"
      @save="handleModalSave"
    />
  </div>
</template>
