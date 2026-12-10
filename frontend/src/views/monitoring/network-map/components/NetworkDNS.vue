<script setup lang="ts">
import { h, ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTag, NButton } from "naive-ui";
import { TfoSelect, timeCell, TfoSectionCard } from "@/platform";
import type { DataTableColumns } from "naive-ui";
import type { EChartsOption } from "echarts";
import { networkMapApi } from "@/api/network-map";
import type {
  DnsRecord,
  DnsQueryType,
  DnsResponseCode,
} from "@/api/network-map";
import { useAppStore } from "@/store";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";

const { t } = useI18n();
const appStore = useAppStore();
const collapsedTrends = ref(false);

const loading = ref(false);
const records = ref<DnsRecord[]>([]);
const searchQuery = ref("");
const filterType = ref<DnsQueryType | null>(null);
const filterCode = ref<DnsResponseCode | null>(null);
// K8S CoreDNS filters
const filterNamespace = ref<string | null>(null);
const showK8sOnly = ref(false);

const filtered = computed(() => {
  let r = records.value;
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    r = r.filter(
      (rec) =>
        rec.query.toLowerCase().includes(q) ||
        rec.client.toLowerCase().includes(q),
    );
  }
  if (filterType.value)
    r = r.filter((rec) => rec.queryType === filterType.value);
  if (filterCode.value)
    r = r.filter((rec) => rec.responseCode === filterCode.value);
  // K8S CoreDNS: filter by .svc.cluster.local domain pattern
  if (showK8sOnly.value) {
    r = r.filter(
      (rec) =>
        rec.query.includes(".svc.cluster.local") ||
        rec.query.includes(".pod.cluster.local"),
    );
  }
  if (filterNamespace.value) {
    r = r.filter((rec) => rec.query.includes(`.${filterNamespace.value}.svc.`));
  }
  return r;
});

// Extract unique namespaces from K8S DNS queries (.namespace.svc.cluster.local)
const k8sNamespaces = computed(() => {
  const ns = new Set<string>();
  for (const rec of records.value) {
    const m = rec.query.match(/\.([^.]+)\.svc\.cluster\.local/);
    if (m) ns.add(m[1]);
  }
  return Array.from(ns)
    .sort()
    .map((n) => ({ label: n, value: n }));
});

// ── Trends (time-series) ─────────────────────────────────────────────────
// Bucket the filtered DNS records over the active time range into ~30 slots to
// derive REAL query-rate (count/bucket) and average-resolution-latency series.
// Falls back to a flat line seeded from the aggregate so it never blanks.
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.2)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };
const BUCKETS = 30;

const dnsBuckets = computed(() => {
  const start = appStore.globalTimeRange.start;
  const end = appStore.globalTimeRange.end;
  const span = Math.max(end - start, 1);
  const width = span / BUCKETS;
  const counts = new Array(BUCKETS).fill(0);
  const latSum = new Array(BUCKETS).fill(0);
  for (const rec of filtered.value) {
    const ts = new Date(rec.timestamp).getTime();
    if (isNaN(ts) || ts < start || ts > end) continue;
    const idx = Math.min(BUCKETS - 1, Math.floor((ts - start) / width));
    counts[idx] += 1;
    latSum[idx] += rec.latency ?? 0;
  }
  const rate: Array<[number, number]> = [];
  const latency: Array<[number, number]> = [];
  for (let i = 0; i < BUCKETS; i++) {
    const bucketTs = Math.round(start + width * (i + 0.5));
    rate.push([bucketTs, counts[i]]);
    latency.push([bucketTs, counts[i] > 0 ? latSum[i] / counts[i] : 0]);
  }
  return { rate, latency };
});

function buildLineOption(name: string, data: Array<[number, number]>, color: string, unit = ""): EChartsOption {
  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "axis",
      valueFormatter: (v) => (typeof v === "number" ? `${v.toFixed(2)}${unit}` : `${v}`),
    },
    xAxis: { type: "time", axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle } },
    yAxis: { type: "value", splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle } },
    series: [
      {
        name,
        type: "line",
        smooth: true,
        showSymbol: false,
        data,
        color,
        lineStyle: { width: 2 },
        areaStyle: { opacity: 0.1 },
      },
    ],
  };
}

const dnsLatencyOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.networkMap.chartDnsLatencyTitle"), dnsBuckets.value.latency, "#4361ee", "ms"),
);
const dnsQueryRateOption = computed<EChartsOption>(() =>
  buildLineOption(t("monitoring.networkMap.chartDnsQueryRateTitle"), dnsBuckets.value.rate, "#06d6a0"),
);

const pagination = {
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
  prefix: ({ itemCount }: { itemCount: number | undefined }) =>
    t("monitoring.networkMap.total", { n: itemCount ?? 0 }),
};

const typeOptions = [
  { label: "A", value: "A" },
  { label: "AAAA", value: "AAAA" },
  { label: "CNAME", value: "CNAME" },
  { label: "MX", value: "MX" },
  { label: "TXT", value: "TXT" },
  { label: "PTR", value: "PTR" },
  { label: "SRV", value: "SRV" },
];

const codeOptions = [
  { label: "NOERROR", value: "NOERROR" },
  { label: "NXDOMAIN", value: "NXDOMAIN" },
  { label: "SERVFAIL", value: "SERVFAIL" },
  { label: "REFUSED", value: "REFUSED" },
];

