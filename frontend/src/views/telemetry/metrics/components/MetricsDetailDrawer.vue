<script setup lang="ts">
// MetricsDetailDrawer — right-side "Metric Detail" panel, same design as the
// Trace Span Detail drawer (TfoDetailPanel + stat cards + status banner +
// TfoKeyValueTable sections + raw JSON). Explains the selected metric using
// REAL catalog/metadata/label data (no mock — TELEMETRYFLOW_USE_MOCK=false).
import { computed, ref, watch, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { storeToRefs } from "pinia";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore, useInfraStore } from "@/store";
import { TfoIcon, TfoStatCard, TfoKeyValueColor, TfoVolumeBars, TfoBadge, TfoHexHostMap, TfoEmptyState, TfoSegmentedControl, TfoButton, TfoSectionLabel } from "@/platform";
import type { HexHost, HexHostBar, HexHostMeta, TfoSegmentOption, ColorKeyValueRow } from "@/platform";
import type { InfraVirtualMachine } from "@/types/agent";
import type { MetricRow } from "../useMetricsData";

interface Props {
  show: boolean;
  metric: MetricRow | null;
  /** Real label keys→values for the selected metric (from /metrics/labels). */
  labels?: Record<string, string[]>;
  /** All real metric names (for the Related Metrics list). */
  allMetrics?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  metric: null,
  labels: () => ({}),
  allMetrics: () => [],
});

const { t } = useI18n();

// Title split: live metric names arrive as long paths like
//   "telemetryflow-platform / pg.query:SELECT telemetryflow_db"
// Render the SHORT name (after ' / ', before ':') as the panel title and
// move the source prefix into the code-chip second line.
const shortMetricName = computed(() => {
  const raw = props.metric?.name ?? '';
  if (!raw) return t('telemetry.metrics.metricDetail');
  const afterSlash = raw.includes(' / ') ? raw.split(' / ').slice(1).join(' / ') : raw;
  return afterSlash.split(':')[0].trim() || raw;
});

const metricSource = computed(() => {
  const raw = props.metric?.name ?? '';
  return raw.includes(' / ') ? raw.split(' / ')[0].trim() : '';
});

// Title second line — source + the query expression this detail runs.
const detailQuery = computed(() =>
  props.metric?.name
    ? `FETCH metrics WHERE metric_name = '${props.metric.name}'`
    : '',
);

// Tag chips = real label keys for this metric.
const tagChips = computed(() => Object.keys(props.labels ?? {}));

// Ingest source derived deterministically from the metric name prefix (real
// mapping, no mock): e.g. system.* → hostmetrics, db.* → the DB engine.
const sourceLabel = computed(() => {
  const n = (props.metric?.name ?? "").toLowerCase();
  if (n.startsWith("system.") || n.startsWith("host")) return "OTLP · hostmetrics";
  if (n.startsWith("process.")) return "OTLP · process";
  if (n.startsWith("k8s.") || n.startsWith("container.")) return "OTLP · kubernetes";
  const dbSeg = n.match(/^db\.([a-z0-9_]+)\./);
  if (dbSeg) return `OTLP · ${dbSeg[1]}`;
  if (n.startsWith("http") || n.startsWith("rpc") || n.startsWith("trace")) return "OTLP · traces";
  return "OTLP";
});

// Metrics retention is a platform policy (TELEMETRY_METRICS_RETENTION_DAYS=90).
const retentionLabel = "90d";

// Related metrics: real metric names sharing this metric's top-level prefix.
const relatedMetrics = computed(() => {
  const name = props.metric?.name;
  if (!name) return [];
  const prefix = name.split(".").slice(0, 2).join(".");
  return props.allMetrics
    .filter((m) => m !== name && (m.startsWith(prefix + ".") || m.split(".")[0] === name.split(".")[0]))
    .slice(0, 5);
});

const emit = defineEmits<{
  "update:show": [value: boolean];
  "select-metric": [name: string];
}>();

const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.metric ?? {}) as unknown as Record<string, unknown>,
);

const trendUp = computed(() => {
  const d = props.metric?.trend ?? [];
  return d.length > 1 && d[d.length - 1] >= d[0];
});

// Compact numeric format for stat values so long floats (43.59769916693867)
// don't overflow the card: ≥1M → compact (12.3M), otherwise 1–3 decimals.
function fmtCompact(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
  return n.toLocaleString("en-US", { maximumFractionDigits: abs >= 100 ? 1 : 3 });
}
const lastValueDisplay = computed(() =>
  props.metric?.lastValue == null ? "—" : fmtCompact(props.metric.lastValue),
);

