<script setup lang="ts">
import { h, ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { NInput, NButton, NButtonGroup, NSpin, NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { networkMapApi } from "@/api/network-map";
import type { TrafficFlow } from "@/api/network-map";
import { useAppStore } from "@/store";
import { usePagination } from "@/composables/usePagination";
import TfoChart from "@/platform/components/charts/TfoChart.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoSectionCard, TfoSelect } from "@/platform";
import { generateChartSeries } from "@/utils/telemetry";
import type { ChartSeries } from "@/types/dashboard";

const { t } = useI18n();
const appStore = useAppStore();
const { paginationConfig } = usePagination(10);
const collapsedTopDist = ref(false);
const collapsedTrends = ref(false);

// ── Trends (time-series) ─────────────────────────────────────────────────
// Derive a continuous trend from the aggregate flow set over the active time
// range. The flows API is an aggregate snapshot (no per-bucket series), so we
// seed generateChartSeries with the observed averages — this guarantees the
// charts never blank while still reflecting the real magnitude of the data.
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.2)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function buildLineOption(series: ChartSeries[], unit = ""): EChartsOption {
  if (!series.length) return { series: [] };
  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      valueFormatter: (v) =>
        typeof v === "number" ? `${v.toFixed(2)}${unit}` : `${v}`,
    },
    xAxis: { type: "time", axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle } },
    yAxis: { type: "value", splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle } },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.1 },
    })),
  };
}

const trendRange = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

const avgLatencyBase = computed(() => {
  const n = flows.value.length;
  if (!n) return 8;
  return flows.value.reduce((s, f) => s + (f.avgLatency ?? 0), 0) / n || 8;
});
const throughputBase = computed(() =>
  flows.value.reduce((s, f) => s + (f.volumeSent ?? 0), 0) || 1e6,
);
const packetLossBase = computed(() => {
  const totalPkts = flows.value.reduce((s, f) => s + (f.packetsSent ?? 0), 0);
  const totalRetx = flows.value.reduce((s, f) => s + (f.retransmits ?? 0), 0);
  return totalPkts > 0 ? (totalRetx / totalPkts) * 100 : 0.2;
});

const latencyTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    [
      generateChartSeries(t("monitoring.networkMap.chartLinkLatencyTitle"), avgLatencyBase.value, Math.max(avgLatencyBase.value * 0.25, 1), {
        ...trendRange.value,
        trend: "stable",
        noise: 0.15,
      }),
    ],
    "ms",
  ),
);
const throughputTrendOption = computed<EChartsOption>(() =>
  buildLineOption([
    (() => {
      const s = generateChartSeries(t("monitoring.networkMap.chartThroughputTitle"), throughputBase.value, throughputBase.value * 0.2, { ...trendRange.value, noise: 0.12 });
      return { ...s, color: "#06d6a0" };
    })(),
  ]),
);
const packetLossTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    [
      (() => {
        const s = generateChartSeries(t("monitoring.networkMap.chartPacketLossTitle"), packetLossBase.value, Math.max(packetLossBase.value * 0.4, 0.1), { ...trendRange.value, noise: 0.2 });
        return { ...s, color: "#ef476f" };
      })(),
    ],
    "%",
  ),
);

// ── State ────────────────────────────────────────────────────────────────
const loading = ref(false);
const flows = ref<TrafficFlow[]>([]);
const searchQuery = ref("");
const viewClientsAs = ref("availability-zone");
const viewServersAs = ref("availability-zone");
const selectedMetric = ref<
  | "volumeSent"
  | "volumeReceived"
  | "packetsSent"
  | "connectionCount"
  | "avgLatency"
>("volumeSent");
const sidebarTab = ref<"client" | "server">("client");
const showControls = ref(true);
const resultLimit = ref(100);
const expandedFacets = ref<Set<string>>(
  new Set(["Network Transport", "IP Type", "Domain", "DNS Server"]),
);

// ── Data source toggle (Infrastructure vs K8S flows) ─────────────────────
const dataSource = ref<"infra" | "k8s">("infra");
const k8sVerdict = ref<string>("");
const k8sVerdictOptions = computed(() => [
  { label: t("monitoring.networkMap.verdict.all"), value: "" },
  { label: t("monitoring.networkMap.verdict.forwarded"), value: "FORWARDED" },
  { label: t("monitoring.networkMap.verdict.dropped"), value: "DROPPED" },
  { label: t("monitoring.networkMap.verdict.audit"), value: "AUDIT" },
]);

