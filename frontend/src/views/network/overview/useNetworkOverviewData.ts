/**
 * useNetworkOverviewData — all state, fetch, derived view-models, and
 * navigation handlers for the Network Overview page. The page and its
 * section components stay presentation-only.
 */
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import {
  getDevices,
  getOverview,
  getTraps,
  getTopTalkers,
  type NetworkDevice,
  type NetworkOverview,
  type NetworkTrap,
  type FlowTopTalker,
} from "@/api/network-monitoring";
import { formatBytes } from "@/utils/format";
import type { EChartsOption } from "echarts";

const TRAFFIC_POINTS = 24;
const RECENT_TRAP_LIMIT = 8;

export interface OverviewKpi {
  label: string;
  value: string | number;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
  valueColor?: string;
  format?: "compact" | "number" | "bytes" | "ms" | "percent" | "none";
}

export interface OverviewTopItem {
  label: string;
  sublabel?: string;
  value: number;
  displayValue?: string;
  percent: number;
  trend?: "up" | "down" | "flat";
  color?: string;
}

export function formatBps(bps: number): string {
  if (bps >= 1e9) return `${(bps / 1e9).toFixed(1)} Gbps`;
  if (bps >= 1e6) return `${(bps / 1e6).toFixed(0)} Mbps`;
  if (bps >= 1e3) return `${(bps / 1e3).toFixed(0)} Kbps`;
  return `${bps} bps`;
}

