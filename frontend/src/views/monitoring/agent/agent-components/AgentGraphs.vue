<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { EChartsOption } from "echarts";
import type { AgentInfo } from "@/types/agent";
import type { AgentHealthCheck } from "@/api";
import { agentsApi } from "@/api";
import { config } from "@/config";
import { generateChartSeries } from "@/utils/telemetry";
import { AGENT_COLORS } from "@/utils";
import { useAgentStore, useAppStore } from "@/store";
import type { ChartSeries } from "@/types/dashboard";

interface Props {
  /** When set, all graphs filter to this agent's series only. */
  agent?: AgentInfo | null;
}

const props = defineProps<Props>();
const { t } = useI18n();
const agentStore = useAgentStore();
const appStore = useAppStore();

const mockTimeOpts = computed(() => ({ start: appStore.globalTimeRange.start, end: appStore.globalTimeRange.end }));

// ─── Color palettes ───────────────────────────────────────────────────────────

/** Distinct color per metric type for single-agent mode. */
const MC = {
  cpu: "#3b82f6", // blue
  cpuUtil: "#6366f1", // indigo
  memory: "#06b6d4", // cyan
  memoryUtil: "#5a34a8", // teal
  disk: "#f59e0b", // amber
  diskUtil: "#f97316", // orange
  network: "#22c55e", // green
  networkUtil: "#10b981", // emerald
} as const;

// ─── Health checks (real mode) ────────────────────────────────────────────────

const healthChecks = ref<AgentHealthCheck[]>([]);
const allAgentsHealth = ref<Map<string, AgentHealthCheck[]>>(new Map());
const loading = ref(false);

// Bumped by the auto-refresh timer; included in the fetch watchers below so each
// tick re-runs the existing fetch logic without duplicating it.
const refreshTick = ref(0);

// Single-agent filtered mode (re-fetches when time range changes or on refresh tick)
watch(
  () => [props.agent?.id, appStore.globalTimeRange.start, appStore.globalTimeRange.end, refreshTick.value] as const,
  async ([id]) => {
    if (!id || config.useMock) {
      healthChecks.value = [];
      return;
    }
    loading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await agentsApi.getAgentHealth(id, { from, to, limit: config.limitDataMax });
      healthChecks.value = result.checks;
    } catch {
      healthChecks.value = [];
    } finally {
      loading.value = false;
    }
  },
  { immediate: true },
);

// All-agents non-filtered mode: fetch health for each visible agent (re-fetches when time range changes or on refresh tick)
watch(
  () => [
    !props.agent && !config.useMock
      ? agentStore.filteredAgents.slice(0, 10).map((a) => a.id)
      : null,
    appStore.globalTimeRange.start,
    appStore.globalTimeRange.end,
    refreshTick.value,
  ] as const,
  async ([ids]) => {
    if (!ids || ids.length === 0) {
      allAgentsHealth.value = new Map();
      return;
    }
    loading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const results = await Promise.allSettled(
        ids.map(async (id) => {
          const result = await agentsApi.getAgentHealth(id, { from, to, limit: config.limitDataMax });
          return [id, result.checks] as [string, AgentHealthCheck[]];
        }),
      );
      const map = new Map<string, AgentHealthCheck[]>();
      for (const r of results) {
        if (r.status === "fulfilled") map.set(r.value[0], r.value[1]);
      }
      allAgentsHealth.value = map;
    } catch {
      allAgentsHealth.value = new Map();
    } finally {
      loading.value = false;
    }
  },
  { immediate: true, deep: true },
);

// Auto-refresh timer driven by the global refresh interval — bumps refreshTick so
// the fetch watchers above re-run on each tick.
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      refreshTick.value++;
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.refreshInterval, () => startRefreshTimer());

// ─── Helpers ──────────────────────────────────────────────────────────────────

function extractMetric(
  check: AgentHealthCheck,
  nested: (m: any) => number | undefined,
  flat: (si: any) => number | undefined,
): number | undefined {
  const m = check.metrics as any;
  if (!m) return undefined;
  const v = nested(m);
  if (v != null) return v;
  const si = m.systemInfo || m.system_info;
  return si ? flat(si) : undefined;
}

