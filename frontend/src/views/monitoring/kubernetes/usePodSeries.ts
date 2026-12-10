/**
 * usePodSeries — pod stat aggregates + chart time-series for the K8S Pods page.
 *
 * Extracted verbatim from pods.vue. Behavior, mock/real branching and store
 * interactions are identical to the original.
 */
import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";
import { generateChartSeries } from "@/utils/telemetry";
import config from "@/config";
import type { useKubernetesStore } from "@/store";

interface UsePodSeriesArgs {
  filteredPodsForCharts: ComputedRef<any[]>;
  appliedNamespaces: Ref<string[]>;
  appliedPods: Ref<string[]>;
  mockTimeOpts: ComputedRef<{ start: number; end: number }>;
  k8sStore: ReturnType<typeof useKubernetesStore>;
}

export function usePodSeries(args: UsePodSeriesArgs) {
  const {
    filteredPodsForCharts,
    appliedNamespaces,
    appliedPods,
    mockTimeOpts,
    k8sStore,
  } = args;

  // Helper: filter time-series by applied namespace/pod filters
  // Series names from ClickHouse are typically "namespace/pod" or just "pod-name"
  function filterTimeSeries(
    series: any[],
    mode: "namespace" | "instance",
  ): any[] {
    const ns = appliedNamespaces.value.filter((v) => v !== "");
    const pods = appliedPods.value.filter((v) => v !== "");
    if (!ns.length && !pods.length) return series;

    return series.filter((s: any) => {
      const name = s.name || "";
      if (mode === "namespace") {
        // Series name IS the namespace
        return !ns.length || ns.includes(name);
      }
      // mode === "instance": series name is pod name or "namespace/pod"
      if (pods.length && pods.some((p) => name.includes(p))) return true;
      if (ns.length && ns.some((n) => name.startsWith(n + "/"))) return true;
      // If only namespace filter set but name has no "/" prefix, keep it (best-effort)
      if (ns.length && !pods.length && !name.includes("/")) return true;
      if (!ns.length && !pods.length) return true;
      return false;
    });
  }

  // Pod stats — mock: computed from filteredPodsForCharts, real: same
  const podStats = computed(() => {
    if (config.useMock) {
      const pods = filteredPodsForCharts.value as any[];
      const running = pods.filter((p) => p.phase === "Running").length;
      const pending = pods.filter((p) => p.phase === "Pending").length;
      const succeeded = pods.filter((p) => p.phase === "Succeeded").length;
      const failed = pods.filter((p) => p.phase === "Failed").length;
      const unknown = pods.filter(
        (p) => !p.phase || p.phase === "Unknown",
      ).length;
      return { total: pods.length, running, pending, succeeded, failed, unknown };
    }
    const pods = filteredPodsForCharts.value;
    const running = pods.filter((p) => p.phase === "Running").length;
    const pending = pods.filter((p) => p.phase === "Pending").length;
    const succeeded = pods.filter((p) => p.phase === "Succeeded").length;
    const failed = pods.filter((p) => p.phase === "Failed").length;
    const unknown = pods.filter((p) => !p.phase || p.phase === "Unknown").length;
    return { total: pods.length, running, pending, succeeded, failed, unknown };
  });

  // Pod health percentage — derived from podStats (works in both mock and real mode)
  const podHealth = computed(() => {
    const { total, running, succeeded } = podStats.value;
    return { percentage: total > 0 ? ((running + succeeded) / total) * 100 : 0 };
  });

  // Pod time series — mock: with variance, real: from ClickHouse overview store
  const podTimeSeries = computed(() => {
    if (config.useMock) {
      const { running, pending, failed } = podStats.value;
      return [
        generateChartSeries("Running", running, 8, mockTimeOpts.value),
        generateChartSeries("Pending", pending, 3, mockTimeOpts.value),
        generateChartSeries("Failed", failed, 2, mockTimeOpts.value),
      ];
    }
    // Real: use pod status time-series from ClickHouse overview
    return k8sStore.podsStatusReason.length > 0 ? k8sStore.podsStatusReason : [];
  });

  const cpuUsageByPod = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("nginx-deployment-abc123", 25, 5, mockTimeOpts.value),
        generateChartSeries("api-server-def456", 45, 10, mockTimeOpts.value),
        generateChartSeries("worker-ghi789", 35, 8, mockTimeOpts.value),
        generateChartSeries("database-jkl012", 60, 12, mockTimeOpts.value),
      ];
    // Real: filter by applied namespace/pod filters
    return filterTimeSeries(k8sStore.cpuByPod, "instance").slice(0, 10);
  });

  const memoryUsageByPod = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries(
          "nginx-deployment-abc123",
          256,
          30,
          mockTimeOpts.value,
        ),
        generateChartSeries("api-server-def456", 512, 50, mockTimeOpts.value),
        generateChartSeries("worker-ghi789", 384, 40, mockTimeOpts.value),
        generateChartSeries("database-jkl012", 1024, 100, mockTimeOpts.value),
      ];
    return filterTimeSeries(k8sStore.memoryByPod, "instance").slice(0, 10);
  });

  const cpuThrottled = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("api-server-def456", 15, 8, mockTimeOpts.value),
        generateChartSeries("worker-ghi789", 8, 5, mockTimeOpts.value),
        generateChartSeries("database-jkl012", 22, 10, mockTimeOpts.value),
      ];
    return filterTimeSeries(k8sStore.cpuThrottledByPod, "instance");
  });

  const memoryWorkingSet = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries(
          "nginx-deployment-abc123",
          200,
          25,
          mockTimeOpts.value,
        ),
        generateChartSeries("api-server-def456", 450, 45, mockTimeOpts.value),
        generateChartSeries("worker-ghi789", 320, 35, mockTimeOpts.value),
        generateChartSeries("database-jkl012", 900, 80, mockTimeOpts.value),
      ];
    return filterTimeSeries(k8sStore.memoryWorkingSetByPod, "instance");
  });

  // Restarts by pod — mock: hardcoded, real: top restarting pods from realPods
  const restartsByPod = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("api-server-def456", 3, 2, mockTimeOpts.value),
        generateChartSeries("worker-ghi789", 1, 1, mockTimeOpts.value),
        generateChartSeries("flaky-service-mno345", 12, 5, mockTimeOpts.value),
      ];
    return filterTimeSeries(k8sStore.containerRestarts, "instance");
  });

  const oomKilledPods = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("memory-hungry-app", 2, 1, mockTimeOpts.value),
        generateChartSeries("leaky-service", 1, 1, mockTimeOpts.value),
      ];
    return filterTimeSeries(k8sStore.oomKilledByPod, "instance");
  });

  // QoS class counts — mock: hardcoded, real: from realPods (categorical, not filterable by ns)
  const podsByQoS = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("Guaranteed", 45, 5, mockTimeOpts.value),
        generateChartSeries("Burstable", 85, 10, mockTimeOpts.value),
        generateChartSeries("BestEffort", 26, 5, mockTimeOpts.value),
      ];
    return k8sStore.podsQoSData.length > 0 ? k8sStore.podsQoSData : [];
  });

  // Container status — mock: hardcoded, real: from ClickHouse (categorical, not filterable by ns)
  const containerStatus = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("Running", 280, 15, mockTimeOpts.value),
        generateChartSeries("Waiting", 12, 5, mockTimeOpts.value),
        generateChartSeries("Terminated", 8, 3, mockTimeOpts.value),
      ];
    return k8sStore.podsStatusReason.length > 0 ? k8sStore.podsStatusReason : [];
  });

  return {
    podStats,
    podHealth,
    podTimeSeries,
    cpuUsageByPod,
    memoryUsageByPod,
    cpuThrottled,
    memoryWorkingSet,
    restartsByPod,
    oomKilledPods,
    podsByQoS,
    containerStatus,
  };
}