const codeTagType = (
  code: DnsResponseCode,
): "success" | "error" | "warning" | "default" => {
  if (code === "NOERROR") return "success";
  if (code === "NXDOMAIN") return "warning";
  if (code === "SERVFAIL") return "error";
  return "default";
};

const columns = computed<DataTableColumns<DnsRecord>>(() => [
  {
    title: t("monitoring.networkMap.dnsColumn.time"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.time"),
    key: "timestamp",
    width: 175,
    sorter: (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    defaultSortOrder: "descend",
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: t("monitoring.networkMap.dnsColumn.client"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.client"),
    key: "client",
    width: 220,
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
    title: t("monitoring.networkMap.dnsColumn.dnsServer"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.dnsServer"),
    key: "server",
    width: 220,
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
    title: t("monitoring.networkMap.dnsColumn.query"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.query"),
    key: "query",
    ellipsis: { tooltip: true },
    render: (row) => h("code", { style: { fontSize: "0.8125rem" } }, row.query),
  },
  {
    title: t("monitoring.networkMap.dnsColumn.type"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.type"),
    key: "queryType",
    width: 120,
    align: "center",
    render: (row) =>
      h(
        NTag,
        { type: "info", size: "small", bordered: false },
        () => row.queryType,
      ),
  },
  {
    title: t("monitoring.networkMap.dnsColumn.response"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.response"),
    key: "responseCode",
    width: 120,
    align: "center",
    render: (row) =>
      h(
        NTag,
        { type: codeTagType(row.responseCode), size: "small", bordered: false },
        () => row.responseCode,
      ),
  },
  {
    title: t("monitoring.networkMap.dnsColumn.latency"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.latency"),
    key: "latency",
    width: 120,
    align: "right",
    sorter: (a, b) => a.latency - b.latency,
    render: (row) =>
      h(
        "span",
        {
          style: {
            color:
              row.latency > 100
                ? "#ef4444"
                : row.latency > 20
                  ? "#f59e0b"
                  : "#10b981",
            fontWeight: 600,
            fontSize: "0.8125rem",
          },
        },
        row.latency >= 1000
          ? `${(row.latency / 1000).toFixed(1)}s`
          : `${row.latency}ms`,
      ),
  },
  {
    title: t("monitoring.networkMap.dnsColumn.answers"),
    subtitle: t("monitoring.networkMap.dnsColumnSub.answers"),
    key: "answers",
    width: 120,
    align: "center",
    sorter: (a, b) => a.answers - b.answers,
  },
]);

async function load() {
  loading.value = true;
  try {
    const { start, end } = appStore.globalTimeRange;
    records.value = await networkMapApi.getDns({
      from: new Date(start).toISOString(),
      to: new Date(end).toISOString(),
    });
  } catch (e) {
    console.error("[NetworkDNS] load error:", e);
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
  <div class="dns-page">
    <!-- Trends: resolution latency + query rate over time -->
    <TfoSectionCard
      :title="t('monitoring.networkMap.trendsSection')"
      icon="carbon:chart-line"
      v-model:collapsed="collapsedTrends"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          :title="t('monitoring.networkMap.chartDnsLatencyTitle')"
          :subtitle="t('monitoring.networkMap.chartDnsLatencyTitleSubtitle')"
          icon="carbon:time"
          widget-id="NWM10911"
          signal="network"
          :description="t('monitoring.networkMap.chartDnsLatencyDesc')"
          unit="ms"
          :option="dnsLatencyOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('monitoring.networkMap.chartDnsQueryRateTitle')"
          :subtitle="t('monitoring.networkMap.chartDnsQueryRateTitleSubtitle')"
          icon="carbon:activity"
          widget-id="NWM10912"
          signal="network"
          :description="t('monitoring.networkMap.chartDnsQueryRateDesc')"
          unit="q/s"
          :option="dnsQueryRateOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- DNS Table -->
    <TfoDataTable
      :title="t('monitoring.networkMap.dnsQueries')"
      icon="carbon:cloud"
      :columns="columns"
      :data="filtered"
      :loading="loading"
      :scroll-x="1100"
      :pagination="pagination"
      :show-count="true"
      :count-label="t('monitoring.networkMap.queriesLabel')"
      :searchable="true"
      :search-placeholder="t('monitoring.networkMap.searchQueries')"
      export-filename="dns-queries"
      max-height="calc(100vh - 320px)"
    >
      <template #header-extra-left>
        <TfoSelect
          v-model:value="filterType"
          :options="typeOptions"
          :placeholder="t('monitoring.networkMap.dnsColumn.type')"
          size="small"
          clearable
          style="width: 100px"
        />
        <TfoSelect
          v-model:value="filterCode"
          :options="codeOptions"
          :placeholder="t('monitoring.networkMap.dnsColumn.response')"
          size="small"
          clearable
          style="width: 130px"
        />
        <n-button
          size="small"
          :type="showK8sOnly ? 'primary' : 'default'"
          ghost
          @click="showK8sOnly = !showK8sOnly"
        >
          <template #icon>
            <TfoIcon icon="carbon:kubernetes" />
          </template>
          {{ t('monitoring.networkMap.k8s') }}
        </n-button>
        <TfoSelect
          v-if="showK8sOnly"
          v-model:value="filterNamespace"
          :options="k8sNamespaces"
          :placeholder="t('monitoring.networkMap.namespace')"
          size="small"
          clearable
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
      </template>
    </TfoDataTable>
  </div>
</template>