function buildPoints(
  checks: AgentHealthCheck[],
  nested: (m: any) => number | undefined,
  flat: (si: any) => number | undefined,
): [number, number][] {
  const pts: [number, number][] = [];
  for (const c of [...checks].reverse()) {
    const ts = new Date(c.checkedAt).getTime();
    const v = extractMetric(c, nested, flat);
    if (v != null) pts.push([ts, v]);
  }
  return pts;
}

const collapsed = ref(false);
const isFiltered = computed(() => !!props.agent);
const agentName = computed(() => props.agent?.name ?? t("monitoring.agent.agentFallback"));

/**
 * Build override series for a single numeric metric.
 *
 * - filtered + mock  → one series from snapshot via generateChartSeries
 * - filtered + real  → one series from health check history
 * - all (any mode)   → N series from store snapshots; always returns data so
 *                      RegistryGraphPanel never falls into autoRun=false + empty state
 */
function buildSeries(
  color: string,
  nested: (m: any) => number | undefined,
  flat: (si: any) => number | undefined,
  snapshot: (ag: AgentInfo) => number,
  jitter = 0.15,
): ChartSeries[] | undefined {
  if (isFiltered.value && props.agent) {
    const label = `${props.agent.name} (${props.agent.id.slice(0, 8)})`;
    if (config.useMock) {
      const base = snapshot(props.agent);
      return [{ ...generateChartSeries(label, base, base * jitter, mockTimeOpts.value), color }];
    }
    const data = buildPoints(healthChecks.value, nested, flat);
    return [{ name: label, data, color }];
  }
  const agents = agentStore.filteredAgents.slice(0, 10);
  if (agents.length === 0) return undefined;
  if (config.useMock) {
    return agents.map((ag, i) => ({
      ...generateChartSeries(
        `${ag.name} (${ag.id.slice(0, 8)})`,
        snapshot(ag),
        snapshot(ag) * jitter,
        mockTimeOpts.value,
      ),
      color: AGENT_COLORS[i % AGENT_COLORS.length],
    }));
  }
  // Real: use fetched health checks for each agent
  return agents.map((ag, i) => {
    const checks = allAgentsHealth.value.get(ag.id) ?? [];
    const data = buildPoints(checks, nested, flat);
    return {
      name: `${ag.name} (${ag.id.slice(0, 8)})`,
      data,
      color: AGENT_COLORS[i % AGENT_COLORS.length],
    };
  });
}

// ─── 8 metric series computeds ───────────────────────────────────────────────

/** cpu.usage (%) × cores → vCPU, ceil to 2 decimal places */
function toVCPU(usagePct: number, cores: number): number {
  return Math.ceil(((usagePct * cores) / 100) * 100) / 100;
}

/** CPU Usage in vCPU (not %) */
const cpuSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.agent) {
    const label = `${props.agent.name} (${props.agent.id.slice(0, 8)})`;
    if (config.useMock) {
      const base = toVCPU(
        props.agent.metrics?.cpu?.usage ?? 0,
        props.agent.metrics?.cpu?.cores ?? 1,
      );
      return [
        { ...generateChartSeries(label, base, base * 0.15, mockTimeOpts.value), color: MC.cpu },
      ];
    }
    // Convert health-check % points → vCPU using per-point cores or agent snapshot cores
    const fallbackCores = props.agent.metrics?.cpu?.cores ?? 1;
    const data: [number, number][] = [];
    for (const c of [...healthChecks.value].reverse()) {
      const m = c.metrics as any;
      if (!m) continue;
      const usagePct =
        m.cpu?.usage ?? m.systemInfo?.cpuUsage ?? m.system_info?.cpuUsage;
      if (usagePct == null) continue;
      const cores = m.cpu?.cores ?? fallbackCores;
      const ts = new Date(c.checkedAt).getTime();
      data.push([ts, Math.ceil(((usagePct * cores) / 100) * 100) / 100]);
    }
    return [{ name: label, data, color: MC.cpu }];
  }
  const agents = agentStore.filteredAgents.slice(0, 10);
  if (agents.length === 0) return undefined;
  if (config.useMock) {
    return agents.map((ag, i) => {
      const base = toVCPU(
        ag.metrics?.cpu?.usage ?? 0,
        ag.metrics?.cpu?.cores ?? 1,
      );
      return {
        ...generateChartSeries(
          `${ag.name} (${ag.id.slice(0, 8)})`,
          base,
          base * 0.15,
          mockTimeOpts.value,
        ),
        color: AGENT_COLORS[i % AGENT_COLORS.length],
      };
    });
  }
  // Real: build vCPU series from each agent's health checks
  return agents.map((ag, i) => {
    const checks = allAgentsHealth.value.get(ag.id) ?? [];
    const fallbackCores = ag.metrics?.cpu?.cores ?? 1;
    const data: [number, number][] = [];
    for (const c of [...checks].reverse()) {
      const m = c.metrics as any;
      if (!m) continue;
      const usagePct =
        m.cpu?.usage ?? m.systemInfo?.cpuUsage ?? m.system_info?.cpuUsage;
      if (usagePct == null) continue;
      const cores = m.cpu?.cores ?? fallbackCores;
      const ts = new Date(c.checkedAt).getTime();
      data.push([ts, Math.ceil(((usagePct * cores) / 100) * 100) / 100]);
    }
    return {
      name: `${ag.name} (${ag.id.slice(0, 8)})`,
      data,
      color: AGENT_COLORS[i % AGENT_COLORS.length],
    };
  });
});