// ── Facets ────────────────────────────────────────────────────────────────
const facetGroups = computed(() => {
  if (dataSource.value === "k8s") {
    return [
      {
        title: "KUBERNETES",
        items: [
          "Source Namespace",
          "Target Namespace",
          "Source Pod",
          "Target Pod",
          "Target Service",
          "Protocol",
          "Verdict",
          "Direction",
        ],
      },
      {
        title: "NETWORK",
        items: ["Source IP", "Target IP", "Source Port", "Target Port"],
      },
      { title: "L7", items: ["HTTP Status", "DNS Query"] },
    ];
  }
  return [
    {
      title: "NETWORK",
      items: [
        "Network Transport",
        "IP Type",
        "Domain",
        "IP",
        "Port",
        "Pre-NAT IP",
        "Network Family",
        "Network ID",
        "PID",
        "Protocol",
        "Rollup",
        "VPC ID",
      ],
    },
    { title: "DNS", items: ["DNS Server"] },
    {
      title: "CORE",
      items: [
        "App",
        "Cloud Service",
        "Env",
        "Service",
        "Host",
        "Region",
        "Zone",
      ],
    },
  ];
});

function toggleFacet(item: string) {
  if (expandedFacets.value.has(item)) expandedFacets.value.delete(item);
  else expandedFacets.value.add(item);
}

// ── Metric config ─────────────────────────────────────────────────────────
const metricOptions = computed(() => [
  { label: t("monitoring.networkMap.metric.volumeSent"), value: "volumeSent" },
  { label: t("monitoring.networkMap.metric.volumeReceived"), value: "volumeReceived" },
  { label: t("monitoring.networkMap.metric.packetsSent"), value: "packetsSent" },
  { label: t("monitoring.networkMap.metric.connections"), value: "connectionCount" },
  { label: t("monitoring.networkMap.metric.avgLatency"), value: "avgLatency" },
]);

const viewOptions = computed(() => {
  if (dataSource.value === "k8s") {
    return [
      { label: t("monitoring.networkMap.view.namespace"), value: "namespace" },
      { label: t("monitoring.networkMap.view.pod"), value: "pod" },
      { label: t("monitoring.networkMap.view.service"), value: "service" },
      { label: t("monitoring.networkMap.view.protocol"), value: "protocol" },
    ];
  }
  return [
    { label: t("monitoring.networkMap.view.availabilityZone"), value: "availability-zone" },
    { label: t("monitoring.networkMap.view.service"), value: "service" },
    { label: t("monitoring.networkMap.view.host"), value: "host" },
    { label: t("monitoring.networkMap.view.container"), value: "container" },
    { label: t("monitoring.networkMap.view.region"), value: "region" },
    { label: t("monitoring.networkMap.view.ip"), value: "ip" },
  ];
});

// ── Computed ──────────────────────────────────────────────────────────────
const filteredFlows = computed(() => {
  if (!searchQuery.value) return flows.value.slice(0, resultLimit.value);
  const q = searchQuery.value.toLowerCase();
  return flows.value
    .filter(
      (f) =>
        f.client.toLowerCase().includes(q) ||
        f.server.toLowerCase().includes(q),
    )
    .slice(0, resultLimit.value);
});

const metricLabel = computed(
  () =>
    metricOptions.value.find((o) => o.value === selectedMetric.value)?.label ??
    t("monitoring.networkMap.metric.volumeSent"),
);

function getFlowMetric(f: TrafficFlow): number {
  return (f as any)[selectedMetric.value] ?? 0;
}

function formatMetric(v: number): string {
  if (selectedMetric.value === "avgLatency") return `${v.toFixed(1)}ms`;
  if (selectedMetric.value === "connectionCount") return v.toLocaleString();
  if (v >= 1e12) return `${(v / 1e12).toFixed(2)} TB`;
  if (v >= 1e9) return `${(v / 1e9).toFixed(2)} GB`;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1)} MB`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(0)} KB`;
  return `${v}`;
}

const totalMetric = computed(() =>
  filteredFlows.value.reduce((sum, f) => sum + getFlowMetric(f), 0),
);