// ── Detail charts (split 50/50) ──────────────────────────────────────────────
// #1 Value summary: current value + window peak as clean KPI stat cards
// (human-readable + colorful), plus the % change across the window. All from
// the metric's REAL last value + trend histogram (no mock).
function humanValue(n: number, unit?: string): string {
  const u = (unit || "").trim();
  if (/^(bytes?|by|b)$/i.test(u)) return fmtBytes(n);
  const s = fmtCompact(n);
  if (!u) return s;
  if (u === "%") return `${s}%`;
  return `${s} ${u}`;
}
const currentValueFmt = computed(() =>
  props.metric?.lastValue == null ? "—" : humanValue(props.metric.lastValue, props.metric.unit),
);
// Trend min/max/avg/latest — matches the Uptime detail Response Time Trends cards.
const trendStats = computed(() => {
  const tr = props.metric?.trend ?? [];
  if (!tr.length) return null;
  return {
    min: Math.min(...tr),
    max: Math.max(...tr),
    avg: tr.reduce((s, n) => s + n, 0) / tr.length,
    latest: tr[tr.length - 1],
  };
});
const peakValueFmt = computed(() => {
  const t = (props.metric?.trend ?? []).filter((v) => Number.isFinite(v) && v > 0);
  if (!t.length) return "—";
  return humanValue(Math.max(...t), props.metric?.unit);
});
const valueDelta = computed<{ value: string; direction: "up" | "down" | "flat" } | undefined>(() => {
  const t = (props.metric?.trend ?? []).filter((v) => Number.isFinite(v));
  if (t.length < 2) return undefined;
  const first = t.find((v) => v > 0) ?? t[0];
  const last = t[t.length - 1];
  const direction = last > first ? "up" : last < first ? "down" : "flat";
  const pct = first ? ((last - first) / Math.abs(first)) * 100 : 0;
  return { value: `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`, direction };
});

// #2 Applied Resources honeycomb: the real resource hosts this metric is emitted
// from. Resource identifiers come from the metric's REAL labels (host/instance/
// node), matched to the real VM inventory so each hexagon's tooltip carries live
// CPU / Memory / Disk / Network In·Out (no mock — unmatched hosts show name only).
const infraStore = useInfraStore();
const { filteredVMs } = storeToRefs(infraStore);
const router = useRouter();
onMounted(() => {
  if (!filteredVMs.value?.length) void infraStore.fetchVirtualMachines();
});

// Clicking a hexagon opens that resource's monitoring page (Infra Host Map,
// with the host preselected).
function openResource(id: string) {
  infraStore.selectVM?.(id);
  emit("update:show", false);
  void router.push({ name: "MonitoringInfraHostMap", query: { host: id } });
}