const cpuUtilSeries = computed(() =>
  buildSeries(
    MC.cpuUtil,
    (m) => m.cpu?.usage,
    (si) => si.cpuUsage,
    (ag) => ag.metrics?.cpu?.usage ?? 0,
    0.1,
  ),
);

const memorySeries = computed(() =>
  buildSeries(
    MC.memory,
    (m) => m.memory?.used,
    (si) => si.memoryUsed,
    (ag) => ag.metrics?.memory?.used ?? 0,
    0.05,
  ),
);

const memoryUtilSeries = computed(() =>
  buildSeries(
    MC.memoryUtil,
    (m) => m.memory?.usedPercent,
    (si) => si.memoryUsage,
    (ag) => ag.metrics?.memory?.usedPercent ?? 0,
    0.08,
  ),
);

const diskSeries = computed(() =>
  buildSeries(
    MC.disk,
    (m) => m.disk?.[0]?.used,
    (si) => si.diskUsed,
    (ag) => ag.metrics?.disk?.[0]?.used ?? 0,
    0.02,
  ),
);

const diskUtilSeries = computed(() =>
  buildSeries(
    MC.diskUtil,
    (m) => m.disk?.[0]?.usedPercent,
    (si) => si.diskUsage,
    (ag) => ag.metrics?.disk?.[0]?.usedPercent ?? 0,
    0.05,
  ),
);

// Extract network recv bytes from a health check metrics object
function getNetworkRecv(m: any): number {
  if (!m) return 0;
  if (m.network?.[0]) {
    const v = m.network[0].bytesRecv || 0;
    if (v > 0) return v;
  }
  const si = m.systemInfo || m.system_info;
  if (!si) return 0;
  const flat = si.networkBytesRecv || 0;
  if (flat > 0) return flat;
  const ifaces = si.networkInterfaces || si.network_interfaces;
  if (Array.isArray(ifaces)) {
    return ifaces.reduce(
      (sum: number, iface: any) =>
        sum + (iface.bytesRecv || iface.bytes_recv || 0),
      0,
    );
  }
  return 0;
}

// Extract network sent bytes from a health check metrics object
function getNetworkSent(m: any): number {
  if (!m) return 0;
  if (m.network?.[0]) {
    const v = m.network[0].bytesSent || 0;
    if (v > 0) return v;
  }
  const si = m.systemInfo || m.system_info;
  if (!si) return 0;
  const flat = si.networkBytesSent || 0;
  if (flat > 0) return flat;
  const ifaces = si.networkInterfaces || si.network_interfaces;
  if (Array.isArray(ifaces)) {
    return ifaces.reduce(
      (sum: number, iface: any) =>
        sum + (iface.bytesSent || iface.bytes_sent || 0),
      0,
    );
  }
  return 0;
}