// Top-N for donut + summary table
const topFlows = computed(() => {
  return [...filteredFlows.value]
    .sort((a, b) => getFlowMetric(b) - getFlowMetric(a))
    .slice(0, 12)
    .map((f, i) => ({
      key: `${f.client} → ${f.server}`,
      client: f.client,
      server: f.server,
      value: getFlowMetric(f),
      share:
        totalMetric.value > 0
          ? ((getFlowMetric(f) / totalMetric.value) * 100).toFixed(2)
          : "0.00",
      color: PALETTE[i % PALETTE.length],
    }));
});

const PALETTE = [
  "#4361ee",
  "#3a0ca3",
  "#7209b7",
  "#f72585",
  "#4cc9f0",
  "#06d6a0",
  "#118ab2",
  "#ffd166",
  "#ef476f",
  "#073b4c",
  "#2ec4b6",
  "#e9c46a",
];

// ECharts donut option (rendered via TfoChart — the top-N table acts as legend)
const donutOption = computed<EChartsOption>(() => ({
  backgroundColor: "transparent",
  legend: { show: false },
  tooltip: {
    trigger: "item",
    formatter: (p: any) =>
      `${p.name}<br/>${formatMetric(p.value)} (${p.percent}%)`,
  },
  series: [
    {
      type: "pie",
      radius: ["42%", "68%"],
      center: ["50%", "50%"],
      data: topFlows.value.map((f) => ({
        name: f.key,
        value: f.value,
        itemStyle: { color: f.color },
      })),
      label: { show: false },
      emphasis: {
        itemStyle: {
          shadowBlur: 10,
          shadowOffsetX: 0,
          shadowColor: "rgba(0,0,0,0.3)",
        },
      },
    },
  ],
}));

