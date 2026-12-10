/**
 * useNamespaceSeries — stat aggregates, resource quotas and chart time-series
 * for the K8S Namespace page.
 *
 * Extracted verbatim from namespace.vue. Behavior and mock/real branching are
 * identical to the original.
 */
import { computed } from "vue";
import type { ComputedRef, Ref } from "vue";
import { generateChartSeries } from "@/utils/telemetry";
import config from "@/config";
import type { useKubernetesStore } from "@/store";

interface UseNamespaceSeriesArgs {
  k8sStore: ReturnType<typeof useKubernetesStore>;
  mockTimeOpts: ComputedRef<{ start: number; end: number }>;
  filteredLiveNamespaces: ComputedRef<any[]>;
  liveNamespaces: Ref<any[]>;
}

export function useNamespaceSeries(args: UseNamespaceSeriesArgs) {
  const { k8sStore, mockTimeOpts, filteredLiveNamespaces, liveNamespaces } =
    args;

  // Namespace stats — derived from filteredLiveNamespaces
  const namespaceStats = computed(() => {
    const ns = filteredLiveNamespaces.value;
    if (config.useMock) {
      const active = ns.filter((n: any) => n.status === "Active").length;
      const terminating = ns.filter(
        (n: any) => n.status === "Terminating",
      ).length;
      return { total: ns.length, active, terminating };
    }
    const active = ns.filter((n: any) => n.status === "Active").length;
    const terminating = ns.filter(
      (n: any) => n.status === "Terminating",
    ).length;
    return {
      total: ns.length || (k8sStore.overviewData?.namespaces ?? 0),
      active,
      terminating,
    };
  });

  // Quota — mock: hardcoded, real: aggregate from live namespace resource quotas
  const cpuQuota = computed(() => {
    if (config.useMock) return { used: 45.2, hard: 100, percentage: 45.2 };
    const ns = liveNamespaces.value;
    if (ns.length === 0) return { used: 0, hard: 0, percentage: 0 };
    let usedTotal = 0;
    let hardTotal = 0;
    for (const n of ns) {
      const q = n.resourceQuota;
      if (q?.cpu) {
        usedTotal += q.cpu.used ?? 0;
        hardTotal += q.cpu.hard ?? 0;
      }
    }
    // Fallback: estimate from overview data if no quota info
    if (hardTotal === 0 && k8sStore.overviewData) {
      const cpu = k8sStore.overviewData.cpuUsage;
      if (cpu) {
        usedTotal = cpu.real ?? 0;
        hardTotal = cpu.total ?? 0;
      }
    }
    const pct =
      hardTotal > 0 ? Math.round((usedTotal / hardTotal) * 1000) / 10 : 0;
    return {
      used: Math.round(usedTotal * 10) / 10,
      hard: Math.round(hardTotal * 10) / 10,
      percentage: pct,
    };
  });

  const memoryQuota = computed(() => {
    if (config.useMock) return { used: 38.5, hard: 100, percentage: 38.5 };
    const ns = liveNamespaces.value;
    if (ns.length === 0) return { used: 0, hard: 0, percentage: 0 };
    let usedTotal = 0;
    let hardTotal = 0;
    for (const n of ns) {
      const q = n.resourceQuota;
      if (q?.memory) {
        usedTotal += q.memory.used ?? 0;
        hardTotal += q.memory.hard ?? 0;
      }
    }
    // Fallback: estimate from overview data
    if (hardTotal === 0 && k8sStore.overviewData) {
      const ram = k8sStore.overviewData.ramUsage;
      if (ram) {
        usedTotal = ram.real ?? 0;
        hardTotal = ram.total ?? 0;
      }
    }
    const pct =
      hardTotal > 0 ? Math.round((usedTotal / hardTotal) * 1000) / 10 : 0;
    return {
      used: Math.round(usedTotal * 10) / 10,
      hard: Math.round(hardTotal * 10) / 10,
      percentage: pct,
    };
  });

  // Namespace time series — mock: with variance, real: from ClickHouse overview store
  const namespaceTimeSeries = computed(() => {
    if (config.useMock) {
      return [
        generateChartSeries("Active", 10, 2, mockTimeOpts.value),
        generateChartSeries("Terminating", 1, 1, mockTimeOpts.value),
        generateChartSeries("Failed", 1, 1, mockTimeOpts.value),
      ];
    }
    // Real: use resource count time-series from ClickHouse overview
    return k8sStore.resourceCountTimeSeries.length > 0
      ? k8sStore.resourceCountTimeSeries
      : [];
  });

  const cpuByNamespace = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("default", 25, 5, mockTimeOpts.value),
        generateChartSeries("kube-system", 15, 3, mockTimeOpts.value),
        generateChartSeries("monitoring", 12, 4, mockTimeOpts.value),
        generateChartSeries("production", 35, 8, mockTimeOpts.value),
      ];
    // Use pod count per namespace from k8s store (populated via overview endpoint)
    return k8sStore.cpuByNamespace.length > 0 ? k8sStore.cpuByNamespace : [];
  });

  const memoryByNamespace = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("default", 2048, 200, mockTimeOpts.value),
        generateChartSeries("kube-system", 1024, 150, mockTimeOpts.value),
        generateChartSeries("monitoring", 1536, 180, mockTimeOpts.value),
        generateChartSeries("production", 3072, 300, mockTimeOpts.value),
      ];
    return k8sStore.memoryByNamespace.length > 0
      ? k8sStore.memoryByNamespace
      : [];
  });

  const podsByNamespace = computed(() => {
    const ns = filteredLiveNamespaces.value;
    if (config.useMock) {
      return ns.map((n: any) =>
        generateChartSeries(
          n.name,
          n.podCount ?? Math.floor(Math.random() * 40) + 5,
          3,
          mockTimeOpts.value,
        ),
      );
    }
    // Real: prefer CH time-series (accumulated gauge)
    return k8sStore.nsPodCountTs.length > 0 ? k8sStore.nsPodCountTs : [];
  });

  const resourceQuotaUsage = computed(() =>
    config.useMock
      ? [
          generateChartSeries("CPU Used", 45, 8, mockTimeOpts.value),
          generateChartSeries("CPU Requests", 60, 5, mockTimeOpts.value),
          generateChartSeries("Memory Used", 38, 6, mockTimeOpts.value),
          generateChartSeries("Memory Requests", 50, 4, mockTimeOpts.value),
        ]
      : [],
  );

  const deploymentsByNamespace = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("default", 5, 1, mockTimeOpts.value),
        generateChartSeries("kube-system", 8, 1, mockTimeOpts.value),
        generateChartSeries("monitoring", 3, 1, mockTimeOpts.value),
        generateChartSeries("production", 12, 2, mockTimeOpts.value),
      ];
    // Real: prefer CH time-series (accumulated gauge)
    return k8sStore.nsDeployCountTs.length > 0 ? k8sStore.nsDeployCountTs : [];
  });

  const servicesByNamespace = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("default", 8, 2, mockTimeOpts.value),
        generateChartSeries("kube-system", 12, 1, mockTimeOpts.value),
        generateChartSeries("monitoring", 5, 1, mockTimeOpts.value),
        generateChartSeries("production", 20, 3, mockTimeOpts.value),
      ];
    return k8sStore.nsServiceCountTs.length > 0
      ? k8sStore.nsServiceCountTs
      : [];
  });

  const ingressByNamespace = computed(() => {
    if (config.useMock)
      return [
        generateChartSeries("default", 2, 1, mockTimeOpts.value),
        generateChartSeries("production", 8, 2, mockTimeOpts.value),
        generateChartSeries("staging", 4, 1, mockTimeOpts.value),
      ];
    return k8sStore.nsIngressCountTs.length > 0
      ? k8sStore.nsIngressCountTs
      : [];
  });

  const configMapsByNamespace = computed(() => {
    if (config.useMock) {
      return [
        generateChartSeries("default", 10, 2, mockTimeOpts.value),
        generateChartSeries("kube-system", 25, 3, mockTimeOpts.value),
        generateChartSeries("monitoring", 8, 2, mockTimeOpts.value),
        generateChartSeries("production", 15, 3, mockTimeOpts.value),
      ];
    }
    // Real: no ClickHouse time-series for ConfigMaps per namespace yet
    return [];
  });

  return {
    namespaceStats,
    cpuQuota,
    memoryQuota,
    namespaceTimeSeries,
    cpuByNamespace,
    memoryByNamespace,
    podsByNamespace,
    resourceQuotaUsage,
    deploymentsByNamespace,
    servicesByNamespace,
    ingressByNamespace,
    configMapsByNamespace,
  };
}