// Extract pre-computed network recv rate (KB/s)
function getNetworkRecvRateKBs(m: any): number {
  if (!m) return 0;
  if (m.network?.[0]) {
    const rate = m.network[0].bytesRecvRate || 0;
    if (rate > 0) return rate / 1024;
  }
  const si = m.systemInfo || m.system_info;
  if (!si) return 0;
  const rate = si.networkBytesRecvRate || 0;
  return rate > 0 ? rate / 1024 : 0;
}

// Extract pre-computed network sent rate (KB/s)
function getNetworkSentRateKBs(m: any): number {
  if (!m) return 0;
  if (m.network?.[0]) {
    const rate = m.network[0].bytesSentRate || 0;
    if (rate > 0) return rate / 1024;
  }
  const si = m.systemInfo || m.system_info;
  if (!si) return 0;
  const rate = si.networkBytesSentRate || 0;
  return rate > 0 ? rate / 1024 : 0;
}

// Build [timestamp, value][] from health checks using an extractor function
function buildNetworkPoints(
  checks: AgentHealthCheck[],
  extractor: (m: any) => number,
): [number, number][] {
  const pts: [number, number][] = [];
  for (const c of [...checks].reverse()) {
    const ts = new Date(c.checkedAt).getTime();
    const v = extractor(c.metrics);
    if (v > 0) pts.push([ts, v]);
  }
  return pts;
}

// Network I/O — separate recv / sent bytes
const networkSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.agent) {
    const tag = `${props.agent.name} (${props.agent.id.slice(0, 8)})`;
    if (config.useMock) {
      const net = props.agent.metrics?.network?.[0];
      const baseIn = net?.bytesRecv ?? 0;
      const baseOut = net?.bytesSent ?? 0;
      return [
        {
          ...generateChartSeries(`${tag} In`, baseIn, baseIn * 0.2, mockTimeOpts.value),
          color: "#22c55e",
        },
        {
          ...generateChartSeries(`${tag} Out`, baseOut, baseOut * 0.15, mockTimeOpts.value),
          color: "#3b82f6",
        },
      ];
    }
    // Real: separate In / Out series from health checks
    const inPts = buildNetworkPoints(healthChecks.value, getNetworkRecv);
    const outPts = buildNetworkPoints(healthChecks.value, getNetworkSent);
    const series: ChartSeries[] = [];
    if (inPts.length)
      series.push({ name: `${tag} In`, data: inPts, color: "#22c55e" });
    if (outPts.length)
      series.push({ name: `${tag} Out`, data: outPts, color: "#3b82f6" });
    return series.length ? series : undefined;
  }
  const agents = agentStore.filteredAgents.slice(0, 10);
  if (agents.length === 0) return undefined;
  if (config.useMock) {
    const series: ChartSeries[] = [];
    agents.forEach((ag, i) => {
      const tag = `${ag.name} (${ag.id.slice(0, 8)})`;
      const net = ag.metrics?.network?.[0];
      series.push(
        {
          ...generateChartSeries(
            `${tag} In`,
            net?.bytesRecv ?? 0,
            (net?.bytesRecv ?? 0) * 0.2,
            mockTimeOpts.value,
          ),
          color: AGENT_COLORS[i % AGENT_COLORS.length],
        },
        {
          ...generateChartSeries(
            `${tag} Out`,
            net?.bytesSent ?? 0,
            (net?.bytesSent ?? 0) * 0.15,
            mockTimeOpts.value,
          ),
          color: AGENT_COLORS[(i + 5) % AGENT_COLORS.length],
        },
      );
    });
    return series;
  }
  // Real: separate In / Out series per agent from health checks
  const series: ChartSeries[] = [];
  agents.forEach((ag, i) => {
    const checks = allAgentsHealth.value.get(ag.id) ?? [];
    const tag = `${ag.name} (${ag.id.slice(0, 8)})`;
    series.push(
      {
        name: `${tag} In`,
        data: buildNetworkPoints(checks, getNetworkRecv),
        color: AGENT_COLORS[i % AGENT_COLORS.length],
      },
      {
        name: `${tag} Out`,
        data: buildNetworkPoints(checks, getNetworkSent),
        color: AGENT_COLORS[(i + 5) % AGENT_COLORS.length],
      },
    );
  });
  return series;
});

