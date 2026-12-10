/**
 * useNodeSeries — capacity aggregates, node stats and time-series (mock +
 * ClickHouse) for the Kubernetes Nodes page charts.
 *
 * Extracted from useNodesData; behavior is identical to the original inline
 * computeds. All series derive from the shared `filteredActualNodes` source so
 * charts and table stay in sync.
 */
import { computed } from "vue";
import type { ComputedRef } from "vue";
import { generateChartSeries } from "@/utils/telemetry";
import { useKubernetesStore } from "@/store";
import config from "@/config";

type ChartSeriesTimeOpts = Parameters<typeof generateChartSeries>[3];
type KubernetesStore = ReturnType<typeof useKubernetesStore>;

interface UseNodeSeriesDeps {
  filteredActualNodes: ComputedRef<any[]>;
  mockTimeOpts: ComputedRef<ChartSeriesTimeOpts>;
  k8sStore: KubernetesStore;
}

export function useNodeSeries(deps: UseNodeSeriesDeps) {
  const { filteredActualNodes, mockTimeOpts, k8sStore } = deps;

  // Node stats - computed from filtered nodes
  const nodeStats = computed(() => {
    const nodes = filteredActualNodes.value;
    const total = nodes.length;
    const ready = nodes.filter((n) => n.status === "Ready").length;
    const notReady = total - ready;
    const masters = nodes.filter(
      (n) => n.roles.includes("control-plane") || n.roles.includes("master"),
    ).length;
    const workers = total - masters;

    return { total, ready, notReady, masters, workers };
  });

  // Helper to parse CPU capacity string to number
  function parseCpuCapacity(cpu: string): number {
    const match = cpu.match(/^(\d+)/);
    return match ? parseInt(match[1], 10) : 0;
  }

  // Helper to parse memory strings like "32Gi" to numbers (in Gi)
  function parseMemory(mem: string): number {
    const match = mem.match(/^(\d+(?:\.\d+)?)(Gi|Mi|Ki)?$/);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2] || "Gi";
    if (unit === "Mi") return value / 1024;
    if (unit === "Ki") return value / (1024 * 1024);
    return value;
  }

  // CPU capacity data - aggregated from filtered nodes
  const cpuCapacity = computed(() => {
    const nodes = filteredActualNodes.value;
    if (nodes.length === 0) return { used: 0, total: 0, percentage: 0 };

    const total = nodes.reduce(
      (sum, n) => sum + parseCpuCapacity(n.cpu.capacity),
      0,
    );
    const used = nodes.reduce(
      (sum, n) =>
        sum + (parseCpuCapacity(n.cpu.capacity) * n.cpu.usagePercent) / 100,
      0,
    );
    const percentage = total > 0 ? Math.round((used / total) * 100) : 0;

    return { used: Math.round(used * 10) / 10, total, percentage };
  });

  // Memory capacity data - aggregated from filtered nodes
  const memoryCapacity = computed(() => {
    const nodes = filteredActualNodes.value;
    if (nodes.length === 0) return { used: 0, total: 0, percentage: 0 };

    const total = nodes.reduce(
      (sum, n) => sum + parseMemory(n.memory.capacity),
      0,
    );
    const used = nodes.reduce(
      (sum, n) =>
        sum + (parseMemory(n.memory.capacity) * n.memory.usagePercent) / 100,
      0,
    );
    const percentage =
      total > 0 ? Math.round((used / total) * 100 * 100) / 100 : 0;

    return {
      used: Math.round(used * 100) / 100,
      total: Math.round(total),
      percentage,
    };
  });

  // Node time series — mock: with variance, real: from ClickHouse overview store
  const nodeTimeSeries = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      const readyCount = nodes.filter((n) => n.status === "Ready").length;
      const notReadyCount = nodes.length - readyCount;
      return [
        generateChartSeries(
          "Ready",
          readyCount,
          Math.max(1, readyCount * 0.1),
          mockTimeOpts.value,
        ),
        generateChartSeries(
          "Not Ready",
          notReadyCount,
          Math.max(0.5, notReadyCount * 0.1),
          mockTimeOpts.value,
        ),
      ];
    }
    // Real: use resource count time-series from ClickHouse overview
    return k8sStore.resourceCountTimeSeries.length > 0
      ? k8sStore.resourceCountTimeSeries
      : [];
  });

  // Get short node name for display
  function getShortNodeName(fullName: string): string {
    // Extract last part of node name (e.g., "ip-10-0-1-101.us-west-2..." -> "node-101")
    const match = fullName.match(/(\d+)\..*\.compute\.internal$/);
    return match ? `node-${match[1]}` : fullName.substring(0, 15);
  }

  // Resources data — real mode: from ClickHouse MV via store (respects global interval)
  const cpuByNode = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      return nodes.map((node) =>
        generateChartSeries(
          getShortNodeName(node.name),
          node.cpu.usagePercent,
          10,
          mockTimeOpts.value,
        ),
      );
    }
    // Real: use per-node time series from dedicated metrics endpoint
    if (k8sStore.nodeMetricsCpu.length > 0) {
      return k8sStore.nodeMetricsCpu.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    // Fallback: cpuByInstance from overview (may be time series or snapshot)
    if (k8sStore.cpuByInstance.length > 0) {
      return k8sStore.cpuByInstance.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    return [];
  });

  const memoryByNode = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      return nodes.map((node) =>
        generateChartSeries(
          getShortNodeName(node.name),
          node.memory.usagePercent,
          8,
          mockTimeOpts.value,
        ),
      );
    }
    if (k8sStore.nodeMetricsMemory.length > 0) {
      return k8sStore.nodeMetricsMemory.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    if (k8sStore.memoryByInstance.length > 0) {
      return k8sStore.memoryByInstance.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    return [];
  });

  const diskByNode = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      return nodes.map((node) =>
        generateChartSeries(
          getShortNodeName(node.name),
          30 + Math.random() * 40,
          5,
          mockTimeOpts.value,
        ),
      );
    }
    if (k8sStore.diskByNode.length > 0) {
      return k8sStore.diskByNode.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    return [];
  });

  const networkByNode = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      const displayNodes = nodes.slice(0, 2);
      return displayNodes.flatMap((node) => [
        generateChartSeries(
          `${getShortNodeName(node.name)} RX`,
          100 + Math.random() * 100,
          30,
          mockTimeOpts.value,
        ),
        generateChartSeries(
          `${getShortNodeName(node.name)} TX`,
          80 + Math.random() * 80,
          25,
          mockTimeOpts.value,
        ),
      ]);
    }
    if (k8sStore.networkByNode.length > 0) {
      return k8sStore.networkByNode.map((s) => ({
        ...s,
        name: getShortNodeName(s.name),
      }));
    }
    return [];
  });

  // Conditions data — ClickHouse time-series (real) or mock from store snapshot
  const diskPressure = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      if (nodes.length === 0) return [];
      return nodes.map((node) =>
        generateChartSeries(getShortNodeName(node.name), node.conditions.DiskPressure ? 1 : 0, 0.3, mockTimeOpts.value),
      );
    }
    // Real: ClickHouse node condition time-series
    return k8sStore.nodeCondDiskPressure;
  });

  const memoryPressure = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      if (nodes.length === 0) return [];
      return nodes.map((node) =>
        generateChartSeries(getShortNodeName(node.name), node.conditions.MemoryPressure ? 1 : 0, 0.3, mockTimeOpts.value),
      );
    }
    // Real: ClickHouse node condition time-series
    return k8sStore.nodeCondMemPressure;
  });

  const pidPressure = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      if (nodes.length === 0) return [];
      return nodes.map((node) =>
        generateChartSeries(getShortNodeName(node.name), node.conditions.PIDPressure ? 1 : 0, 0.2, mockTimeOpts.value),
      );
    }
    // Real: ClickHouse node condition time-series
    return k8sStore.nodeCondPidPressure;
  });

  const networkUnavailable = computed(() => {
    if (config.useMock) {
      const nodes = filteredActualNodes.value;
      if (nodes.length === 0) return [];
      return nodes.map((node) =>
        generateChartSeries(getShortNodeName(node.name), node.conditions.NetworkUnavailable ? 1 : 0, 0.1, mockTimeOpts.value),
      );
    }
    // Real: ClickHouse node condition time-series
    return k8sStore.nodeCondNetUnavailable;
  });

  return {
    nodeStats,
    cpuCapacity,
    memoryCapacity,
    nodeTimeSeries,
    cpuByNode,
    memoryByNode,
    diskByNode,
    networkByNode,
    diskPressure,
    memoryPressure,
    pidPressure,
    networkUnavailable,
  };
}