export function useNetworkOverviewData() {
  const router = useRouter();
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(false);
  const devices = ref<NetworkDevice[]>([]);
  const overview = ref<NetworkOverview | null>(null);
  const traps = ref<NetworkTrap[]>([]);
  const topTalkers = ref<FlowTopTalker[]>([]);

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  async function load(showSpinner = false): Promise<void> {
    if (showSpinner) loading.value = true;
    try {
      const [devList, ov, trapList, talkers] = await Promise.all([
        getDevices(),
        getOverview(),
        getTraps(),
        getTopTalkers(),
      ]);
      devices.value = devList;
      overview.value = ov;
      traps.value = trapList;
      topTalkers.value = talkers;
    } catch {
      // Errors surface through empty states in each section.
    } finally {
      if (showSpinner) loading.value = false;
    }
  }

  // ── TFO Filter (scopes the device-derived KPIs + health donut) ─────────────
  const filterStatus = ref<string[]>([]);
  const filterClass = ref<string[]>([]);
  const filterSite = ref<string[]>([]);
  const toOpts = (vals: string[]) =>
    [...new Set(vals.filter(Boolean))].sort().map((v) => ({ label: v, value: v }));
  const statusOptions = computed(() => toOpts(devices.value.map((d) => d.status)));
  const classOptions = computed(() => toOpts(devices.value.map((d) => d.deviceClass)));
  const siteOptions = computed(() => toOpts(devices.value.map((d) => d.site)));
  const filteredDevices = computed(() =>
    devices.value.filter(
      (d) =>
        (!filterStatus.value.length || filterStatus.value.includes(d.status)) &&
        (!filterClass.value.length || filterClass.value.includes(d.deviceClass)) &&
        (!filterSite.value.length || filterSite.value.includes(d.site)),
    ),
  );
  function resetOverviewFilters(): void {
    filterStatus.value = [];
    filterClass.value = [];
    filterSite.value = [];
  }

  // ── KPI row (device counts scope to the filtered set) ──────────────────────
  const devicesUp = computed(() => filteredDevices.value.filter((d) => d.status === "up").length);
  const devicesDegraded = computed(() => filteredDevices.value.filter((d) => d.status === "degraded").length);
  const devicesDown = computed(() => filteredDevices.value.filter((d) => d.status === "down").length);

  const kpis = computed<OverviewKpi[]>(() => [
    { label: t("network.overview.kpi.totalDevices"), value: filteredDevices.value.length, icon: "carbon:network-4", accent: "primary", format: "number" },
    { label: t("network.overview.kpi.up"), value: devicesUp.value, icon: "carbon:checkmark-outline", accent: "success", format: "number" },
    { label: t("network.overview.kpi.degraded"), value: devicesDegraded.value, icon: "carbon:warning-alt", accent: "warning", format: "number" },
    { label: t("network.overview.kpi.down"), value: devicesDown.value, icon: "carbon:close-outline", accent: "error", format: "number" },
    { label: t("network.overview.kpi.interfacesDown"), value: overview.value?.interfacesDown ?? 0, icon: "carbon:unlink", accent: "warning", format: "number" },
    { label: t("network.overview.kpi.bandwidthIn"), value: formatBps(overview.value?.bandwidthInBps ?? 0), icon: "carbon:arrow-down-right", accent: "info" },
    { label: t("network.overview.kpi.bandwidthOut"), value: formatBps(overview.value?.bandwidthOutBps ?? 0), icon: "carbon:arrow-up-right", accent: "info" },
    { label: t("network.overview.kpi.criticalTraps"), value: traps.value.filter((tr) => tr.severity === "critical" && !tr.acknowledged).length, icon: "carbon:warning-hex", accent: "error", format: "number" },
  ]);

  // ── Severity banner ───────────────────────────────────────────────────────
  const criticalTraps = computed(() => traps.value.filter((t) => t.severity === "critical" && !t.acknowledged));

  const bannerVisible = computed(() => devicesDown.value > 0 || criticalTraps.value.length > 0);
  const bannerCount = computed(() => devicesDown.value + criticalTraps.value.length);
  const bannerTitle = computed(() => {
    const parts: string[] = [];
    if (devicesDown.value > 0) parts.push(t("network.overview.banner.devicesDown", { n: devicesDown.value }, devicesDown.value));
    if (criticalTraps.value.length > 0) parts.push(t("network.overview.banner.criticalAlarms", { n: criticalTraps.value.length }, criticalTraps.value.length));
    return parts.join(" · ");
  });
  const bannerDescription = computed(() => {
    const down = devices.value.find((d) => d.status === "down");
    const trap = criticalTraps.value[0];
    return down ? t("network.overview.banner.unreachable", { name: down.name, host: down.host }) : (trap?.message ?? "");
  });

  // ── Health donut ──────────────────────────────────────────────────────────
  // NOTE: real hex colours, NOT CSS vars — the donut draws on an ECharts <canvas>
  // which cannot resolve `var(--…)` and renders it BLACK. (Same reason the other
  // chart colours in this file are hardcoded hex.)
  const healthSegments = computed(() => [
    { label: t("network.overview.kpi.up"), value: devicesUp.value, color: "#22c55e" },
    { label: t("network.overview.kpi.degraded"), value: devicesDegraded.value, color: "#f59e0b" },
    { label: t("network.overview.kpi.down"), value: devicesDown.value, color: "#ef4444" },
  ]);

  // ── Top lists ─────────────────────────────────────────────────────────────
  const topBandwidthItems = computed<OverviewTopItem[]>(() => {
    const items = topTalkers.value.map((t) => ({ ...t, total: t.bytesIn + t.bytesOut }));
    const max = Math.max(1, ...items.map((i) => i.total));
    return items
      .sort((a, b) => b.total - a.total)
      .slice(0, 6)
      .map((t) => ({
        label: t.hostname === "unknown" ? t.ip : t.hostname,
        sublabel: `${t.ip} · ${t.application}`,
        value: t.total,
        displayValue: formatBytes(t.total),
        percent: (t.total / max) * 100,
        color: "#3b82f6",
      }));
  });

  const topErrorItems = computed<OverviewTopItem[]>(() => {
    const links = overview.value?.topErrorLinks ?? [];
    const max = Math.max(0.01, ...links.map((l) => l.errorRatePct));
    return links.map((l) => ({
      label: l.device,
      sublabel: l.iface,
      value: l.errorRatePct,
      displayValue: `${l.errorRatePct}%`,
      percent: (l.errorRatePct / max) * 100,
      trend: "up" as const,
      color: "#ef4444",
    }));
  });

  const saturatedItems = computed<OverviewTopItem[]>(() =>
    (overview.value?.topSaturatedLinks ?? []).map((l) => ({
      label: l.device,
      sublabel: l.iface,
      value: l.utilizationPct,
      displayValue: `${l.utilizationPct}%`,
      percent: l.utilizationPct,
      color: l.utilizationPct > 85 ? "#ef4444" : l.utilizationPct > 70 ? "#f59e0b" : "#22c55e",
    })),
  );

  // ── Traffic chart (deterministic 24h shape derived from current rates) ────
  const trafficOption = computed<EChartsOption>(() => {
    const inBps = overview.value?.bandwidthInBps ?? 0;
    const outBps = overview.value?.bandwidthOutBps ?? 0;
    const hours: string[] = [];
    const seriesIn: number[] = [];
    const seriesOut: number[] = [];
    const now = new Date();
    for (let i = TRAFFIC_POINTS - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 3_600_000);
      hours.push(`${String(d.getHours()).padStart(2, "0")}:00`);
      const phase = (TRAFFIC_POINTS - 1 - i) / TRAFFIC_POINTS;
      const wave = 0.72 + 0.28 * Math.sin(phase * Math.PI * 2 - Math.PI / 2);
      seriesIn.push(Math.round(inBps * wave));
      seriesOut.push(Math.round(outBps * wave * 0.92));
    }
    return {
      tooltip: {
        trigger: "axis",
      },
      xAxis: { type: "category", data: hours, boundaryGap: false },
      yAxis: { type: "value" },
      series: [
        { name: t("network.overview.traffic.inbound"), type: "line", data: seriesIn, smooth: true, showSymbol: false, lineStyle: { width: 2, color: "#3b82f6" }, areaStyle: { color: "#3b82f6", opacity: 0.12 } },
        { name: t("network.overview.traffic.outbound"), type: "line", data: seriesOut, smooth: true, showSymbol: false, lineStyle: { width: 2, color: "#f97316" }, areaStyle: { color: "#f97316", opacity: 0.12 } },
      ],
    };
  });

  const recentTraps = computed(() =>
    [...traps.value]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, RECENT_TRAP_LIMIT),
  );

  // ── Navigation ────────────────────────────────────────────────────────────
  const goTo = (path: string) => router.push(path);
  const goDevices = () => router.push("/network/devices");
  const goDevice = (name: string) => {
    const dev = devices.value.find((d) => d.name === name);
    router.push(dev ? `/network/devices/${dev.id}` : "/network/devices");
  };
  const goTraffic = () => router.push("/network/traffic");
  const goTraps = () => router.push("/network/traps");

  function startTimer(): void {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => void load(false), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void load(true);
    startTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    loading,
    devices,
    filteredDevices,
    filterStatus,
    filterClass,
    filterSite,
    statusOptions,
    classOptions,
    siteOptions,
    resetOverviewFilters,
    refresh: () => load(true),
    overview,
    kpis,
    bannerVisible,
    bannerCount,
    bannerTitle,
    bannerDescription,
    healthSegments,
    topBandwidthItems,
    topErrorItems,
    saturatedItems,
    trafficOption,
    recentTraps,
    goTo,
    goDevices,
    goDevice,
    goTraffic,
    goTraps,
  };
}