// Build rate points from health checks.
// IMPORTANT: compute the rate from consecutive byte-counter deltas — the
// pre-computed `bytesRecvRate`/`bytesSentRate` fields changed semantics in
// tfo-agent 1.3.2 (cumulative counters, not per-second rates), which rendered
// absurd values like "2745.71M KB/s". Delta math is correct regardless of
// agent version. The raw rate field is only trusted for single-sample
// fallback AND only when within a sane bound (< 100 Gbit/s).
const MAX_SANE_RATE_KBS = 12_500_000; // ~100 Gbit/s in KB/s

function buildRatePoints(
  checks: AgentHealthCheck[],
  rateExtractor: (m: any) => number,
  bytesExtractor: (m: any) => number,
): [number, number][] {
  const sorted = [...checks].reverse();
  // Try 1: compute rate from consecutive byte counter deltas (always correct)
  const pts: [number, number][] = [];
  for (let i = 1; i < sorted.length; i++) {
    const dt =
      (new Date(sorted[i].checkedAt).getTime() -
        new Date(sorted[i - 1].checkedAt).getTime()) /
      1000;
    if (dt <= 0) continue;
    const rate = Math.max(
      0,
      (bytesExtractor(sorted[i].metrics) -
        bytesExtractor(sorted[i - 1].metrics)) /
        dt /
        1024,
    );
    pts.push([new Date(sorted[i].checkedAt).getTime(), rate]);
  }
  if (pts.length > 0) return pts;
  // Try 2: pre-computed rate from agent — only when it is the sole sample
  // and within a sane magnitude (guards against counter-semantics fields).
  const ratePts: [number, number][] = [];
  for (const c of sorted) {
    const ts = new Date(c.checkedAt).getTime();
    const rate = rateExtractor(c.metrics);
    if (rate > 0 && rate < MAX_SANE_RATE_KBS) ratePts.push([ts, rate]);
  }
  return ratePts;
}