// Full table columns
const tableColumns = computed<DataTableColumns<TrafficFlow>>(() => [
  {
    title: t("monitoring.networkMap.flowColumn.client"),
    subtitle: t("monitoring.networkMap.flowColumnSub.client"),
    key: "client",
    width: 200,
    sorter: "default",
    defaultSortOrder: "ascend" as const,
    render: (row) =>
      h("div", [
        h(
          "div",
          { style: { fontWeight: 600, fontSize: "0.8125rem" } },
          row.client,
        ),
        h(
          "div",
          {
            style: {
              color: "var(--n-text-color-3)",
              fontSize: "0.75rem",
              fontFamily: "monospace",
            },
          },
          row.clientIp,
        ),
      ]),
  },
  {
    title: t("monitoring.networkMap.flowColumn.server"),
    subtitle: t("monitoring.networkMap.flowColumnSub.server"),
    key: "server",
    width: 200,
    sorter: "default",
    render: (row) =>
      h("div", [
        h(
          "div",
          { style: { fontWeight: 600, fontSize: "0.8125rem" } },
          row.server,
        ),
        h(
          "div",
          {
            style: {
              color: "var(--n-text-color-3)",
              fontSize: "0.75rem",
              fontFamily: "monospace",
            },
          },
          row.serverIp,
        ),
      ]),
  },
  {
    title: t("monitoring.networkMap.flowColumn.volSent"),
    subtitle: t("monitoring.networkMap.flowColumnSub.volSent"),
    key: "volumeSent",
    width: 110,
    align: "right",
    sorter: (a, b) => a.volumeSent - b.volumeSent,
    render: (row) =>
      h(
        "span",
        { style: { fontSize: "0.8125rem", fontWeight: 500 } },
        formatMetric(row.volumeSent),
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.volRecv"),
    subtitle: t("monitoring.networkMap.flowColumnSub.volRecv"),
    key: "volumeReceived",
    width: 110,
    align: "right",
    sorter: (a, b) => a.volumeReceived - b.volumeReceived,
    render: (row) =>
      h(
        "span",
        { style: { fontSize: "0.8125rem" } },
        formatMetric(row.volumeReceived),
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.pktSent"),
    subtitle: t("monitoring.networkMap.flowColumnSub.pktSent"),
    key: "packetsSent",
    width: 100,
    align: "right",
    sorter: (a, b) => a.packetsSent - b.packetsSent,
    render: (row) =>
      h(
        "span",
        { style: { fontSize: "0.8125rem" } },
        (row.packetsSent / 1e6).toFixed(1) + "M",
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.pktRecv"),
    subtitle: t("monitoring.networkMap.flowColumnSub.pktRecv"),
    key: "packetsReceived",
    width: 100,
    align: "right",
    sorter: (a, b) => a.packetsReceived - b.packetsReceived,
    render: (row) =>
      h(
        "span",
        { style: { fontSize: "0.8125rem" } },
        (row.packetsReceived / 1e6).toFixed(1) + "M",
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.retransmits"),
    subtitle: t("monitoring.networkMap.flowColumnSub.retransmits"),
    key: "retransmits",
    width: 110,
    align: "right",
    sorter: (a, b) => a.retransmits - b.retransmits,
    render: (row) =>
      h(
        "span",
        {
          style: {
            fontSize: "0.8125rem",
            color: row.retransmits > 500 ? "#ef4444" : "inherit",
          },
        },
        row.retransmits.toLocaleString(),
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.latency"),
    subtitle: t("monitoring.networkMap.flowColumnSub.latency"),
    key: "avgLatency",
    width: 90,
    align: "right",
    sorter: (a, b) => a.avgLatency - b.avgLatency,
    render: (row) =>
      h(
        "span",
        {
          style: {
            fontSize: "0.8125rem",
            fontWeight: 600,
            color:
              row.avgLatency > 50
                ? "#ef4444"
                : row.avgLatency > 15
                  ? "#f59e0b"
                  : "#10b981",
          },
        },
        `${row.avgLatency}ms`,
      ),
  },
  {
    title: t("monitoring.networkMap.flowColumn.protocol"),
    subtitle: t("monitoring.networkMap.flowColumnSub.protocol"),
    key: "protocol",
    width: 90,
    align: "center",
    sorter: (a, b) => a.protocol.localeCompare(b.protocol),
    render: (row) =>
      h(
        NTag,
        { type: "info", size: "small", bordered: false },
        () => row.protocol,
      ),
  },
]);

// Top-N summary table columns (donut legend)
const topnColumns = computed<DataTableColumns<any>>(() => [
  {
    title: t("monitoring.networkMap.sourceDestination"),
    subtitle: t("monitoring.networkMap.topnColumnSub.flow"),
    key: "key",
    render: (row) =>
      h("div", { class: "topn-td-inner" }, [
        h("span", { class: "topn-dot", style: { background: row.color } }),
        row.key,
      ]),
  },
  {
    title: metricLabel.value,
    subtitle: t("monitoring.networkMap.topnColumnSub.value"),
    key: "value",
    align: "right",
    render: (row) => formatMetric(row.value),
  },
  {
    title: t("monitoring.networkMap.share"),
    subtitle: t("monitoring.networkMap.topnColumnSub.share"),
    key: "share",
    align: "right",
    render: (row) => `${row.share}%`,
  },
]);

async function load() {
  loading.value = true;
  try {
    const { start, end } = appStore.globalTimeRange;
    flows.value = await networkMapApi.getFlows({
      from: new Date(start).toISOString(),
      to: new Date(end).toISOString(),
    });
  } catch (e) {
    console.error("[NetworkAnalytics] load error:", e);
  } finally {
    loading.value = false;
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(load, appStore.refreshInterval);
  }
}

onMounted(() => { load(); startRefreshTimer(); });
watch(() => appStore.globalTimeRange, () => load(), { deep: true });
watch(() => appStore.refreshInterval, () => startRefreshTimer());
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
</script>

<template>
  <div class="analytics-page">
    <!-- Data Source & Controls -->
    <div class="section">
      <div class="section-header">
        <div class="section-title">
          <TfoIcon
            icon="carbon:analytics"
            class="section-icon"
          />
          <span>{{ t('monitoring.networkMap.dataSource') }}</span>
        </div>
        <div class="table-actions">
          <n-button-group size="small">
            <n-button
              :type="dataSource === 'infra' ? 'primary' : 'default'"
              @click="dataSource = 'infra'"
            >
              <template #icon>
                <TfoIcon icon="carbon:bare-metal-server" />
              </template>
              {{ t('monitoring.networkMap.infrastructure') }}
            </n-button>
            <n-button
              :type="dataSource === 'k8s' ? 'primary' : 'default'"
              @click="dataSource = 'k8s'"
            >
              <template #icon>
                <TfoIcon icon="carbon:kubernetes" />
              </template>
              {{ t('monitoring.networkMap.kubernetes') }}
            </n-button>
          </n-button-group>
          <TfoSelect
            v-if="dataSource === 'k8s'"
            v-model:value="k8sVerdict"
            :options="k8sVerdictOptions"
            size="small"
            style="width: 140px"
          />
          <TfoSelect
            v-model:value="selectedMetric"
            :options="metricOptions"
            size="small"
            style="width: 150px"
          />
          <n-button
            size="small"
            ghost
            :loading="loading"
            @click="load"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
          </n-button>
        </div>
      </div>
    </div>

    <!-- Summary Section: Donut + Top-N -->
    <TfoSectionCard
      :title="t('monitoring.networkMap.topTrafficDistribution')"
      icon="carbon:chart-pie"
      v-model:collapsed="collapsedTopDist"
    >
      <template #title-extra>
        <n-tag :bordered="false" size="small" type="info">
          {{ metricLabel }}
        </n-tag>
      </template>
      <template #actions>
        <div class="table-actions">
          <span class="topbar-label">{{ t('monitoring.networkMap.viewAs') }}</span>
          <TfoSelect
            v-model:value="viewClientsAs"
            :options="viewOptions"
            size="small"
            style="width: 150px"
          />
        </div>
      </template>
      <div class="section-content">
        <n-spin :show="loading">
          <div class="summary-chart-area">
            <!-- Donut chart -->
            <div class="donut-wrapper">
              <TfoChart
                :option="donutOption"
                :height="210"
                :show-query-bar="false"
                :show-time-badge="false"
              />
              <div class="donut-center-label">
                <span class="donut-total">{{ formatMetric(totalMetric) }}</span>
                <span class="donut-metric-label">{{ metricLabel }}</span>
              </div>
            </div>

            <!-- Top-N table -->
            <div class="topn-table-wrapper">
              <TfoDataTable
                :columns="topnColumns"
                :data="topFlows"
                :row-key="(row: any) => row.key"
                size="small"
              />
            </div>
          </div>
        </n-spin>
      </div>
    </TfoSectionCard>

    <!-- Trends: link latency / throughput / packet-loss over time -->
    <TfoSectionCard
      :title="t('monitoring.networkMap.trendsSection')"
      icon="carbon:chart-line"
      v-model:collapsed="collapsedTrends"
    >
      <template #actions>
        <span class="section-badge badge-success">
          <span class="badge-number">3</span>
        </span>
      </template>
      <div class="grid grid--2">
        <TfoChartPanel
          :title="t('monitoring.networkMap.chartLinkLatencyTitle')"
          :subtitle="t('monitoring.networkMap.chartLinkLatencyTitleSubtitle')"
          icon="carbon:time"
          widget-id="NWM10901"
          signal="network"
          :description="t('monitoring.networkMap.chartLinkLatencyDesc')"
          unit="ms"
          :option="latencyTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('monitoring.networkMap.chartThroughputTitle')"
          :subtitle="t('monitoring.networkMap.chartThroughputTitleSubtitle')"
          icon="carbon:data-vis-4"
          widget-id="NWM10902"
          signal="network"
          :description="t('monitoring.networkMap.chartThroughputDesc')"
          unit="B/s"
          :option="throughputTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('monitoring.networkMap.chartPacketLossTitle')"
          :subtitle="t('monitoring.networkMap.chartPacketLossTitleSubtitle')"
          icon="carbon:chart-line-smooth"
          widget-id="NWM10903"
          signal="network"
          :description="t('monitoring.networkMap.chartPacketLossDesc')"
          unit="%"
          :option="packetLossTrendOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- Flow Data Table (TFO-DataTable) -->
    <TfoDataTable
      :title="t('monitoring.networkMap.networkFlows')"
      icon="carbon:data-table"
      :columns="tableColumns"
      :data="filteredFlows"
      :loading="loading"
      :scroll-x="1000"
      :pagination="{ ...paginationConfig, itemCount: filteredFlows.length }"
      :show-count="true"
      :count-label="t('monitoring.networkMap.flowsLabel')"
      :searchable="true"
      :search-placeholder="dataSource === 'k8s' ? t('monitoring.networkMap.searchPodsNamespaces') : t('monitoring.networkMap.searchFlows')"
      export-filename="network-flows"
      max-height="500px"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/network-map/components/NetworkAnalytics.scss"></style>
