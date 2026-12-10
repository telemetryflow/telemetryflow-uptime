/**
 * usePodDetail — detail-drawer state, per-pod chart series, inline pod logs,
 * events and raw-JSON view for the K8S Pods page.
 *
 * Extracted verbatim from pods.vue. Behavior, mock/real branching and store
 * interactions are identical to the original.
 */
import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { Router } from "vue-router";
import { generateChartSeries, generatePods } from "@/utils/telemetry";
import type { K8sPod } from "@/utils/telemetry";
import { formatBytes } from "@/utils/format";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import config from "@/config";
import type { useAppStore, useKubernetesStore } from "@/store";
import type { PodTableData } from "./usePodsData";

interface UsePodDetailArgs {
  k8sStore: ReturnType<typeof useKubernetesStore>;
  appStore: ReturnType<typeof useAppStore>;
  mockTimeOpts: ComputedRef<{ start: number; end: number }>;
  realPods: Ref<any[]>;
  router: Router;
}

export function usePodDetail(args: UsePodDetailArgs) {
  const { k8sStore, appStore, mockTimeOpts, realPods, router } = args;

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedPod = ref<PodTableData | null>(null);
  const selectedFullPod = ref<K8sPod | null>(null);

  // ── Inline Pod Logs ────────────────────────────────────────────────────────
  const podLogs = ref<PodLogLine[]>([]);
  const podLogsLoading = ref(false);
  const podLogsError = ref("");
  const podLogsSearch = ref("");
  const podLogsVisible = ref(false);

  async function handleViewDetails(row: PodTableData) {
    selectedPod.value = row;
    // Reset log panel state when switching pods
    podLogsVisible.value = false;
    podLogs.value = [];
    podLogsSearch.value = "";
    podLogsError.value = "";
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId || undefined;
      const pods = generatePods(clusterId);
      selectedFullPod.value = pods.find((p) => p.name === row.name) || null;
    } else {
      // In real mode, use the already-fetched realPods
      const realPod =
        realPods.value.find((p: any) => p.name === row.name) || null;
      selectedFullPod.value = realPod;
      // Fetch events from backend API (same source as Pod Describe drawer)
      const clusterId = k8sStore.selectedClusterId;
      if (realPod?.id && clusterId) {
        try {
          const detail = await kubernetesApi.getPodDetail(clusterId, realPod.id);
          if (detail?.events?.length) {
            selectedFullPod.value = { ...realPod, events: detail.events };
          }
        } catch {
          // Events are best-effort
        }
      }
    }
    showDetailDrawer.value = true;
  }

  // Detail chart series — populated from container live data in real mode
  const selectedPodCpuSeries = computed(() => {
    if (!selectedPod.value) return [];
    if (config.useMock) {
      const cpuMillicores =
        parseInt(selectedPod.value.cpu.replace(/[^0-9]/g, ""), 10) || 100;
      const cpuPercent = (cpuMillicores / 1000) * 100;
      return [
        generateChartSeries(
          "CPU Usage",
          cpuPercent,
          cpuPercent * 0.2,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real: per-container CPU usage in millicores — flat line across time range
    const pod = realPods.value.find(
      (p: any) => p.name === selectedPod.value?.name,
    );
    const containers: any[] = Array.isArray(pod?.containers)
      ? pod.containers
      : [];
    const { start, end } = appStore.globalTimeRange;
    return containers
      .filter((c) => (c.cpuUsage ?? c.cpu_usage) != null)
      .map((c) => {
        const val = (c.cpuUsage ?? c.cpu_usage ?? 0) * 1000;
        return {
          name: c.name,
          data: [[start, val], [end, val]] as [number, number][],
        };
      });
  });

  const selectedPodMemorySeries = computed(() => {
    if (!selectedPod.value) return [];
    if (config.useMock) {
      const memStr = selectedPod.value.memory;
      let memValue = 256;
      if (memStr.includes("Gi")) memValue = parseFloat(memStr) * 1024;
      else if (memStr.includes("Mi")) memValue = parseFloat(memStr);
      return [
        generateChartSeries(
          "Memory Usage",
          memValue,
          memValue * 0.15,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real: per-container memory usage in MiB — flat line across time range
    const pod = realPods.value.find(
      (p: any) => p.name === selectedPod.value?.name,
    );
    const containers: any[] = Array.isArray(pod?.containers)
      ? pod.containers
      : [];
    const { start, end } = appStore.globalTimeRange;
    return containers
      .filter((c) => (c.memoryUsage ?? c.memory_usage) != null)
      .map((c) => {
        const val = (c.memoryUsage ?? c.memory_usage ?? 0) / (1024 * 1024);
        return {
          name: c.name,
          data: [[start, val], [end, val]] as [number, number][],
        };
      });
  });

  const selectedPodDiskSeries = computed(() => {
    if (!selectedPod.value) return [];
    if (config.useMock) {
      const storageStr = selectedPod.value.ephemeralStorage;
      let storageGi = 2;
      if (storageStr.includes("Gi")) storageGi = parseFloat(storageStr);
      else if (storageStr.includes("Mi"))
        storageGi = parseFloat(storageStr) / 1024;
      return [
        generateChartSeries(
          "Ephemeral Storage",
          storageGi,
          storageGi * 0.2,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real: ephemeral storage in Gi — flat line across time range
    const pod = selectedPod.value;
    const storageStr = pod.ephemeralStorage;
    let storageGi = 0;
    if (storageStr && storageStr !== "-") {
      if (storageStr.includes("Gi")) storageGi = parseFloat(storageStr) || 0;
      else if (storageStr.includes("Mi"))
        storageGi = (parseFloat(storageStr) || 0) / 1024;
    }
    if (storageGi > 0) {
      const { start, end } = appStore.globalTimeRange;
      return [{ name: "Ephemeral Storage", data: [[start, storageGi], [end, storageGi]] as [number, number][] }];
    }
    return [];
  });

  // ── Mini Graph Display Values (derived from series last data point) ─────────
  const podCpuDisplayValue = computed(() => {
    const series = selectedPodCpuSeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      const limit = selectedPod.value?.cpuLimit || "?";
      return `${lastVal.toFixed(0)}m / ${limit}`;
    }
    const pod = selectedPod.value;
    if (!pod) return "0";
    return `${pod.cpu} / ${pod.cpuLimit}`;
  });

  const podMemoryDisplayValue = computed(() => {
    const series = selectedPodMemorySeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      const limit = selectedPod.value?.memoryLimit || "?";
      return `${lastVal.toFixed(0)} Mi / ${limit}`;
    }
    const pod = selectedPod.value;
    if (!pod) return "0";
    return `${pod.memory} / ${pod.memoryLimit}`;
  });

  const podStorageDisplayValue = computed(() => {
    const series = selectedPodDiskSeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      const limit = selectedPod.value?.ephemeralStorageLimit || "?";
      return `${lastVal.toFixed(2)} Gi / ${limit}`;
    }
    const pod = selectedPod.value;
    if (!pod) return "0";
    return `${pod.ephemeralStorage} / ${pod.ephemeralStorageLimit}`;
  });

  const selectedPodNetworkSeries = computed(() => {
    if (!selectedPod.value) return [];
    if (config.useMock) {
      return [
        generateChartSeries("RX", 5.2, 1.5, mockTimeOpts.value),
        generateChartSeries("TX", 2.8, 0.8, mockTimeOpts.value),
      ];
    }
    // Real: filter namespace-level RX/TX by pod's namespace (best available granularity)
    const ns = selectedPod.value.namespace;
    const rx = k8sStore.networkRxByNamespace.find((s) => s.name === ns);
    const tx = k8sStore.networkTxByNamespace.find((s) => s.name === ns);
    const result = [];
    if (rx) result.push({ ...rx, name: "RX" });
    if (tx) result.push({ ...tx, name: "TX" });
    return result;
  });

  const podNetworkDisplayValue = computed(() => {
    const series = selectedPodNetworkSeries.value;
    const rxSeries = series.find((s) => s.name === "RX");
    const txSeries = series.find((s) => s.name === "TX");
    const lastRx = rxSeries?.data?.[rxSeries.data.length - 1]?.[1] ?? 0;
    const lastTx = txSeries?.data?.[txSeries.data.length - 1]?.[1] ?? 0;
    if (lastRx > 0 || lastTx > 0) {
      // Series values are in MiB — convert to bytes for human-readable formatting
      return `${formatBytes(lastRx * 1024 * 1024)} recv / ${formatBytes(lastTx * 1024 * 1024)} sent`;
    }
    return '0 B recv / 0 B sent';
  });

  async function viewPodLogs() {
    if (!selectedPod.value) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;

    podLogsVisible.value = true;
    podLogsLoading.value = true;
    podLogsError.value = "";
    podLogs.value = [];

    const ns = selectedPod.value.namespace;
    const pod = selectedPod.value.name;

    // Try agent proxy first (live Kubernetes logs)
    try {
      const agentLogs = await kubernetesApi.getPodLogsViaAgent(
        clusterId,
        ns,
        pod,
        { tailLines: 500 },
      );
      if (agentLogs.length > 0) {
        podLogs.value = agentLogs;
        podLogsLoading.value = false;
        return;
      }
    } catch {
      // Agent not available — fall through to ClickHouse
    }

    // Fallback: ClickHouse historical logs
    try {
      const result = await kubernetesApi.getClusterLogs(clusterId, {
        namespace: ns,
        pod,
        limit: config.limitDataMax,
      });
      podLogs.value = result.logs;
    } catch (err: any) {
      podLogsError.value = err?.message ?? "Failed to load pod logs";
    } finally {
      podLogsLoading.value = false;
    }
  }

  const filteredPodLogs = computed(() => {
    if (!podLogsSearch.value) return podLogs.value;
    const q = podLogsSearch.value.toLowerCase();
    return podLogs.value.filter((l) => l.logLine.toLowerCase().includes(q));
  });

  function navigateToFullPodLogs() {
    if (!selectedPod.value) return;
    const query: Record<string, string> = {
      pod: selectedPod.value.name,
      namespace: selectedPod.value.namespace,
    };
    if (k8sStore.selectedClusterId) query.cluster = k8sStore.selectedClusterId;
    // Target by route NAME — path "/logs" hits a string redirect that strips query.
    router.push({ name: "Logs", query });
  }

  // Get events from full K8sPod data (fetched via getPodDetail API) + extract event-type lines from pod logs
  const podEvents = computed(() => {
    const rawEvents = selectedFullPod.value?.events || [];
    // Transform backend events (ClickHouse format) → ResourceEvent format
    const fromPod = rawEvents.map((e: any) => ({
      type: (e.type ?? e.Type ?? "Normal") as "Normal" | "Warning",
      reason: e.reason ?? e.Reason ?? "",
      message: e.message ?? e.Message ?? "",
      source: e.source ?? e.Source ?? "",
      count: e.count ?? e.Count ?? 1,
      firstSeen:
        e.firstSeen ??
        (e.first_timestamp ? new Date(e.first_timestamp).getTime() : 0),
      lastSeen:
        e.lastSeen ??
        (e.last_timestamp ? new Date(e.last_timestamp).getTime() : Date.now()),
    }));
    // Also extract event-type log lines (lines matching [Normal] or [Warning] pattern)
    const fromLogs = podLogs.value
      .filter((l) => /^\[(Normal|Warning)\]/.test(l.logLine))
      .map((l) => {
        const match = l.logLine.match(
          /^\[(Normal|Warning)\]\s*(\S+):\s*(\S+)\s*-\s*(.*)/,
        );
        const ts = new Date(l.timestamp).getTime();
        return {
          type: (match?.[1] ?? "Normal") as "Normal" | "Warning",
          reason: match?.[3] ?? "",
          message: match?.[4] ?? l.logLine,
          source: match?.[2] ?? "",
          firstSeen: ts,
          lastSeen: ts,
          count: 1,
        };
      });
    return fromPod.length > 0 ? fromPod : fromLogs;
  });

  // Format event time with full timestamp
  function formatEventTime(timestamp: number): string {
    const date = new Date(timestamp);
    const diff = Date.now() - timestamp;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    let relativeTime = "";
    if (seconds < 60) relativeTime = `${seconds}s ago`;
    else if (minutes < 60) relativeTime = `${minutes}m${seconds % 60}s ago`;
    else if (hours < 24) relativeTime = `${hours}h${minutes % 60}m ago`;
    else relativeTime = `${days}d${hours % 24}h ago`;

    const dateStr = date
      .toISOString()
      .replace("T", " ")
      .replace("Z", "")
      .slice(0, -4);
    return `${relativeTime} (${dateStr})`;
  }

  return {
    showDetailDrawer,
    selectedPod,
    selectedFullPod,
    handleViewDetails,
    selectedPodCpuSeries,
    selectedPodMemorySeries,
    selectedPodDiskSeries,
    podCpuDisplayValue,
    podMemoryDisplayValue,
    podStorageDisplayValue,
    selectedPodNetworkSeries,
    podNetworkDisplayValue,
    podLogs,
    podLogsLoading,
    podLogsError,
    podLogsSearch,
    podLogsVisible,
    viewPodLogs,
    filteredPodLogs,
    navigateToFullPodLogs,
    podEvents,
    formatEventTime,
  };
}