// Network Utilization — separate recv / sent rate in KB/s
const networkUtilSeries = computed((): ChartSeries[] | undefined => {
  if (isFiltered.value && props.agent) {
    const tag = `${props.agent.name} (${props.agent.id.slice(0, 8)})`;
    if (config.useMock) {
      const net = props.agent.metrics?.network?.[0];
      const rateIn =
        (net?.bytesRecvRate ?? 0) / 1024 || (net?.bytesRecv ?? 0) / 1024 / 60;
      const rateOut =
        (net?.bytesSentRate ?? 0) / 1024 || (net?.bytesSent ?? 0) / 1024 / 60;
      return [
        {
          ...generateChartSeries(`${tag} In`, rateIn, rateIn * 0.3, mockTimeOpts.value),
          color: "#10b981",
        },
        {
          ...generateChartSeries(`${tag} Out`, rateOut, rateOut * 0.25, mockTimeOpts.value),
          color: "#f59e0b",
        },
      ];
    }
    // Real: separate In / Out rate series from health checks
    const inPts = buildRatePoints(
      healthChecks.value,
      getNetworkRecvRateKBs,
      getNetworkRecv,
    );
    const outPts = buildRatePoints(
      healthChecks.value,
      getNetworkSentRateKBs,
      getNetworkSent,
    );
    // Freshly (re-)registered agents have no health history yet — fall back
    // to a single point from the latest metrics snapshot.
    const snapshotPts = (extractor: (m: any) => number): [number, number][] => {
      const net = (props.agent!.metrics as any)?.network?.[0];
      const rate = extractor({ network: net ? [net] : [] });
      return rate > 0 && rate < MAX_SANE_RATE_KBS ? [[Date.now(), rate]] : [];
    };
    const series: ChartSeries[] = [];
    const finalIn = inPts.length ? inPts : snapshotPts(getNetworkRecvRateKBs);
    const finalOut = outPts.length ? outPts : snapshotPts(getNetworkSentRateKBs);
    if (finalIn.length)
      series.push({ name: `${tag} In`, data: finalIn, color: "#10b981" });
    if (finalOut.length)
      series.push({ name: `${tag} Out`, data: finalOut, color: "#f59e0b" });
    return series.length ? series : undefined;
  }
  const agents = agentStore.filteredAgents.slice(0, 10);
  if (agents.length === 0) return undefined;
  if (config.useMock) {
    const series: ChartSeries[] = [];
    agents.forEach((ag, i) => {
      const tag = `${ag.name} (${ag.id.slice(0, 8)})`;
      const net = ag.metrics?.network?.[0];
      const rateIn =
        (net?.bytesRecvRate ?? 0) / 1024 || (net?.bytesRecv ?? 0) / 1024 / 60;
      const rateOut =
        (net?.bytesSentRate ?? 0) / 1024 || (net?.bytesSent ?? 0) / 1024 / 60;
      series.push(
        {
          ...generateChartSeries(`${tag} In`, rateIn, rateIn * 0.3, mockTimeOpts.value),
          color: AGENT_COLORS[i % AGENT_COLORS.length],
        },
        {
          ...generateChartSeries(`${tag} Out`, rateOut, rateOut * 0.25, mockTimeOpts.value),
          color: AGENT_COLORS[(i + 5) % AGENT_COLORS.length],
        },
      );
    });
    return series;
  }
  // Real: separate In / Out rate series per agent from health checks
  const series: ChartSeries[] = [];
  agents.forEach((ag, i) => {
    const checks = allAgentsHealth.value.get(ag.id) ?? [];
    const tag = `${ag.name} (${ag.id.slice(0, 8)})`;
    // Agents that just (re-)registered — e.g. tfo-agent 1.3.2 derives new
    // stable IDs from host fingerprints — have no health-check history yet.
    // Fall back to a single point from the latest metrics snapshot so the
    // agent still appears in the legend instead of silently disappearing.
    const fallbackPts = (extractor: (m: any) => number): [number, number][] => {
      const net = (ag.metrics as any)?.network?.[0];
      const rate = extractor({ network: net ? [net] : [] });
      return rate > 0 && rate < MAX_SANE_RATE_KBS
        ? [[Date.now(), rate]]
        : [];
    };
    const inData = checks.length
      ? buildRatePoints(checks, getNetworkRecvRateKBs, getNetworkRecv)
      : fallbackPts(getNetworkRecvRateKBs);
    const outData = checks.length
      ? buildRatePoints(checks, getNetworkSentRateKBs, getNetworkSent)
      : fallbackPts(getNetworkSentRateKBs);
    if (inData.length)
      series.push({
        name: `${tag} In`,
        data: inData,
        color: AGENT_COLORS[i % AGENT_COLORS.length],
      });
    if (outData.length)
      series.push({
        name: `${tag} Out`,
        data: outData,
        color: AGENT_COLORS[(i + 5) % AGENT_COLORS.length],
      });
  });
  return series;
});

// ─── Chart option builders ─────────────────────────────────────────────────

// Shared axis styling — mirrors the HOM10005 reference (OverviewCharts.vue).
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function buildLineOption(series?: ChartSeries[]): EChartsOption {
  if (!series?.length) return { series: [] };
  return {
    // containLabel + bottom:86 reserves room for TfoChart's zoom slider
    // (bottom:34,h:18) + bottom legend (bottom:6) so the x-axis sits above them
    // and never overlaps — matches TfoChart's default spacing. A smaller bottom
    // makes the slider/legend collide with the x-axis.
    // axisLabel.formatter left undefined so TfoChart injects the timezone-aware
    // formatter + pins min/max from the global time range.
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    yAxis: {
      type: "value",
      splitLine: splitLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: true,
      symbol: "circle",
      symbolSize: 5,
      emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
      data: s.data,
      color: s.color,
      lineStyle: { width: 2 },
      areaStyle: { opacity: 0.08 },
    })),
  };
}