const RESOURCE_ID_KEYS = [
  "host", "host.name", "hostname", "instance",
  "service.instance.id", "k8s.node.name", "k8s.node", "net.host.name",
];
function fmtBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), u.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${u[i]}`;
}
function vmStatus(s: string): HexHost["status"] {
  if (s === "running") return "healthy";
  if (s === "degraded") return "degraded";
  if (s === "stopped" || s === "terminated") return "down";
  return "unknown";
}
function vmStatusColor(s: string): string {
  if (s === "running") return "#22c55e";
  if (s === "degraded") return "#f59e0b";
  if (s === "stopped" || s === "terminated") return "#ef4444";
  return "#94a3b8";
}
// Applied-Resources honeycomb metric switcher (CPU / Memory / Storage). The
// selected metric drives the hex fill `value` + legend label; the tooltip still
// lists all metrics. All values are REAL VM-inventory percentages.
type AppliedMetric = "cpu" | "memory" | "storage";
const appliedMetric = ref<AppliedMetric>("cpu");
const APPLIED_METRIC_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "cpu", label: t("telemetry.metrics.cpu"), icon: "carbon:chip" },
  { value: "memory", label: t("telemetry.metrics.memory"), icon: "carbon:chart-histogram" },
  { value: "storage", label: t("telemetry.metrics.storage"), icon: "carbon:data-base" },
]);
const appliedMetricLabel = computed(
  () =>
    APPLIED_METRIC_OPTIONS.value.find((o) => o.value === appliedMetric.value)?.label ??
    t("telemetry.metrics.cpu"),
);
function vmMetricValue(vm: InfraVirtualMachine, metric: AppliedMetric): number {
  if (metric === "memory") return vm.memory?.usedPercent ?? 0;
  if (metric === "storage") return vm.disk?.usedPercent ?? 0;
  return vm.cpu?.usage ?? 0;
}

function fmtUptime(seconds: number): string {
  if (!seconds || seconds <= 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// vmToHex mirrors the Host Map / Agent Map honeycomb data model EXACTLY so the
// shared TfoHexHostMap renders the identical rich tooltip (status badge +
// CPU/Mem/Disk bars + metadata rows) here as on the full maps. Reuses the same
// i18n keys (monitoring.infra.metric.* + common.*) → one design, zero drift.
function vmToHex(vm: InfraVirtualMachine): HexHost {
  const cpu = vm.cpu?.usage ?? 0;
  const mem = vm.memory?.usedPercent ?? 0;
  const disk = vm.disk?.usedPercent ?? 0;
  const ip = vm.privateIp || vm.publicIp || "";

  const bars: HexHostBar[] = [
    { label: t("monitoring.infra.metric.cpu"), percent: cpu, value: `${cpu.toFixed(0)}%` },
    { label: t("monitoring.infra.metric.memory"), percent: mem, value: `${mem.toFixed(0)}%` },
    { label: t("monitoring.infra.metric.disk"), percent: disk, value: `${disk.toFixed(0)}%` },
  ];

  const meta: HexHostMeta[] = [
    {
      label: t("monitoring.infra.metric.networkIo"),
      value: `▲ ${fmtBytes(vm.network?.bytesIn ?? 0)}   ▼ ${fmtBytes(vm.network?.bytesOut ?? 0)}`,
      icon: "carbon:data-share",
    },
    ...(vm.k8s
      ? [{ label: t("monitoring.infra.metric.pods"), value: `${vm.k8s?.podsRunning ?? 0} / ${vm.k8s?.podsCapacity ?? 0}`, icon: "carbon:cube" }]
      : []),
    ...(vm.instanceType ? [{ label: t("common.instanceType"), value: vm.instanceType, icon: "carbon:virtual-machine" }] : []),
    ...(vm.os ? [{ label: t("common.os"), value: vm.os, icon: "carbon:application" }] : []),
    ...(ip ? [{ label: t("common.ipAddress"), value: ip, icon: "carbon:network-3" }] : []),
    ...(vm.uptime ? [{ label: t("common.uptime"), value: fmtUptime(vm.uptime), icon: "carbon:time" }] : []),
  ];

  return {
    id: vm.id,
    name: vm.name || vm.hostname || vm.id.slice(0, 8),
    status: vmStatus(vm.status),
    statusLabel: vm.status,
    value: vmMetricValue(vm, appliedMetric.value),
    subtitle: [vm.provider, vm.region].filter(Boolean).join(" · ") || undefined,
    bars,
    meta,
    // Legacy rows kept as a safety fallback (ignored when bars/meta present).
    metrics: [
      { label: t("telemetry.metrics.cpu"), value: `${cpu.toFixed(0)}%` },
      { label: t("telemetry.metrics.memory"), value: `${mem.toFixed(0)}%` },
      { label: t("telemetry.metrics.disk"), value: `${disk.toFixed(0)}%` },
      { label: t("telemetry.metrics.status"), value: vm.status, color: vmStatusColor(vm.status) },
    ],
  };
}
const appliedHosts = computed<HexHost[]>(() => {
  const vms = filteredVMs.value ?? [];
  if (!vms.length) return [];
  // If this metric DOES carry resource-id labels, scope the honeycomb to those
  // hosts; otherwise show the full monitored fleet (metrics come from these
  // resources). Either way the tooltip data is the REAL VM inventory.
  const l = props.labels ?? {};
  const ids = new Set<string>();
  for (const k of RESOURCE_ID_KEYS) {
    for (const v of l[k] ?? []) {
      const s = String(v).toLowerCase();
      ids.add(s);
      ids.add(s.split(":")[0]); // "host:port" → bare host
    }
  }
  const matches = (vm: InfraVirtualMachine) => {
    if (ids.size === 0) return true;
    return [vm.id, vm.name, vm.hostname, vm.privateIp, vm.publicIp]
      .filter(Boolean)
      .some((x) => ids.has(String(x).toLowerCase()));
  };
  const scoped = vms.filter(matches);
  return (scoped.length ? scoped : vms).map(vmToHex);
});

// Volume Trend x-axis window = the current global time range (the trend
// histogram spans exactly this window on the backend).
const appStore = useAppStore();
const trendWindow = computed(() => {
  const r = appStore.globalTimeRange;
  return { start: new Date(r.start).getTime(), end: new Date(r.end).getTime() };
});

const basicRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.metric) return [];
  return [
    { key: t("telemetry.metrics.metricLabel"), value: props.metric.name, icon: "carbon:chart-line", iconColor: "#6366f1", mono: true },
    { key: t("telemetry.metrics.type"), value: props.metric.type, icon: "carbon:types", iconColor: "#0ea5e9" },
    { key: t("telemetry.metrics.unit"), value: props.metric.unit, icon: "carbon:ruler", iconColor: "#14b8a6" },
    { key: t("telemetry.metrics.category"), value: props.metric.category, icon: "carbon:categories", iconColor: "#8b5cf6" },
  ];
});

const statsRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.metric) return [];
  const rows: ColorKeyValueRow[] = [
    {
      key: t("telemetry.metrics.series"),
      value: props.metric.cardinality == null ? "—" : props.metric.cardinality.toLocaleString("en-US"),
      icon: "carbon:data-series",
      iconColor: "#f59e0b",
      mono: true,
    },
    {
      key: t("telemetry.metrics.cardinality"),
      value: props.metric.cardinality == null ? "—" : props.metric.cardinality.toLocaleString("en-US"),
      icon: "carbon:chart-multitype",
      iconColor: "#06b6d4",
      mono: true,
    },
  ];
  if (props.metric.lastValue != null) {
    rows.push({ key: t("telemetry.metrics.lastValue"), value: fmtCompact(props.metric.lastValue), icon: "carbon:meter", iconColor: "#22c55e", mono: true });
  }
  return rows;
});

const metaRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.metric) return [];
  return [
    { key: t("telemetry.metrics.retention"), value: retentionLabel, icon: "carbon:calendar", iconColor: "#8b5cf6", mono: true },
    { key: t("telemetry.metrics.source"), value: sourceLabel.value, icon: "carbon:data-connected", iconColor: "#0ea5e9" },
  ];
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  const l = props.labels ?? {};
  return Object.entries(l).map(([k, v]) => ({
    key: k,
    value: (v ?? []).slice(0, 12).join(", ") + ((v?.length ?? 0) > 12 ? " …" : ""),
    icon: "carbon:tag",
    iconColor: "#14b8a6",
    mono: true,
  }));
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="shortMetricName"
    icon="chart-line"
  >
    <template #title-extra>
      <span :title="detailQuery">
        {{ metricSource ? `${metricSource} · ` : '' }}{{ detailQuery }}
      </span>
    </template>
    <template v-if="metric" #stats>
      <TfoStatCard size="small" icon="carbon:chart-line" accent="primary" :label="t('telemetry.metrics.type')" :value="metric.type.toUpperCase()" />
      <TfoStatCard size="small" icon="carbon:ruler" accent="info" :label="t('telemetry.metrics.unit')" :value="metric.unit" />
      <TfoStatCard size="small" icon="carbon:data-series" accent="warning" :label="t('telemetry.metrics.series')" :value="metric.cardinality == null ? '—' : metric.cardinality.toLocaleString('en-US')" />
      <TfoStatCard size="small" icon="carbon:meter" accent="success" :label="t('telemetry.metrics.last')" :value="lastValueDisplay" />
    </template>

    <template v-if="metric">
      <div class="log-detail">
        <!-- Status Banner -->
        <div class="status-banner info">
          <TfoIcon icon="carbon:chart-line" />
          <span><strong>{{ metric.name }}</strong> — {{ metric.type }}</span>
        </div>

        <!-- Trend sparkline -->
        <div v-if="(metric.trend?.length ?? 0) > 1" class="metric-detail-section">
          <TfoSectionLabel :label="t('telemetry.metrics.volumeTrend')" icon="carbon:chart-area" />
          <div
            class="detail-volume-bars"
            style="border: 1px solid var(--border); border-radius: 8px; padding: 14px 16px 20px; background: var(--n-card-color); overflow: visible"
          >
            <TfoVolumeBars
              :data="metric.trend"
              :color="trendUp ? '#22c55e' : '#ef4444'"
              :width="560"
              :height="120"
              :unit-label="metric.unit || 'count'"
              :value-label="t('telemetry.metrics.volumeTrend')"
              :axis-start-ms="trendWindow.start"
              :axis-end-ms="trendWindow.end"
              rich-tooltip
            />
          </div>
          <div v-if="trendStats" class="grid grid--stats" style="margin-top: 14px">
            <TfoStatCard size="small" icon="carbon:chart-minimum" accent="success" value-color="#22c55e" :label="t('telemetry.metrics.trendMin')" :value="humanValue(trendStats.min, metric.unit)" />
            <TfoStatCard size="small" icon="carbon:chart-maximum" accent="warning" value-color="#f59e0b" :label="t('telemetry.metrics.trendMax')" :value="humanValue(trendStats.max, metric.unit)" />
            <TfoStatCard size="small" icon="carbon:chart-average" accent="info" value-color="#3b82f6" :label="t('telemetry.metrics.trendAvg')" :value="humanValue(trendStats.avg, metric.unit)" />
            <TfoStatCard size="small" icon="carbon:time" accent="primary" value-color="#8b5cf6" :label="t('telemetry.metrics.trendLatest')" :value="humanValue(trendStats.latest, metric.unit)" />
          </div>
        </div>

        <!-- Value summary + Applied resources — split 50/50, equal max height -->
        <div class="grid grid--2">
          <div class="metric-detail-section" style="max-height: 300px; overflow: auto">
            <TfoSectionLabel :label="t('telemetry.metrics.valueSummary')" icon="carbon:meter-alt" />
            <div style="display: flex; flex-direction: column; gap: 8px">
              <TfoStatCard
                size="small"
                icon="carbon:meter-alt"
                accent="success"
                :label="t('telemetry.metrics.current')"
                :value="currentValueFmt"
                :delta="valueDelta"
                :delta-label="t('telemetry.metrics.vsWindowStart')"
              />
              <TfoStatCard
                size="small"
                icon="carbon:chart-maximum"
                accent="info"
                :label="t('telemetry.metrics.windowPeak')"
                :value="peakValueFmt"
              />
            </div>
          </div>

          <div
            class="metric-detail-section"
            style="max-height: 300px; display: flex; flex-direction: column"
          >
            <TfoSectionLabel :label="t('telemetry.metrics.appliedResources')" icon="carbon:hexagon-outline">
              <template #actions>
                <TfoSegmentedControl
                  v-if="appliedHosts.length"
                  v-model="appliedMetric"
                  :options="APPLIED_METRIC_OPTIONS"
                  size="small"
                />
              </template>
            </TfoSectionLabel>
            <div style="flex: 1; min-height: 0; overflow: auto">
              <TfoHexHostMap
                v-if="appliedHosts.length"
                :hosts="appliedHosts"
                :metric-label="appliedMetricLabel"
                :radius="46"
                :max-cols="3"
                grid-mode
                @host-click="openResource"
              />
              <TfoEmptyState
                v-else
                icon="carbon:hexagon-outline"
                :title="t('telemetry.metrics.noMonitoredResources')"
                :body="t('telemetry.metrics.noMonitoredResourcesDesc')"
              />
            </div>
          </div>
        </div>

        <TfoKeyValueColor :title="t('telemetry.metrics.basicInformation')" icon="carbon:information" :rows="basicRows" />
        <TfoKeyValueColor :title="t('telemetry.metrics.statistics')" icon="carbon:analytics" :rows="statsRows" />
        <TfoKeyValueColor :title="t('telemetry.metrics.metadata')" icon="carbon:catalog" :rows="metaRows" />

        <!-- Tags -->
        <div v-if="tagChips.length" class="metric-detail-section">
          <TfoSectionLabel :label="t('telemetry.metrics.tags')" icon="carbon:tag" />
          <div class="metric-tag-chips">
            <TfoBadge v-for="tag in tagChips" :key="tag">{{ tag }}</TfoBadge>
          </div>
        </div>

        <!-- Description -->
        <div class="metric-detail-section">
          <TfoSectionLabel :label="t('telemetry.metrics.description')" icon="carbon:document" />
          <div class="summary-box">{{ metric.description && metric.description !== "—" ? metric.description : t('telemetry.metrics.noDescription') }}</div>
        </div>

        <!-- Labels / Tags -->
        <TfoKeyValueColor
          v-if="labelRows.length"
          :title="t('telemetry.metrics.labelsTags')"
          icon="carbon:tag-group"
          :rows="labelRows"
        />

        <!-- Related Metrics -->
        <div v-if="relatedMetrics.length" class="metric-detail-section">
          <TfoSectionLabel :label="t('telemetry.metrics.relatedMetrics')" icon="carbon:chart-line-data" />
          <div class="metric-related-list">
            <button
              v-for="rm in relatedMetrics"
              :key="rm"
              type="button"
              class="metric-related-item"
              @click="emit('select-metric', rm)"
            >
              <TfoIcon icon="carbon:chart-line" :size="13" />
              <span>{{ rm }}</span>
            </button>
          </div>
        </div>

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('telemetry.metrics.rawMetricData')"
          :title="t('telemetry.metrics.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>

    <template #foot>
      <div class="drawer-footer">
        <TfoButton variant="ghost" size="sm" @click="layoutStore.toggleDetailPanel(false)">
          <template #icon-left><TfoIcon icon="carbon:close" /></template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>