const cpuOption = computed((): EChartsOption => buildLineOption(cpuSeries.value ?? []));
const cpuUtilOption = computed((): EChartsOption => buildLineOption(cpuUtilSeries.value ?? []));
const memoryOption = computed((): EChartsOption => buildLineOption(memorySeries.value ?? []));
const memoryUtilOption = computed((): EChartsOption => buildLineOption(memoryUtilSeries.value ?? []));
const diskOption = computed((): EChartsOption => buildLineOption(diskSeries.value ?? []));
const diskUtilOption = computed((): EChartsOption => buildLineOption(diskUtilSeries.value ?? []));
const networkOption = computed((): EChartsOption => buildLineOption(networkSeries.value ?? []));
const networkUtilOption = computed((): EChartsOption => buildLineOption(networkUtilSeries.value ?? []));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.agent.resourceMetrics')"
    icon="carbon:ai-results"
    v-model:collapsed="collapsed"
  >
    <template #title-extra>
      <span
        v-if="isFiltered"
        class="section-badge badge-primary filter-inline-badge"
      >
        <TfoIcon
          icon="carbon:filter"
          :size="11"
          style="margin-right: 4px"
        />
        {{ agentName }}
      </span>
    </template>
    <template #actions>
      <span class="section-badge badge-success">
        <span class="badge-number">8</span> {{ t('monitoring.agent.graphs') }}
      </span>
    </template>

    <!-- 2 × 4 graph grid -->
    <div class="graphs-grid">
        <!-- CPU Usage -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartCpuUsageTitle')"
          :subtitle="t('monitoring.agent.chartCpuUsageTitleSubtitle')"
          icon="carbon:chip"
          widget-id="AGT10017"
          signal="infrastructure"
          :description="t('monitoring.agent.chartCpuUsageDesc')"
          unit="cores"
          :option="cpuOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- CPU Utilization -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartCpuUtilTitle')"
          :subtitle="t('monitoring.agent.chartCpuUtilTitleSubtitle')"
          icon="carbon:chip"
          widget-id="AGT10018"
          signal="infrastructure"
          :description="t('monitoring.agent.chartCpuUtilDesc')"
          unit="%"
          :option="cpuUtilOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Memory Usage -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartMemoryUsageTitle')"
          :subtitle="t('monitoring.agent.chartMemoryUsageTitleSubtitle')"
          icon="ph:memory-fill"
          widget-id="AGT10019"
          signal="infrastructure"
          :description="t('monitoring.agent.chartMemoryUsageDesc')"
          unit="GB"
          :option="memoryOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Memory Utilization -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartMemoryUtilTitle')"
          :subtitle="t('monitoring.agent.chartMemoryUtilTitleSubtitle')"
          icon="ph:memory-fill"
          widget-id="AGT10020"
          signal="infrastructure"
          :description="t('monitoring.agent.chartMemoryUtilDesc')"
          unit="%"
          :option="memoryUtilOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Disk Usage -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartDiskUsageTitle')"
          :subtitle="t('monitoring.agent.chartDiskUsageTitleSubtitle')"
          icon="carbon:data-volume"
          widget-id="AGT10021"
          signal="infrastructure"
          :description="t('monitoring.agent.chartDiskUsageDesc')"
          unit="GB"
          :option="diskOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Disk Utilization -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartDiskUtilTitle')"
          :subtitle="t('monitoring.agent.chartDiskUtilTitleSubtitle')"
          icon="carbon:data-volume"
          widget-id="AGT10022"
          signal="infrastructure"
          :description="t('monitoring.agent.chartDiskUtilDesc')"
          unit="%"
          :option="diskUtilOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Network I/O -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartNetworkIoTitle')"
          :subtitle="t('monitoring.agent.chartNetworkIoTitleSubtitle')"
          icon="carbon:network-3"
          widget-id="AGT10023"
          signal="infrastructure"
          :description="t('monitoring.agent.chartNetworkIoDesc')"
          unit="KB/s"
          :option="networkOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />

        <!-- Network Utilization -->
        <TfoChartPanel
          :title="t('monitoring.agent.chartNetworkUtilTitle')"
          :subtitle="t('monitoring.agent.chartNetworkUtilTitleSubtitle')"
          icon="carbon:network-3"
          widget-id="AGT10024"
          signal="infrastructure"
          :description="t('monitoring.agent.chartNetworkUtilDesc')"
          unit="KB/s"
          :option="networkUtilOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/agent/agent-components/AgentGraphs.scss"></style>
