import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { GetKubernetesOverviewQuery } from "../queries";
import {
  IClusterRepository,
  CLUSTER_REPOSITORY,
  INodeRepository,
  NODE_REPOSITORY,
  IPodRepository,
  POD_REPOSITORY,
  INamespaceRepository,
  NAMESPACE_REPOSITORY,
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
  IKubernetesServiceRepository,
  KUBERNETES_SERVICE_REPOSITORY,
  IPersistentVolumeRepository,
  PV_REPOSITORY,
} from "../../domain/repositories";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

// ── CPU / memory capacity parsers ──────────────────────────────────────────

/** Parse Kubernetes CPU capacity string → whole cores (number) */
function parseCpuCores(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("m")) return parseInt(raw, 10) / 1000;
  if (raw.endsWith("n")) return parseInt(raw, 10) / 1_000_000_000;
  return parseInt(raw, 10) || 0;
}

/** Parse Kubernetes memory capacity string → GiB (number) */
function parseMemoryGiB(raw: string | undefined): number {
  if (!raw) return 0;
  if (raw.endsWith("Ki")) return parseInt(raw, 10) / (1024 * 1024);
  if (raw.endsWith("Mi")) return parseInt(raw, 10) / 1024;
  if (raw.endsWith("Gi")) return parseInt(raw, 10);
  if (raw.endsWith("Ti")) return parseInt(raw, 10) * 1024;
  if (raw.endsWith("k") || raw.endsWith("K"))
    return parseInt(raw, 10) / (1024 * 1024);
  if (raw.endsWith("M")) return parseInt(raw, 10) / 1024;
  if (raw.endsWith("G")) return parseInt(raw, 10) * (1000 / 1024);
  // Plain bytes
  return parseInt(raw, 10) / (1024 * 1024 * 1024) || 0;
}

// ── Response shape (mirrors frontend K8sOverviewResponse) ─────────────────

interface TimeSeriesPoint {
  name: string;
  data: Array<[number, number]>;
}

interface K8sOverviewDto {
  clusterInfo: {
    name: string;
    version: string;
    platform: string;
    region: string;
    provider: string;
    apiServerUrl: string;
    createdAt: string;
  };
  cpuUsage: { real: number; requests: number; limits: number; total: number };
  ramUsage: { real: number; requests: number; limits: number; total: number };
  nodes: number;
  namespaces: number;
  runningPods: number;
  services: number;
  deployments: number;
  resourceCounts: Array<{ name: string; value: number; color: string }>;
}

interface K8sStatCardDto {
  title: string;
  value: number | string;
  unit?: string;
  icon: string;
  trend?: "up" | "down" | "stable";
  statusColor?: "success" | "warning" | "error" | "info";
  color: "primary" | "success" | "warning" | "error" | "info";
}

export interface K8sOverviewResponse {
  overview: K8sOverviewDto;
  statCards: K8sStatCardDto[];
  cpuUsagePercentages: { real: number; requests: number; limits: number };
  ramUsagePercentages: { real: number; requests: number; limits: number };
  resourceCountTimeSeries: TimeSeriesPoint[];
  clusterCpuUtilization: TimeSeriesPoint[];
  clusterMemoryUtilization: TimeSeriesPoint[];
  cpuByNamespace: TimeSeriesPoint[];
  memoryByNamespace: TimeSeriesPoint[];
  cpuByInstance: TimeSeriesPoint[];
  memoryByInstance: TimeSeriesPoint[];
  diskByNode: TimeSeriesPoint[];
  networkByNode: TimeSeriesPoint[];
  cpuThrottledByNamespace: TimeSeriesPoint[];
  cpuThrottledByInstance: TimeSeriesPoint[];
  podsQoSData: TimeSeriesPoint[];
  podsStatusReason: TimeSeriesPoint[];
  oomEventsByNamespace: TimeSeriesPoint[];
  containerRestarts: TimeSeriesPoint[];
  networkByDevice: TimeSeriesPoint[];
  networkPacketsDropped: TimeSeriesPoint[];
  networkByNamespace: TimeSeriesPoint[];
  networkRxByNamespace: TimeSeriesPoint[];
  networkTxByNamespace: TimeSeriesPoint[];
  networkByInstance: TimeSeriesPoint[];
  networkByInstanceK8sProd: TimeSeriesPoint[];
  // HPA
  hpaTimeSeries: TimeSeriesPoint[];
  hpaMinMaxTimeSeries: TimeSeriesPoint[];
  hpaConditionTimeSeries: TimeSeriesPoint[];
  hpaTotalCount: number;
  // VPA (Vertical Pod Autoscaler) — recommendation target CPU / memory per VPA.
  // Empty when no VPA CRD is installed / no k8s.vpa.* metrics are ingested.
  vpaTargetCpuTimeSeries: TimeSeriesPoint[];
  vpaTargetMemoryTimeSeries: TimeSeriesPoint[];
  vpaTotalCount: number;
  // PDB
  pdbTimeSeries: TimeSeriesPoint[];
  pdbTotalDisruptionsAllowed: number;
  // Memory working set (Kubelet /stats/summary)
  memoryWorkingSetByPod: TimeSeriesPoint[];
  // Per-pod CPU/memory/throttle/OOM (pod-granularity for pods view)
  cpuByPod: TimeSeriesPoint[];
  memoryByPod: TimeSeriesPoint[];
  cpuThrottledByPod: TimeSeriesPoint[];
  oomKilledByPod: TimeSeriesPoint[];
  // Node conditions from ClickHouse (K8S10030-K8S10033)
  nodeConditionDiskPressure: TimeSeriesPoint[];
  nodeConditionMemoryPressure: TimeSeriesPoint[];
  nodeConditionPidPressure: TimeSeriesPoint[];
  nodeConditionNetworkUnavailable: TimeSeriesPoint[];
  // Namespace workload gauges (accumulated in CH)
  podsByNamespace: TimeSeriesPoint[];
  deploymentsByNamespace: TimeSeriesPoint[];
  servicesByNamespace: TimeSeriesPoint[];
  ingressByNamespace: TimeSeriesPoint[];
  // Deployment replica gauges (accumulated in CH)
  deploymentDesiredReplicas: TimeSeriesPoint[];
  deploymentAvailableReplicas: TimeSeriesPoint[];
  deploymentUnavailableReplicas: TimeSeriesPoint[];
  deploymentUpdatedReplicas: TimeSeriesPoint[];
  // PV gauges (accumulated in CH)
  pvPhaseTimeSeries: TimeSeriesPoint[];
  pvStorageClassTimeSeries: TimeSeriesPoint[];
  pvCapacityByClassTimeSeries: TimeSeriesPoint[];
  pvUsageByNamespaceTimeSeries: TimeSeriesPoint[];
  pvInodesUsedByNsTimeSeries: TimeSeriesPoint[];
}

import { CHART_COLORS as RESOURCE_COLORS } from "@/shared/utils/chart-colors";

// ── Step size for toStartOfInterval on raw table (resource count queries) ────
function getStepSql(interval: string): string {
  switch (interval) {
    case "5m":
    case "15m":
    case "30m":
      return "1 MINUTE";
    case "3h":
      return "5 MINUTE";
    case "6h":
      return "10 MINUTE";
    case "12h":
      return "20 MINUTE";
    case "24h":
      return "1 HOUR";
    case "2d":
      return "2 HOUR";
    case "7d":
      return "6 HOUR";
    case "14d":
      return "12 HOUR";
    case "30d":
      return "1 DAY";
    case "90d":
      return "3 DAY";
    default:
      return "1 MINUTE"; // 1h default
  }
}

// ── ClickHouse MV selector based on interval param ───────────────────────────
interface MvConfig {
  mv: string; // MV table suffix (qualified separately)
  timeCol: string; // Group-by / ORDER BY column name
  intervalSql: string; // SQL interval expression
}

function getMvConfig(interval: string): MvConfig {
  switch (interval) {
    case "5m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "5 MINUTE",
      };
    case "15m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "15 MINUTE",
      };
    case "30m":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "30 MINUTE",
      };
    case "3h":
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "3 HOUR",
      };
    case "6h":
      return {
        mv: "kubernetes_metrics_1h",
        timeCol: "hour",
        intervalSql: "6 HOUR",
      };
    case "12h":
      return {
        mv: "kubernetes_metrics_1h",
        timeCol: "hour",
        intervalSql: "12 HOUR",
      };
    case "24h":
      return {
        mv: "kubernetes_metrics_6h",
        timeCol: "six_hours",
        intervalSql: "24 HOUR",
      };
    case "2d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "2 DAY",
      };
    case "7d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "7 DAY",
      };
    case "14d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "14 DAY",
      };
    case "30d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "30 DAY",
      };
    case "90d":
      return {
        mv: "kubernetes_metrics_1d",
        timeCol: "day",
        intervalSql: "90 DAY",
      };
    default:
      return {
        mv: "kubernetes_metrics_1m",
        timeCol: "one_minute",
        intervalSql: "1 HOUR",
      };
  }
}

@QueryHandler(GetKubernetesOverviewQuery)
export class GetKubernetesOverviewHandler implements IQueryHandler<GetKubernetesOverviewQuery> {
  private readonly logger = new Logger(GetKubernetesOverviewHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(
    @Inject(CLUSTER_REPOSITORY)
    private readonly clusterRepository: IClusterRepository,
    @Inject(NODE_REPOSITORY)
    private readonly nodeRepository: INodeRepository,
    @Inject(POD_REPOSITORY)
    private readonly podRepository: IPodRepository,
    @Inject(NAMESPACE_REPOSITORY)
    private readonly namespaceRepository: INamespaceRepository,
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deploymentRepository: IDeploymentRepository,
    @Inject(KUBERNETES_SERVICE_REPOSITORY)
    private readonly serviceRepository: IKubernetesServiceRepository,
    @Inject(PV_REPOSITORY)
    private readonly pvRepository: IPersistentVolumeRepository,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(
    query: GetKubernetesOverviewQuery,
  ): Promise<K8sOverviewResponse> {
    const cacheKey = MetricsCache.buildKey({
      org: query.organizationId,
      ws: query.workspaceId,
      cluster: query.clusterId,
      interval: query.interval,
      ns: query.namespace,
      node: query.node,
    });
    const cached = this.cache.get<K8sOverviewResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetKubernetesOverviewQuery,
  ): Promise<K8sOverviewResponse> {
    // 1. Fetch all registered clusters
    const { clusters } = await this.clusterRepository.findAll(
      {
        organizationId: query.organizationId,
        workspaceId: query.workspaceId,
      },
      { page: 1, limit: 10000 },
    );

    // Filter to a specific cluster if requested
    const targetClusters = query.clusterId
      ? clusters.filter((c) => c.getId().toString() === query.clusterId)
      : clusters;

    if (targetClusters.length === 0) {
      return this.emptyResponse();
    }

    // 2. Aggregate data across clusters
    let totalCpuCores = 0;
    let totalMemoryGiB = 0;
    let totalNodes = 0;
    let readyNodes = 0;
    let totalPods = 0;
    let runningPods = 0;
    let totalNamespaces = 0;
    let totalDeployments = 0;
    let totalServices = 0;

    const qosCount: Record<string, number> = {
      Guaranteed: 0,
      Burstable: 0,
      BestEffort: 0,
    };
    const podPhaseCount: Record<string, number> = {
      Running: 0,
      Pending: 0,
      Failed: 0,
      Succeeded: 0,
    };
    // Track container restarts per pod name for time-series
    const podRestartMap: Record<string, number> = {};

    // For per-namespace and per-instance chart series
    const namespaceIdToName: Record<string, string> = {};
    const namespacePodCount: Record<string, number> = {};
    // Gauge tracking: per-namespace workload counts
    const namespaceDeploymentCount: Record<string, number> = {};
    const namespaceServiceCount: Record<string, number> = {};
    // Gauge tracking: deployment replicas
    const deploymentReplicaMap: Record<string, { desired: number; available: number; unavailable: number; updated: number }> = {};
    // Gauge tracking: PV status
    const pvPhaseCount: Record<string, number> = { Bound: 0, Available: 0, Released: 0, Failed: 0, Pending: 0 };
    const pvStorageClassCount: Record<string, number> = {};
    const pvCapacityByClass: Record<string, number> = {}; // GiB
    const pvUsageByNamespace: Record<string, number> = {}; // GiB (bound PVCs)
    const nodeCapacityCpu: Array<{ name: string; cores: number }> = [];
    const nodeCapacityMem: Array<{ name: string; gib: number }> = [];
    // Capacity lookup maps for ClickHouse % calculations
    const nodeCpuCapMap: Record<string, number> = {}; // name → cores
    const nodeMemCapMapBytes: Record<string, number> = {}; // name → bytes

    // Use the first cluster for cluster info display
    const primaryCluster = targetClusters[0];

    for (const cluster of targetClusters) {
      const clusterId = cluster.getId().toString();

      // Nodes
      const nodes = await this.nodeRepository.findByClusterId(clusterId);
      totalNodes += nodes.length;
      for (const node of nodes) {
        if (node.isReady()) readyNodes++;
        const cpuCores = parseCpuCores(node.getCpuCapacity());
        const memGiB = parseMemoryGiB(node.getMemoryCapacity());
        totalCpuCores += cpuCores;
        totalMemoryGiB += memGiB;
        if (cpuCores > 0) {
          nodeCapacityCpu.push({ name: node.getName(), cores: cpuCores });
          nodeCpuCapMap[node.getName()] = cpuCores;
        }
        if (memGiB > 0) {
          nodeCapacityMem.push({ name: node.getName(), gib: memGiB });
          nodeMemCapMapBytes[node.getName()] = memGiB * 1024 * 1024 * 1024;
        }
      }

      // Namespaces — build ID→name map first so pods can use it
      const namespaces =
        await this.namespaceRepository.findByClusterId(clusterId);
      totalNamespaces += namespaces.length;
      for (const ns of namespaces) {
        namespaceIdToName[ns.getId().toString()] = ns.getName();
      }

      // Pods
      const podResult = await this.podRepository.findByClusterId(clusterId, {
        page: 1,
        limit: 50000,
      });
      totalPods += podResult.total;
      for (const pod of podResult.pods) {
        const phase = pod.getPhase();
        podPhaseCount[phase] = (podPhaseCount[phase] ?? 0) + 1;
        if (phase === "Running") runningPods++;
        const qos = pod.getQosClass() ?? "BestEffort";
        qosCount[qos] = (qosCount[qos] ?? 0) + 1;
        const restarts = pod.getRestartCount();
        if (restarts > 0) {
          podRestartMap[pod.getName()] = restarts;
        }
        // Track pod count per namespace
        const nsId = (pod as any).getNamespaceId?.() ?? "";
        const nsName = namespaceIdToName[nsId] ?? nsId;
        if (nsName)
          namespacePodCount[nsName] = (namespacePodCount[nsName] ?? 0) + 1;
      }

      // Deployments — track replicas + per-namespace counts
      const depResult = await this.deploymentRepository.findByClusterId(
        clusterId,
        {
          page: 1,
          limit: 10000,
        },
      );
      totalDeployments += depResult.total;
      for (const dep of depResult.deployments ?? []) {
        const depNsId = dep.getNamespaceId?.() ?? "";
        const depNsName = namespaceIdToName[depNsId] ?? depNsId;
        if (depNsName)
          namespaceDeploymentCount[depNsName] = (namespaceDeploymentCount[depNsName] ?? 0) + 1;
        deploymentReplicaMap[dep.getName()] = {
          desired: dep.getReplicas(),
          available: dep.getAvailableReplicas(),
          unavailable: dep.getUnavailableReplicas(),
          updated: dep.getUpdatedReplicas(),
        };
      }

      // Services — count per namespace (service entity has getNamespaceId)
      const svcCount = await this.serviceRepository.countByClusterId(clusterId);
      totalServices += svcCount;

      // PVs — track phase, storage class, capacity
      try {
        const pvResult = await this.pvRepository.findByClusterId(clusterId, { page: 1, limit: 10000 });
        const pvs = pvResult.pvs ?? [];
        for (const pv of pvs) {
          const phase = pv.getPhase() ?? "Unknown";
          pvPhaseCount[phase] = (pvPhaseCount[phase] ?? 0) + 1;
          const sc = pv.getStorageClassName() || "default";
          pvStorageClassCount[sc] = (pvStorageClassCount[sc] ?? 0) + 1;
          const capGiB = pv.getCapacityBytes() / (1024 ** 3);
          pvCapacityByClass[sc] = (pvCapacityByClass[sc] ?? 0) + capGiB;
          // Track usage by namespace for bound PVs (from claim namespace)
          if (phase === "Bound") {
            const claimNs = (pv as any).getClaimNamespace?.() ?? (pv as any).claimNamespace ?? "";
            if (claimNs) {
              pvUsageByNamespace[claimNs] = (pvUsageByNamespace[claimNs] ?? 0) + capGiB;
            }
          }
        }
      } catch (pvErr) {
        this.logger.debug(`PV fetch skipped for cluster ${clusterId}: ${pvErr}`);
      }
    }

    // 3. Compute rounded values
    totalCpuCores = Math.round(totalCpuCores * 100) / 100;
    totalMemoryGiB = Math.round(totalMemoryGiB * 100) / 100;

    // 3b. Query ClickHouse for actual CPU/memory usage metrics
    let realCpuCores = 0;
    let realMemoryBytes = 0;
    let requestsCpuCores = 0;
    let limitsCpuCores = 0;
    let requestsMemoryBytes = 0;
    let limitsMemoryBytes = 0;
    const clusterCpuUtilization: TimeSeriesPoint[] = [];
    const clusterMemoryUtilization: TimeSeriesPoint[] = [];
    let cpuByInstanceReal: TimeSeriesPoint[] = [];
    let memByInstanceReal: TimeSeriesPoint[] = [];
    let diskByNodeReal: TimeSeriesPoint[] = [];
    let networkByNodeReal: TimeSeriesPoint[] = [];
    let cpuByNamespaceReal: TimeSeriesPoint[] = [];
    let memByNamespaceReal: TimeSeriesPoint[] = [];
    let networkByNamespaceReal: TimeSeriesPoint[] = [];
    let networkRxByNamespaceReal: TimeSeriesPoint[] = [];
    let networkTxByNamespaceReal: TimeSeriesPoint[] = [];
    let networkByInstanceReal: TimeSeriesPoint[] = [];
    let oomEventsByNamespaceReal: TimeSeriesPoint[] = [];
    // HPA / PDB
    let hpaTimeSeriesReal: TimeSeriesPoint[] = [];
    let hpaMinMaxTimeSeriesReal: TimeSeriesPoint[] = [];
    let hpaConditionTimeSeriesReal: TimeSeriesPoint[] = [];
    let hpaTotalCount = 0;
    // VPA
    let vpaTargetCpuTimeSeriesReal: TimeSeriesPoint[] = [];
    let vpaTargetMemoryTimeSeriesReal: TimeSeriesPoint[] = [];
    let vpaTotalCount = 0;
    let pdbTimeSeriesReal: TimeSeriesPoint[] = [];
    // Network packet drops
    let networkPacketsDroppedReal: TimeSeriesPoint[] = [];
    let pdbTotalDisruptionsAllowed = 0;
    // Memory working set (Kubelet /stats/summary)
    let memWorkingSetByPodReal: TimeSeriesPoint[] = [];
    // Per-pod CPU/memory/throttle/OOM
    let cpuByPodReal: TimeSeriesPoint[] = [];
    let memoryByPodReal: TimeSeriesPoint[] = [];
    let cpuThrottledByPodReal: TimeSeriesPoint[] = [];
    let oomKilledByPodReal: TimeSeriesPoint[] = [];
    // Resource count time series (from CH distinct resource counting)
    let resourceCountTsFromCh: TimeSeriesPoint[] = [];
    // CPU throttled (from CH cgroup metrics if available)
    let cpuThrottledByNsReal: TimeSeriesPoint[] = [];
    let cpuThrottledByInstReal: TimeSeriesPoint[] = [];
    // Node conditions from ClickHouse
    let nodeCondDiskPressure: TimeSeriesPoint[] = [];
    let nodeCondMemPressure: TimeSeriesPoint[] = [];
    let nodeCondPidPressure: TimeSeriesPoint[] = [];
    let nodeCondNetUnavailable: TimeSeriesPoint[] = [];
    // Gauge time-series from ClickHouse (QoS, phase, restarts)
    let qosTimeSeriesFromCh: TimeSeriesPoint[] = [];
    let phaseTimeSeriesFromCh: TimeSeriesPoint[] = [];
    let restartsTimeSeriesFromCh: TimeSeriesPoint[] = [];
    // Gauge time-series: namespace workloads
    let nsPodCountTsFromCh: TimeSeriesPoint[] = [];
    let nsDeployCountTsFromCh: TimeSeriesPoint[] = [];
    let nsServiceCountTsFromCh: TimeSeriesPoint[] = [];
    let nsIngressCountTsFromCh: TimeSeriesPoint[] = [];
    // Gauge time-series: deployment replicas
    let depDesiredTsFromCh: TimeSeriesPoint[] = [];
    let depAvailableTsFromCh: TimeSeriesPoint[] = [];
    let depUnavailableTsFromCh: TimeSeriesPoint[] = [];
    let depUpdatedTsFromCh: TimeSeriesPoint[] = [];
    // Gauge time-series: PV
    let pvPhaseTsFromCh: TimeSeriesPoint[] = [];
    let pvStorageClassTsFromCh: TimeSeriesPoint[] = [];
    let pvCapacityByClassTsFromCh: TimeSeriesPoint[] = [];
    let pvUsageByNsTsFromCh: TimeSeriesPoint[] = [];
    let pvInodesUsedByNsTsFromCh: TimeSeriesPoint[] = [];

    const { mv, timeCol, intervalSql } = getMvConfig(query.interval);
    const stepSql = getStepSql(query.interval);
    const clusterIdList = targetClusters
      .map((c) => `'${c.getId().toString()}'`)
      .join(", ");
    const totalMemBytesForCluster = totalMemoryGiB * 1024 * 1024 * 1024;

    try {
      const rawDb = this.clickhouse.qualifyTable("kubernetes_metrics");
      const mvDb = this.clickhouse.qualifyTable(mv);

      // ── MV health check: fallback to raw table when MV has insufficient data
      // This handles cases where MVs were recently recreated (migration drops old data).
      const mvCheckResult = await this.clickhouse.getClient().query({
        query: `SELECT count() AS c FROM ${mvDb} WHERE ${timeCol} >= now64(3) - INTERVAL ${intervalSql} AND cluster_id IN (${clusterIdList}) LIMIT 1`,
        format: "JSONEachRow",
      });
      const mvCount = Number(
        ((await mvCheckResult.json()) as Array<{ c: number }>)[0]?.c ?? 0,
      );
      const useRaw = mvCount < 3;

      // Dynamic SQL fragments: MV vs raw table
      const srcDb = useRaw ? rawDb : mvDb;
      const tsExpr = useRaw
        ? `toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000`
        : `toUnixTimestamp(${timeCol}) * 1000`;
      const tsWhere = useRaw
        ? `timestamp >= now64(3) - INTERVAL ${intervalSql}`
        : `${timeCol} >= now64(3) - INTERVAL ${intervalSql}`;
      const avgFn = useRaw ? "avg(value)" : "avgMerge(avg_value)";
      // NOTE: ClickHouse does NOT support nested aggregates like sum(avgMerge(...)).
      // Use sumMerge(sum_value) for MV — the sum_value column was added by migration
      // 1711000000030 specifically for counter/gauge summation across resources.
      const sumFn = useRaw ? "sum(value)" : "sumMerge(sum_value)";

      if (useRaw) {
        this.logger.warn(
          `MV ${mv} has only ${mvCount} rows for interval ${query.interval} — falling back to raw table`,
        );
      }

      // ── Dynamic filter SQL fragments from query.namespace / query.node ──
      // Sanitize to prevent SQL injection (allow only alphanum, dash, underscore, dot)
      const sanitize = (v: string) => v.replace(/[^a-zA-Z0-9._-]/g, "");
      const nsFilter = query.namespace
        ? `AND namespace = '${sanitize(query.namespace)}'`
        : "";
      const nodeFilter = query.node
        ? `AND resource_name = '${sanitize(query.node)}'`
        : "";

      // ── A. Latest snapshot: sum all nodes → cluster-level stat card values ──
      const latestResult = await this.clickhouse.getClient().query({
        query: `
          SELECT metric_name, sum(value) AS total_value
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN (
              'k8s.node.cpu.usage', 'k8s.node.memory.usage',
              'k8s.pod.container.cpu_request', 'k8s.pod.container.cpu_limit',
              'k8s.pod.container.memory_request', 'k8s.pod.container.memory_limit'
            )
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
          GROUP BY metric_name
        `,
        format: "JSONEachRow",
      });
      const latestRows = (await latestResult.json()) as Array<{
        metric_name: string;
        total_value: number;
      }>;
      for (const row of latestRows) {
        const v = Number(row.total_value);
        switch (row.metric_name) {
          case "k8s.node.cpu.usage":
            realCpuCores = v;
            break;
          case "k8s.node.memory.usage":
            realMemoryBytes = v;
            break;
          case "k8s.pod.container.cpu_request":
            requestsCpuCores = v;
            break;
          case "k8s.pod.container.cpu_limit":
            limitsCpuCores = v;
            break;
          case "k8s.pod.container.memory_request":
            requestsMemoryBytes = v;
            break;
          case "k8s.pod.container.memory_limit":
            limitsMemoryBytes = v;
            break;
        }
      }

      // ── A2. Warning events by namespace → OOM proxy ───────────────────────
      const eventsResult = await this.clickhouse.getClient().query({
        query: `
          SELECT namespace AS ns_name, sum(value) AS total_count
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.event.count'
            AND labels['type'] = 'Warning'
            AND timestamp >= now64(3) - INTERVAL ${intervalSql}
            ${nsFilter}
          GROUP BY ns_name
          ORDER BY total_count DESC
          LIMIT 10
        `,
        format: "JSONEachRow",
      });
      const eventsRows = (await eventsResult.json()) as Array<{
        ns_name: string;
        total_count: number;
      }>;
      if (eventsRows.length > 0) {
        const nowMs = Date.now();
        oomEventsByNamespaceReal = eventsRows.map((r, i) => ({
          name: r.ns_name || "cluster",
          data: [[nowMs - 60_000, Number(r.total_count)], [nowMs, Number(r.total_count)]] as Array<[number, number]>,
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));
      }

      // ── B. Cluster-level time series (MV with raw fallback) ─────────────────
      const clusterTsResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            ${tsExpr} AS ts_ms,
            metric_name,
            ${sumFn} AS total_value
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.node.cpu.usage', 'k8s.node.memory.usage')
            AND resource_type = 'node'
            AND ${tsWhere}
            ${nodeFilter}
          GROUP BY ts_ms, metric_name
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const clusterTsRows = (await clusterTsResult.json()) as Array<{
        ts_ms: string | number;
        metric_name: string;
        total_value: number;
      }>;
      const cpuClusterPts: Array<[number, number]> = [];
      const memClusterPts: Array<[number, number]> = [];
      for (const row of clusterTsRows) {
        const ts = Number(row.ts_ms);
        const val = Number(row.total_value);
        if (row.metric_name === "k8s.node.cpu.usage") {
          cpuClusterPts.push([
            ts,
            totalCpuCores > 0
              ? Math.round((val / totalCpuCores) * 10000) / 100
              : 0,
          ]);
        } else if (row.metric_name === "k8s.node.memory.usage") {
          memClusterPts.push([
            ts,
            totalMemBytesForCluster > 0
              ? Math.round((val / totalMemBytesForCluster) * 10000) / 100
              : 0,
          ]);
        }
      }
      if (cpuClusterPts.length > 0) {
        clusterCpuUtilization.push({
          name: "CPU Usage %",
          data: cpuClusterPts,
        });
      }
      if (memClusterPts.length > 0) {
        clusterMemoryUtilization.push({
          name: "Memory Usage %",
          data: memClusterPts,
        });
      }

      // ── C. Per-node time series: CPU%, Memory%, Disk, Network ──────────────
      const nodeMetricsResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS node_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN (
              'k8s.node.cpu.usage',
              'k8s.node.memory.usage',
              'k8s.node.filesystem.usage',
              'k8s.node.network.io'
            )
            AND resource_type = 'node'
            AND ${tsWhere}
            ${nodeFilter}
          GROUP BY node_name, metric_name, ts_ms
          ORDER BY node_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const nodeRows = (await nodeMetricsResult.json()) as Array<{
        node_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;

      // Group: metric → node → [[ts, val], ...]
      const nodeGrp: Record<
        string,
        Record<string, Array<[number, number]>>
      > = {};
      for (const row of nodeRows) {
        const m = row.metric_name;
        const n = row.node_name;
        if (!nodeGrp[m]) nodeGrp[m] = {};
        if (!nodeGrp[m][n]) nodeGrp[m][n] = [];
        nodeGrp[m][n].push([Number(row.ts_ms), Number(row.avg_val)]);
      }

      const buildNodeSeries = (
        metricName: string,
        transform: (val: number, nodeName: string) => number,
      ): TimeSeriesPoint[] =>
        Object.entries(nodeGrp[metricName] ?? {}).map(([name, pts], i) => ({
          name,
          data: pts.map(
            ([ts, v]) =>
              [ts, Math.round(transform(v, name) * 100) / 100] as [
                number,
                number,
              ],
          ),
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));

      cpuByInstanceReal = buildNodeSeries("k8s.node.cpu.usage", (val, n) => {
        const cap = nodeCpuCapMap[n] || 1;
        return (val / cap) * 100;
      });
      memByInstanceReal = buildNodeSeries("k8s.node.memory.usage", (val, n) => {
        const cap = nodeMemCapMapBytes[n] || 1;
        return (val / cap) * 100;
      });
      // Disk: GiB absolute (capacity not available from ClickHouse alone)
      diskByNodeReal = buildNodeSeries(
        "k8s.node.filesystem.usage",
        (val) => val / 1024 ** 3,
      );
      // Network: MB/s
      networkByNodeReal = buildNodeSeries(
        "k8s.node.network.io",
        (val) => val / 1024 ** 2,
      );

      // ── D. Per-namespace pod metrics (sum pod CPU/memory per namespace) ───
      const nsPodResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            namespace                                  AS ns_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${sumFn}                                AS total_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.pod.container.cpu_usage', 'k8s.pod.container.memory_usage')
            AND resource_type = 'pod'
            AND namespace != ''
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY ns_name, metric_name, ts_ms
          ORDER BY ns_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const nsRows = (await nsPodResult.json()) as Array<{
        ns_name: string;
        metric_name: string;
        ts_ms: string | number;
        total_val: string | number;
      }>;

      const nsGrp: Record<string, Record<string, Array<[number, number]>>> = {};
      for (const row of nsRows) {
        const m = row.metric_name;
        const n = row.ns_name;
        if (!nsGrp[m]) nsGrp[m] = {};
        if (!nsGrp[m][n]) nsGrp[m][n] = [];
        nsGrp[m][n].push([Number(row.ts_ms), Number(row.total_val)]);
      }

      const buildNsSeries = (
        metricName: string,
        transform: (v: number) => number,
      ): TimeSeriesPoint[] =>
        Object.entries(nsGrp[metricName] ?? {})
          .sort(
            ([, a], [, b]) =>
              (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0),
          )
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts.map(
              ([ts, v]) =>
                [ts, Math.round(transform(v) * 100) / 100] as [number, number],
            ),
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));

      if (Object.keys(nsGrp["k8s.pod.container.cpu_usage"] ?? {}).length > 0) {
        // cores → millicores for readability
        cpuByNamespaceReal = buildNsSeries(
          "k8s.pod.container.cpu_usage",
          (v) => v * 1000,
        );
        memByNamespaceReal = buildNsSeries(
          "k8s.pod.container.memory_usage",
          (v) => v / 1024 ** 3,
        ); // GiB
      }

      // ── E. Per-namespace network (io + rx + tx grouped by namespace) ─────
      const nsNetResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            namespace                                  AS ns_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${sumFn}                                AS total_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN (
              'k8s.namespace.network.io',
              'k8s.namespace.network.rx_bytes',
              'k8s.namespace.network.tx_bytes'
            )
            AND resource_type = 'namespace'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY ns_name, metric_name, ts_ms
          ORDER BY ns_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const nsNetRows = (await nsNetResult.json()) as Array<{
        ns_name: string;
        metric_name: string;
        ts_ms: string | number;
        total_val: string | number;
      }>;
      if (nsNetRows.length > 0) {
        const nsNetGrp: Record<string, Array<[number, number]>> = {};
        const nsNetRxGrp: Record<string, Array<[number, number]>> = {};
        const nsNetTxGrp: Record<string, Array<[number, number]>> = {};
        for (const row of nsNetRows) {
          const val = Math.round((Number(row.total_val) / 1024 ** 2) * 100) / 100;
          const pt: [number, number] = [Number(row.ts_ms), val];
          if (row.metric_name === 'k8s.namespace.network.io') {
            if (!nsNetGrp[row.ns_name]) nsNetGrp[row.ns_name] = [];
            nsNetGrp[row.ns_name].push(pt);
          } else if (row.metric_name === 'k8s.namespace.network.rx_bytes') {
            if (!nsNetRxGrp[row.ns_name]) nsNetRxGrp[row.ns_name] = [];
            nsNetRxGrp[row.ns_name].push(pt);
          } else if (row.metric_name === 'k8s.namespace.network.tx_bytes') {
            if (!nsNetTxGrp[row.ns_name]) nsNetTxGrp[row.ns_name] = [];
            nsNetTxGrp[row.ns_name].push(pt);
          }
        }
        networkByNamespaceReal = Object.entries(nsNetGrp)
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
        networkRxByNamespaceReal = Object.entries(nsNetRxGrp)
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
        networkTxByNamespaceReal = Object.entries(nsNetTxGrp)
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }

      // Per-instance (node) network already in networkByNodeReal — reuse for networkByInstance
      networkByInstanceReal = networkByNodeReal;

      // ── F. HPA replicas time series ─────────────────────────────────────────
      const hpaResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS hpa_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.hpa.replicas.current', 'k8s.hpa.replicas.desired')
            AND resource_type = 'hpa'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY hpa_name, metric_name, ts_ms
          ORDER BY hpa_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const hpaRows = (await hpaResult.json()) as Array<{
        hpa_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      // Group: "{hpa_name} (current)" / "{hpa_name} (desired)" → [[ts, val],...]
      const hpaGrp: Record<string, Array<[number, number]>> = {};
      for (const row of hpaRows) {
        const suffix =
          row.metric_name === "k8s.hpa.replicas.current"
            ? "current"
            : "desired";
        const key = `${row.hpa_name} (${suffix})`;
        if (!hpaGrp[key]) hpaGrp[key] = [];
        hpaGrp[key].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      hpaTimeSeriesReal = Object.entries(hpaGrp).map(([name, pts], i) => ({
        name,
        data: pts,
        color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
      }));

      // HPA snapshot count (last 5 min)
      const hpaCountResult = await this.clickhouse.getClient().query({
        query: `
          SELECT COUNT(DISTINCT resource_name) AS hpa_count
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.hpa.replicas.current'
            AND resource_type = 'hpa'
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
            ${nsFilter}
        `,
        format: "JSONEachRow",
      });
      const hpaCountRows = (await hpaCountResult.json()) as Array<{
        hpa_count: number;
      }>;
      hpaTotalCount = Number(hpaCountRows[0]?.hpa_count ?? 0);

      // ── F2. HPA Min/Max Bounds time series ───────────────────────────────
      const hpaMinMaxResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS hpa_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.hpa.replicas.min', 'k8s.hpa.replicas.max')
            AND resource_type = 'hpa'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY hpa_name, metric_name, ts_ms
          ORDER BY hpa_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const hpaMinMaxRows = (await hpaMinMaxResult.json()) as Array<{
        hpa_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const hpaMinMaxGrp: Record<string, Array<[number, number]>> = {};
      for (const row of hpaMinMaxRows) {
        const suffix = row.metric_name === "k8s.hpa.replicas.min" ? "min" : "max";
        const key = `${row.hpa_name} (${suffix})`;
        if (!hpaMinMaxGrp[key]) hpaMinMaxGrp[key] = [];
        hpaMinMaxGrp[key].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      hpaMinMaxTimeSeriesReal = Object.entries(hpaMinMaxGrp).map(([name, pts], i) => ({
        name,
        data: pts,
        color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
      }));

      // ── F3. HPA Condition time series ─────────────────────────────────────
      const hpaCondResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS hpa_name,
            labels['condition']                        AS condition_type,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.hpa.condition'
            AND resource_type = 'hpa'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY hpa_name, condition_type, ts_ms
          ORDER BY condition_type, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const hpaCondRows = (await hpaCondResult.json()) as Array<{
        hpa_name: string;
        condition_type: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const hpaCondGrp: Record<string, Array<[number, number]>> = {};
      for (const row of hpaCondRows) {
        const key = row.condition_type || row.hpa_name;
        if (!hpaCondGrp[key]) hpaCondGrp[key] = [];
        hpaCondGrp[key].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      hpaConditionTimeSeriesReal = Object.entries(hpaCondGrp).map(([name, pts], i) => ({
        name,
        data: pts,
        color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
      }));

      // ── F5. VPA recommendation target CPU / memory time series ────────────
      // Mirrors the HPA block. Reads k8s.vpa.recommendation.target.cpu (cores)
      // and k8s.vpa.recommendation.target.memory (bytes) per VPA object. This is
      // wired defensively: with no VPA CRD / collector these metrics never
      // arrive, the query returns zero rows, and every VPA series stays empty —
      // never fabricated. Fully parameterized (cluster_id list is UUIDs from the
      // repository; namespace is sanitized above via ${nsFilter}).
      const vpaResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS vpa_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.vpa.recommendation.target.cpu', 'k8s.vpa.recommendation.target.memory')
            AND resource_type = 'vpa'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY vpa_name, metric_name, ts_ms
          ORDER BY vpa_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const vpaRows = (await vpaResult.json()) as Array<{
        vpa_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const vpaCpuGrp: Record<string, Array<[number, number]>> = {};
      const vpaMemGrp: Record<string, Array<[number, number]>> = {};
      for (const row of vpaRows) {
        const grp =
          row.metric_name === "k8s.vpa.recommendation.target.cpu"
            ? vpaCpuGrp
            : vpaMemGrp;
        if (!grp[row.vpa_name]) grp[row.vpa_name] = [];
        grp[row.vpa_name].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      // CPU cores → millicores; memory bytes → MiB for readable axes.
      vpaTargetCpuTimeSeriesReal = Object.entries(vpaCpuGrp).map(
        ([name, pts], i) => ({
          name,
          data: pts.map(
            ([ts, v]) =>
              [ts, Math.round(v * 1000 * 100) / 100] as [number, number],
          ),
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }),
      );
      vpaTargetMemoryTimeSeriesReal = Object.entries(vpaMemGrp).map(
        ([name, pts], i) => ({
          name,
          data: pts.map(
            ([ts, v]) =>
              [ts, Math.round((v / (1024 * 1024)) * 100) / 100] as [
                number,
                number,
              ],
          ),
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }),
      );

      // VPA snapshot count (distinct VPA objects reporting in the last 5 min).
      const vpaCountResult = await this.clickhouse.getClient().query({
        query: `
          SELECT COUNT(DISTINCT resource_name) AS vpa_count
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.vpa.recommendation.target.cpu'
            AND resource_type = 'vpa'
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
            ${nsFilter}
        `,
        format: "JSONEachRow",
      });
      const vpaCountRows = (await vpaCountResult.json()) as Array<{
        vpa_count: number;
      }>;
      vpaTotalCount = Number(vpaCountRows[0]?.vpa_count ?? 0);

      // ── F4. Network packets/bytes dropped time series ─────────────────────
      const netDropResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS node_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.node.network.receive_drop_total'
            AND resource_type = 'node'
            AND ${tsWhere}
            ${nodeFilter}
          GROUP BY node_name, ts_ms
          ORDER BY node_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const netDropRows = (await netDropResult.json()) as Array<{
        node_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const netDropGrp: Record<string, Array<[number, number]>> = {};
      for (const row of netDropRows) {
        if (!netDropGrp[row.node_name]) netDropGrp[row.node_name] = [];
        netDropGrp[row.node_name].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      networkPacketsDroppedReal = Object.entries(netDropGrp).map(([name, pts], i) => ({
        name,
        data: pts,
        color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
      }));

      // ── G. PDB disruptions time series ──────────────────────────────────────
      const pdbResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS pdb_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pdb.disruptions_allowed'
            AND resource_type = 'pdb'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY pdb_name, ts_ms
          ORDER BY pdb_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const pdbRows = (await pdbResult.json()) as Array<{
        pdb_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const pdbGrp: Record<string, Array<[number, number]>> = {};
      for (const row of pdbRows) {
        if (!pdbGrp[row.pdb_name]) pdbGrp[row.pdb_name] = [];
        pdbGrp[row.pdb_name].push([Number(row.ts_ms), Number(row.avg_val)]);
      }
      pdbTimeSeriesReal = Object.entries(pdbGrp).map(([name, pts], i) => ({
        name,
        data: pts,
        color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
      }));

      // PDB total disruptions allowed snapshot (last 5 min)
      const pdbSumResult = await this.clickhouse.getClient().query({
        query: `
          SELECT sum(value) AS total_disruptions
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pdb.disruptions_allowed'
            AND resource_type = 'pdb'
            AND timestamp >= now64(3) - INTERVAL 5 MINUTE
            ${nsFilter}
        `,
        format: "JSONEachRow",
      });
      const pdbSumRows = (await pdbSumResult.json()) as Array<{
        total_disruptions: number;
      }>;
      pdbTotalDisruptionsAllowed = Number(
        pdbSumRows[0]?.total_disruptions ?? 0,
      );

      // ── H. Memory working set by pod (top 10) ───────────────────────────────
      const wsResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS pod_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pod.container.memory_working_set'
            AND resource_type = 'pod'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY pod_name, ts_ms
          ORDER BY pod_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const wsRows = (await wsResult.json()) as Array<{
        pod_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const wsGrp: Record<string, Array<[number, number]>> = {};
      for (const row of wsRows) {
        if (!wsGrp[row.pod_name]) wsGrp[row.pod_name] = [];
        wsGrp[row.pod_name].push([
          Number(row.ts_ms),
          Math.round((Number(row.avg_val) / (1024 * 1024)) * 100) / 100,
        ]);
      }
      // Sort by last value descending, take top 10
      memWorkingSetByPodReal = Object.entries(wsGrp)
        .sort(
          ([, a], [, b]) =>
            (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0),
        )
        .slice(0, 10)
        .map(([name, pts], i) => ({
          name,
          data: pts,
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));

      // ── H2. Per-pod CPU / memory usage (top 10 by last value) ─────────────
      const podCpuMemResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS pod_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${sumFn}                                AS total_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN ('k8s.pod.container.cpu_usage', 'k8s.pod.container.memory_usage')
            AND resource_type = 'pod'
            AND resource_name != ''
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY pod_name, metric_name, ts_ms
          ORDER BY pod_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const podCpuMemRows = (await podCpuMemResult.json()) as Array<{
        pod_name: string;
        metric_name: string;
        ts_ms: string | number;
        total_val: string | number;
      }>;
      const podCpuGrp: Record<string, Array<[number, number]>> = {};
      const podMemGrp: Record<string, Array<[number, number]>> = {};
      for (const row of podCpuMemRows) {
        const pts =
          row.metric_name === "k8s.pod.container.cpu_usage"
            ? podCpuGrp
            : podMemGrp;
        if (!pts[row.pod_name]) pts[row.pod_name] = [];
        pts[row.pod_name].push([Number(row.ts_ms), Number(row.total_val)]);
      }
      const buildPodSeries = (
        grp: Record<string, Array<[number, number]>>,
        transform: (v: number) => number,
      ): TimeSeriesPoint[] =>
        Object.entries(grp)
          .sort(
            ([, a], [, b]) =>
              (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0),
          )
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts.map(
              ([ts, v]) =>
                [ts, Math.round(transform(v) * 100) / 100] as [number, number],
            ),
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      if (Object.keys(podCpuGrp).length > 0) {
        cpuByPodReal = buildPodSeries(podCpuGrp, (v) => v * 1000); // cores → millicores
        memoryByPodReal = buildPodSeries(podMemGrp, (v) => v / (1024 * 1024)); // bytes → MiB
      }

      // ── H3. OOM killed per pod ──────────────────────────────────────────────
      const oomPodResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS pod_name,
            ${tsExpr}                                  AS ts_ms,
            ${sumFn}                                AS total_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pod.container.oom_killed'
            AND resource_type = 'pod'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY pod_name, ts_ms
          ORDER BY pod_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const oomPodRows = (await oomPodResult.json()) as Array<{
        pod_name: string;
        ts_ms: string | number;
        total_val: string | number;
      }>;
      const oomPodGrp: Record<string, Array<[number, number]>> = {};
      for (const row of oomPodRows) {
        if (!oomPodGrp[row.pod_name]) oomPodGrp[row.pod_name] = [];
        oomPodGrp[row.pod_name].push([Number(row.ts_ms), Number(row.total_val)]);
      }
      if (Object.keys(oomPodGrp).length > 0) {
        oomKilledByPodReal = Object.entries(oomPodGrp)
          .sort(
            ([, a], [, b]) =>
              (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0),
          )
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }

      // ── I. Resource count time-series from ClickHouse ──────────────────────
      // Count distinct resource_name per resource_type in each time bucket
      const rcResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000 AS ts_ms,
            resource_type,
            COUNT(DISTINCT resource_name)                                              AS cnt
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND resource_type IN ('pod', 'node')
            AND timestamp >= now64(3) - INTERVAL ${intervalSql}
            ${nsFilter}
            ${nodeFilter}
          GROUP BY ts_ms, resource_type
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const rcRows = (await rcResult.json()) as Array<{
        ts_ms: string | number;
        resource_type: string;
        cnt: string | number;
      }>;
      const rcGrp: Record<string, Array<[number, number]>> = {};
      for (const row of rcRows) {
        const label = row.resource_type === "pod" ? "Pods" : "Nodes";
        if (!rcGrp[label]) rcGrp[label] = [];
        rcGrp[label].push([Number(row.ts_ms), Number(row.cnt)]);
      }
      // Also count distinct namespaces from the MV data
      const nsCountResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL ${stepSql})) * 1000 AS ts_ms,
            COUNT(DISTINCT namespace)                                                  AS cnt
          FROM ${rawDb}
          WHERE cluster_id IN (${clusterIdList})
            AND namespace != ''
            AND timestamp >= now64(3) - INTERVAL ${intervalSql}
            ${nsFilter}
          GROUP BY ts_ms
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const nsCountRows = (await nsCountResult.json()) as Array<{
        ts_ms: string | number;
        cnt: string | number;
      }>;
      if (nsCountRows.length > 0) {
        rcGrp["Namespaces"] = nsCountRows.map((r) => [
          Number(r.ts_ms),
          Number(r.cnt),
        ]);
      }
      if (Object.keys(rcGrp).length > 0) {
        const rcOrder = ["Pods", "Nodes", "Namespaces", "Deployments"];
        resourceCountTsFromCh = rcOrder
          .filter((label) => rcGrp[label]?.length > 0)
          .map((label, i) => ({
            name: label,
            data: rcGrp[label],
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }

      // ── J. CPU throttled time-series from ClickHouse (cgroup metrics) ──────
      const throttleResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            namespace                                  AS ns_name,
            resource_name                              AS pod_name,
            ${tsExpr}                                  AS ts_ms,
            ${sumFn}                                AS total_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pod.container.cpu_throttled'
            AND resource_type = 'pod'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY ns_name, pod_name, ts_ms
          ORDER BY ns_name, pod_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const throttleRows = (await throttleResult.json()) as Array<{
        ns_name: string;
        pod_name: string;
        ts_ms: string | number;
        total_val: string | number;
      }>;
      if (throttleRows.length > 0) {
        const throttleNsGrp: Record<string, Array<[number, number]>> = {};
        const throttlePodGrp: Record<string, Array<[number, number]>> = {};
        for (const row of throttleRows) {
          if (row.ns_name) {
            if (!throttleNsGrp[row.ns_name]) throttleNsGrp[row.ns_name] = [];
            throttleNsGrp[row.ns_name].push([
              Number(row.ts_ms),
              Number(row.total_val),
            ]);
          }
          if (row.pod_name) {
            if (!throttlePodGrp[row.pod_name])
              throttlePodGrp[row.pod_name] = [];
            throttlePodGrp[row.pod_name].push([
              Number(row.ts_ms),
              Number(row.total_val),
            ]);
          }
        }
        cpuThrottledByNsReal = Object.entries(throttleNsGrp)
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
        // cpuThrottledByInstance kept as namespace-level for backward compat
        cpuThrottledByInstReal = cpuThrottledByNsReal;
        cpuThrottledByPodReal = Object.entries(throttlePodGrp)
          .sort(
            ([, a], [, b]) =>
              (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0),
          )
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }
      // ── K. Node condition time-series from ClickHouse ──────────────────
      const condResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS node_name,
            metric_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name IN (
              'k8s.node.condition.disk_pressure',
              'k8s.node.condition.memory_pressure',
              'k8s.node.condition.pid_pressure',
              'k8s.node.condition.network_unavailable'
            )
            AND resource_type = 'node'
            AND ${tsWhere}
            ${nodeFilter}
          GROUP BY node_name, metric_name, ts_ms
          ORDER BY node_name, metric_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const condRows = (await condResult.json()) as Array<{
        node_name: string;
        metric_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const condGrp: Record<
        string,
        Record<string, Array<[number, number]>>
      > = {};
      for (const row of condRows) {
        const m = row.metric_name;
        const n = row.node_name;
        if (!condGrp[m]) condGrp[m] = {};
        if (!condGrp[m][n]) condGrp[m][n] = [];
        condGrp[m][n].push([
          Number(row.ts_ms),
          Math.round(Number(row.avg_val) * 100) / 100,
        ]);
      }
      const buildCondSeries = (metricName: string): TimeSeriesPoint[] =>
        Object.entries(condGrp[metricName] ?? {}).map(([name, pts], i) => ({
          name,
          data: pts,
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));
      nodeCondDiskPressure = buildCondSeries(
        "k8s.node.condition.disk_pressure",
      );
      nodeCondMemPressure = buildCondSeries(
        "k8s.node.condition.memory_pressure",
      );
      nodeCondPidPressure = buildCondSeries("k8s.node.condition.pid_pressure");
      nodeCondNetUnavailable = buildCondSeries(
        "k8s.node.condition.network_unavailable",
      );
      // ── L. Record gauge snapshots into ClickHouse ─────────────────────
      // Insert current PG gauge values (QoS, phase, restarts) as metrics
      // so they accumulate over time and can be queried as time series.
      await this.recordGaugeSnapshots(clusterIdList, {
        qosCount,
        podPhaseCount,
        podRestartMap,
        namespacePodCount,
        namespaceDeploymentCount,
        deploymentReplicaMap,
        pvPhaseCount,
        pvStorageClassCount,
        pvCapacityByClass,
        pvUsageByNamespace,
      });

      // ── M. QoS distribution time-series from ClickHouse ──────────────
      const qosChResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            ${tsExpr}                                  AS ts_ms,
            labels['class']                            AS qos_class,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.cluster.pod.qos'
            AND resource_type = 'cluster'
            AND ${tsWhere}
          GROUP BY ts_ms, qos_class
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const qosChRows = (await qosChResult.json()) as Array<{
        ts_ms: string | number;
        qos_class: string;
        avg_val: string | number;
      }>;
      const qosChGrp: Record<string, Array<[number, number]>> = {};
      for (const row of qosChRows) {
        const cls = row.qos_class || "Unknown";
        if (!qosChGrp[cls]) qosChGrp[cls] = [];
        qosChGrp[cls].push([Number(row.ts_ms), Number(row.avg_val)]);
      }

      // ── N. Pod phase distribution time-series from ClickHouse ────────
      const phaseChResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            ${tsExpr}                                  AS ts_ms,
            labels['phase']                            AS phase,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.cluster.pod.phase'
            AND resource_type = 'cluster'
            AND ${tsWhere}
          GROUP BY ts_ms, phase
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const phaseChRows = (await phaseChResult.json()) as Array<{
        ts_ms: string | number;
        phase: string;
        avg_val: string | number;
      }>;
      const phaseChGrp: Record<string, Array<[number, number]>> = {};
      for (const row of phaseChRows) {
        const ph = row.phase || "Unknown";
        if (!phaseChGrp[ph]) phaseChGrp[ph] = [];
        phaseChGrp[ph].push([Number(row.ts_ms), Number(row.avg_val)]);
      }

      // ── O. Container restarts time-series from ClickHouse ────────────
      const restartsChResult = await this.clickhouse.getClient().query({
        query: `
          SELECT
            resource_name                              AS pod_name,
            ${tsExpr}                                  AS ts_ms,
            ${avgFn}                                   AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.cluster.container.restarts'
            AND resource_type = 'pod'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY pod_name, ts_ms
          ORDER BY pod_name, ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const restartsChRows = (await restartsChResult.json()) as Array<{
        pod_name: string;
        ts_ms: string | number;
        avg_val: string | number;
      }>;
      const restartsChGrp: Record<string, Array<[number, number]>> = {};
      for (const row of restartsChRows) {
        if (!restartsChGrp[row.pod_name]) restartsChGrp[row.pod_name] = [];
        restartsChGrp[row.pod_name].push([Number(row.ts_ms), Number(row.avg_val)]);
      }

      // Store CH results for later use
      if (Object.keys(qosChGrp).length >= 2) {
        qosTimeSeriesFromCh = Object.entries(qosChGrp).map(([name, pts], i) => ({
          name,
          data: pts,
          color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));
      }
      if (Object.keys(phaseChGrp).length >= 2) {
        phaseTimeSeriesFromCh = Object.entries(phaseChGrp)
          .filter(([, pts]) => pts.some(([, v]) => v > 0))
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }
      if (Object.keys(restartsChGrp).length > 0) {
        restartsTimeSeriesFromCh = Object.entries(restartsChGrp)
          .sort(([, a], [, b]) => (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0))
          .slice(0, 10)
          .map(([name, pts], i) => ({
            name,
            data: pts,
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));
      }

      // ── P. Namespace workload counts from ClickHouse ─────────────────
      // Helper: query a label-grouped gauge metric
      const queryLabelGauge = async (
        metricName: string,
        resourceType: string,
        labelKey?: string,
      ): Promise<Record<string, Array<[number, number]>>> => {
        const groupCol = labelKey
          ? `labels['${labelKey}']`
          : "resource_name";
        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT
              ${tsExpr}    AS ts_ms,
              ${groupCol}  AS grp,
              ${avgFn}     AS avg_val
            FROM ${srcDb}
            WHERE cluster_id IN (${clusterIdList})
              AND metric_name = '${metricName}'
              AND resource_type = '${resourceType}'
              AND ${tsWhere}
              ${nsFilter}
            GROUP BY ts_ms, grp
            ORDER BY ts_ms ASC
          `,
          format: "JSONEachRow",
        });
        const rows = (await res.json()) as Array<{ ts_ms: string | number; grp: string; avg_val: string | number }>;
        const grp: Record<string, Array<[number, number]>> = {};
        for (const r of rows) {
          const key = r.grp || "Unknown";
          if (!grp[key]) grp[key] = [];
          grp[key].push([Number(r.ts_ms), Number(r.avg_val)]);
        }
        return grp;
      };

      const toSeries = (grp: Record<string, Array<[number, number]>>, minKeys = 1): TimeSeriesPoint[] => {
        if (Object.keys(grp).length < minKeys) return [];
        return Object.entries(grp)
          .filter(([, pts]) => pts.some(([, v]) => v > 0))
          .sort(([, a], [, b]) => (b[b.length - 1]?.[1] ?? 0) - (a[a.length - 1]?.[1] ?? 0))
          .slice(0, 10)
          .map(([name, pts], i) => ({ name, data: pts, color: RESOURCE_COLORS[i % RESOURCE_COLORS.length] }));
      };

      // Namespace: pods per ns (gauge snapshots from recordGaugeSnapshots)
      nsPodCountTsFromCh = toSeries(await queryLabelGauge("k8s.namespace.pod.count", "namespace"));
      // Namespace: deployments per ns (gauge snapshots)
      nsDeployCountTsFromCh = toSeries(await queryLabelGauge("k8s.namespace.deployment.count", "namespace"));

      // Namespace: services per ns (agent-collected, namespace column)
      const svcNsGrp = await this.queryGroupedByNamespace(srcDb, tsExpr, tsWhere, avgFn, clusterIdList, "k8s.service.count", nsFilter);
      nsServiceCountTsFromCh = toSeries(svcNsGrp);
      // Namespace: ingresses per ns (agent-collected, namespace column)
      const ingNsGrp = await this.queryGroupedByNamespace(srcDb, tsExpr, tsWhere, avgFn, clusterIdList, "k8s.ingress.count", nsFilter);
      nsIngressCountTsFromCh = toSeries(ingNsGrp);

      // ── Q. Deployment replica time-series from ClickHouse ────────────
      const queryDeployReplica = async (metricName: string): Promise<TimeSeriesPoint[]> => {
        const res = await this.clickhouse.getClient().query({
          query: `
            SELECT
              resource_name  AS dep_name,
              ${tsExpr}      AS ts_ms,
              ${avgFn}       AS avg_val
            FROM ${srcDb}
            WHERE cluster_id IN (${clusterIdList})
              AND metric_name = '${metricName}'
              AND resource_type = 'deployment'
              AND ${tsWhere}
              ${nsFilter}
            GROUP BY dep_name, ts_ms
            ORDER BY dep_name, ts_ms ASC
          `,
          format: "JSONEachRow",
        });
        const rows = (await res.json()) as Array<{ dep_name: string; ts_ms: string | number; avg_val: string | number }>;
        const grp: Record<string, Array<[number, number]>> = {};
        for (const r of rows) {
          if (!grp[r.dep_name]) grp[r.dep_name] = [];
          grp[r.dep_name].push([Number(r.ts_ms), Number(r.avg_val)]);
        }
        return Object.entries(grp).map(([name, pts], i) => ({
          name, data: pts, color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
        }));
      };

      depDesiredTsFromCh = await queryDeployReplica("k8s.deployment.replicas.desired");
      depAvailableTsFromCh = await queryDeployReplica("k8s.deployment.replicas.available");
      depUnavailableTsFromCh = await queryDeployReplica("k8s.deployment.replicas.unavailable");
      depUpdatedTsFromCh = await queryDeployReplica("k8s.deployment.replicas.updated");

      // ── R. PV gauge time-series from ClickHouse ──────────────────────
      pvPhaseTsFromCh = toSeries(await queryLabelGauge("k8s.cluster.pv.phase", "cluster", "phase"));
      pvStorageClassTsFromCh = toSeries(await queryLabelGauge("k8s.cluster.pv.storage_class_count", "cluster", "storageclass"));
      pvCapacityByClassTsFromCh = toSeries(await queryLabelGauge("k8s.cluster.pv.capacity_by_class", "cluster", "storageclass"));
      pvUsageByNsTsFromCh = toSeries(await queryLabelGauge("k8s.namespace.pv.usage", "namespace"));
      // PVs are cluster-scoped (no namespace) — group by resource_name (PV name) instead
      const inodesGrpRes = await this.clickhouse.getClient().query({
        query: `
          SELECT
            ${tsExpr}       AS ts_ms,
            resource_name   AS grp,
            ${avgFn}        AS avg_val
          FROM ${srcDb}
          WHERE cluster_id IN (${clusterIdList})
            AND metric_name = 'k8s.pv.inodes_used'
            AND resource_type = 'pv'
            AND ${tsWhere}
            ${nsFilter}
          GROUP BY ts_ms, grp
          ORDER BY ts_ms ASC
        `,
        format: "JSONEachRow",
      });
      const inodesGrpRows = (await inodesGrpRes.json()) as Array<{ ts_ms: string | number; grp: string; avg_val: string | number }>;
      const inodesGrpMap: Record<string, Array<[number, number]>> = {};
      for (const r of inodesGrpRows) {
        const key = r.grp || "Unknown";
        if (!inodesGrpMap[key]) inodesGrpMap[key] = [];
        inodesGrpMap[key].push([Number(r.ts_ms), Number(r.avg_val)]);
      }
      pvInodesUsedByNsTsFromCh = toSeries(inodesGrpMap);

    } catch (err) {
      this.logger.warn(`ClickHouse K8s metrics query failed: ${err}`);
    }

    const totalMemoryBytes = totalMemoryGiB * 1024 * 1024 * 1024;
    const realCpuPercent =
      totalCpuCores > 0
        ? Math.round((realCpuCores / totalCpuCores) * 10000) / 100
        : 0;
    const realMemPercent =
      totalMemoryBytes > 0
        ? Math.round((realMemoryBytes / totalMemoryBytes) * 10000) / 100
        : 0;

    // 4. Build resource count time-series
    //    Prefer ClickHouse data (real distinct-count over time buckets),
    //    fall back to PG snapshot as two-point line (ECharts needs ≥2 points
    //    to draw a line; single points are invisible with showSymbol:false).
    const now = Date.now();
    const FALLBACK_OFFSET = 60_000; // 1 minute offset for 2-point line
    /** Create a 2-point series from a PG snapshot value so the chart draws a short line */
    const fallbackPts = (val: number): Array<[number, number]> => [
      [now - FALLBACK_OFFSET, val],
      [now, val],
    ];

    const resourceCounts = [
      { name: "Pods", value: totalPods },
      { name: "Nodes", value: totalNodes },
      { name: "Deployments", value: totalDeployments },
      { name: "Namespaces", value: totalNamespaces },
    ];
    const resourceCountTimeSeries: TimeSeriesPoint[] =
      resourceCountTsFromCh.length > 0
        ? resourceCountTsFromCh
        : resourceCounts.map((rc, i) => ({
            name: rc.name,
            data: fallbackPts(rc.value),
            color: RESOURCE_COLORS[i],
          }));

    // 5. QoS time-series: prefer ClickHouse (accumulated), fallback to PG snapshot
    const podsQoSData: TimeSeriesPoint[] =
      qosTimeSeriesFromCh.length > 0
        ? qosTimeSeriesFromCh
        : Object.entries(qosCount).map(([name, count], i) => ({
            name,
            data: fallbackPts(count),
            color: RESOURCE_COLORS[i],
          }));

    // 6. Pod status time-series: prefer ClickHouse (accumulated), fallback to PG snapshot
    const podsStatusReason: TimeSeriesPoint[] =
      phaseTimeSeriesFromCh.length > 0
        ? phaseTimeSeriesFromCh
        : Object.entries(podPhaseCount)
            .filter(([, count]) => count > 0)
            .map(([name, count], i) => ({
              name,
              data: fallbackPts(count),
              color: RESOURCE_COLORS[i],
            }));

    // 6b. Container restarts: prefer ClickHouse (accumulated), fallback to PG snapshot
    const containerRestarts: TimeSeriesPoint[] =
      restartsTimeSeriesFromCh.length > 0
        ? restartsTimeSeriesFromCh
        : Object.entries(podRestartMap)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 10)
            .map(([podName, restarts], i) => ({
              name: podName,
              data: fallbackPts(restarts),
              color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
            }));

    // 7. Stat cards
    const statCards: K8sStatCardDto[] = [
      {
        title: "Clusters",
        value: targetClusters.length,
        icon: "carbon:kubernetes",
        color: "primary",
        trend: "stable",
      },
      {
        title: "Nodes",
        value: totalNodes,
        unit: `${readyNodes} ready`,
        icon: "carbon:bare-metal-server",
        color: totalNodes === readyNodes ? "success" : "warning",
        trend: "stable",
      },
      {
        title: "Running Pods",
        value: runningPods,
        unit: `of ${totalPods}`,
        icon: "carbon:cube",
        color: runningPods > 0 ? "success" : "warning",
        trend: "stable",
      },
      {
        title: "Deployments",
        value: totalDeployments,
        icon: "carbon:deploy",
        color: "info",
        trend: "stable",
      },
      {
        title: "Autoscalers",
        value: hpaTotalCount + vpaTotalCount,
        icon: "carbon:scale",
        color: hpaTotalCount + vpaTotalCount > 0 ? "success" : "info",
        trend: "stable",
      },
      {
        title: "PDB Disruptions",
        value: pdbTotalDisruptionsAllowed,
        icon: "carbon:warning-alt",
        color: pdbTotalDisruptionsAllowed > 0 ? "success" : "warning",
        trend: "stable",
      },
      {
        title: "Namespaces",
        value: totalNamespaces,
        icon: "carbon:folder",
        color: "info",
        trend: "stable",
      },
      {
        title: "Services",
        value: totalServices,
        icon: "carbon:connection-signal",
        color: "primary",
        trend: "stable",
      },
    ];

    // 8. Overview
    const overview: K8sOverviewDto = {
      clusterInfo: {
        name: primaryCluster.getName?.() ?? "Unknown",
        version: primaryCluster.getVersion?.() ?? "",
        platform: primaryCluster.getProvider?.()?.getValue?.() ?? "unknown",
        region: primaryCluster.getRegion?.() ?? "",
        provider: primaryCluster.getProvider?.()?.getValue?.() ?? "unknown",
        apiServerUrl: primaryCluster.getApiServerUrl?.() ?? "",
        createdAt:
          primaryCluster.getCreatedAt?.()?.toISOString() ??
          new Date().toISOString(),
      },
      cpuUsage: {
        real: Math.round(realCpuCores * 100) / 100,
        requests: Math.round(requestsCpuCores * 100) / 100,
        limits: Math.round(limitsCpuCores * 100) / 100,
        total: totalCpuCores,
      },
      ramUsage: {
        real: Math.round((realMemoryBytes / (1024 * 1024 * 1024)) * 100) / 100,
        requests:
          Math.round((requestsMemoryBytes / (1024 * 1024 * 1024)) * 100) / 100,
        limits:
          Math.round((limitsMemoryBytes / (1024 * 1024 * 1024)) * 100) / 100,
        total: totalMemoryGiB,
      },
      nodes: totalNodes,
      namespaces: totalNamespaces,
      runningPods,
      services: totalServices,
      deployments: totalDeployments,
      resourceCounts: resourceCounts.map((rc, i) => ({
        ...rc,
        color: RESOURCE_COLORS[i],
      })),
    };

    // 9. Fallback: PG snapshot for cluster CPU/Memory if ClickHouse returned nothing
    if (clusterCpuUtilization.length === 0 && realCpuPercent > 0) {
      clusterCpuUtilization.push({
        name: "CPU Usage %",
        data: fallbackPts(realCpuPercent),
      });
    }
    if (clusterMemoryUtilization.length === 0 && realMemPercent > 0) {
      clusterMemoryUtilization.push({
        name: "Memory Usage %",
        data: fallbackPts(realMemPercent),
      });
    }

    // 10. Build per-namespace series: prefer real ClickHouse data, fall back to PG pod counts
    const cpuByNamespace: TimeSeriesPoint[] =
      cpuByNamespaceReal.length > 0
        ? cpuByNamespaceReal
        : Object.entries(namespacePodCount)
            .filter(([, count]) => count > 0)
            .sort(([, a], [, b]) => b - a)
            .slice(0, 10)
            .map(([name, count], i) => ({
              name,
              data: fallbackPts(count),
              color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
            }));

    const memoryByNamespace: TimeSeriesPoint[] =
      memByNamespaceReal.length > 0
        ? memByNamespaceReal
        : cpuByNamespace.map((s) => ({ ...s }));

    // 11. Per-node (instance) series: prefer real CH data, fall back to PG capacity snapshot
    const cpuByInstance: TimeSeriesPoint[] =
      cpuByInstanceReal.length > 0
        ? cpuByInstanceReal
        : nodeCapacityCpu.map((n, i) => ({
            name: n.name,
            data: fallbackPts(n.cores),
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));

    const memoryByInstance: TimeSeriesPoint[] =
      memByInstanceReal.length > 0
        ? memByInstanceReal
        : nodeCapacityMem.map((n, i) => ({
            name: n.name,
            data: fallbackPts(n.gib),
            color: RESOURCE_COLORS[i % RESOURCE_COLORS.length],
          }));

    return {
      overview,
      statCards,
      cpuUsagePercentages: { real: realCpuPercent, requests: 0, limits: 0 },
      ramUsagePercentages: { real: realMemPercent, requests: 0, limits: 0 },
      resourceCountTimeSeries,
      clusterCpuUtilization,
      clusterMemoryUtilization,
      cpuByNamespace,
      memoryByNamespace,
      cpuByInstance,
      memoryByInstance,
      diskByNode: diskByNodeReal,
      networkByNode: networkByNodeReal,
      // CPU throttling: prefer CH data, empty if not available
      cpuThrottledByNamespace: cpuThrottledByNsReal,
      cpuThrottledByInstance: cpuThrottledByInstReal,
      podsQoSData,
      podsStatusReason,
      oomEventsByNamespace: oomEventsByNamespaceReal,
      containerRestarts,
      // Network by device: reuse node-level network data from CH
      networkByDevice: networkByNodeReal,
      // Packet drops: from k8s.node.network.receive_drop_total
      networkPacketsDropped: networkPacketsDroppedReal,
      networkByNamespace: networkByNamespaceReal,
      networkRxByNamespace: networkRxByNamespaceReal,
      networkTxByNamespace: networkTxByNamespaceReal,
      networkByInstance: networkByInstanceReal,
      // K8s-prod series: same as per-instance node network
      networkByInstanceK8sProd: networkByInstanceReal,
      // HPA: real CH data or empty
      hpaTimeSeries: hpaTimeSeriesReal,
      hpaMinMaxTimeSeries: hpaMinMaxTimeSeriesReal,
      hpaConditionTimeSeries: hpaConditionTimeSeriesReal,
      hpaTotalCount,
      // VPA: real CH data or empty (empty when no VPA CRD / collector)
      vpaTargetCpuTimeSeries: vpaTargetCpuTimeSeriesReal,
      vpaTargetMemoryTimeSeries: vpaTargetMemoryTimeSeriesReal,
      vpaTotalCount,
      // PDB: real CH data or empty
      pdbTimeSeries: pdbTimeSeriesReal,
      pdbTotalDisruptionsAllowed,
      // Memory working set: real CH data or empty
      memoryWorkingSetByPod: memWorkingSetByPodReal,
      // Per-pod granularity (pods view)
      cpuByPod: cpuByPodReal,
      memoryByPod: memoryByPodReal,
      cpuThrottledByPod: cpuThrottledByPodReal,
      oomKilledByPod: oomKilledByPodReal,
      // Node conditions from ClickHouse
      nodeConditionDiskPressure: nodeCondDiskPressure,
      nodeConditionMemoryPressure: nodeCondMemPressure,
      nodeConditionPidPressure: nodeCondPidPressure,
      nodeConditionNetworkUnavailable: nodeCondNetUnavailable,
      // Namespace workload gauges
      podsByNamespace: nsPodCountTsFromCh,
      deploymentsByNamespace: nsDeployCountTsFromCh,
      servicesByNamespace: nsServiceCountTsFromCh,
      ingressByNamespace: nsIngressCountTsFromCh,
      // Deployment replica gauges
      deploymentDesiredReplicas: depDesiredTsFromCh,
      deploymentAvailableReplicas: depAvailableTsFromCh,
      deploymentUnavailableReplicas: depUnavailableTsFromCh,
      deploymentUpdatedReplicas: depUpdatedTsFromCh,
      // PV gauges
      pvPhaseTimeSeries: pvPhaseTsFromCh,
      pvStorageClassTimeSeries: pvStorageClassTsFromCh,
      pvCapacityByClassTimeSeries: pvCapacityByClassTsFromCh,
      pvUsageByNamespaceTimeSeries: pvUsageByNsTsFromCh,
      pvInodesUsedByNsTimeSeries: pvInodesUsedByNsTsFromCh,
    };
  }

  /**
   * Record gauge snapshots into ClickHouse so they accumulate over time
   * and can be queried as time series (lines instead of dots).
   * Fire-and-forget — failures are logged but don't block the response.
   */
  private async recordGaugeSnapshots(
    clusterIdList: string,
    gauges: {
      qosCount: Record<string, number>;
      podPhaseCount: Record<string, number>;
      podRestartMap: Record<string, number>;
      namespacePodCount: Record<string, number>;
      namespaceDeploymentCount: Record<string, number>;
      deploymentReplicaMap: Record<string, { desired: number; available: number; unavailable: number; updated: number }>;
      pvPhaseCount: Record<string, number>;
      pvStorageClassCount: Record<string, number>;
      pvCapacityByClass: Record<string, number>;
      pvUsageByNamespace: Record<string, number>;
    },
  ): Promise<void> {
    try {
      const rawTable = this.clickhouse.qualifyTable("kubernetes_metrics");
      const now = new Date().toISOString().replace("T", " ").replace("Z", "");
      const firstClusterId = clusterIdList.replace(/'/g, "").split(",")[0]?.trim() ?? "";
      const esc = (s: string) => s.replace(/'/g, "\\'");

      const rows: string[] = [];

      // ── Overview gauges ─────────────────────────────────────────────
      // QoS distribution
      for (const [cls, count] of Object.entries(gauges.qosCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'cluster', '${firstClusterId}', '', 'k8s.cluster.pod.qos', ${count}, {'class': '${cls}'})`);
      }
      // Pod phase distribution
      for (const [phase, count] of Object.entries(gauges.podPhaseCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'cluster', '${firstClusterId}', '', 'k8s.cluster.pod.phase', ${count}, {'phase': '${phase}'})`);
      }
      // Container restarts (top 10)
      const topRestarts = Object.entries(gauges.podRestartMap).sort(([, a], [, b]) => b - a).slice(0, 10);
      for (const [podName, restarts] of topRestarts) {
        if (restarts <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'pod', '${esc(podName)}', '', 'k8s.cluster.container.restarts', ${restarts}, map())`);
      }

      // ── Namespace gauges ────────────────────────────────────────────
      // Pods per namespace
      for (const [ns, count] of Object.entries(gauges.namespacePodCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'namespace', '${esc(ns)}', '${esc(ns)}', 'k8s.namespace.pod.count', ${count}, map())`);
      }
      // Deployments per namespace
      for (const [ns, count] of Object.entries(gauges.namespaceDeploymentCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'namespace', '${esc(ns)}', '${esc(ns)}', 'k8s.namespace.deployment.count', ${count}, map())`);
      }

      // ── Deployment replica gauges ───────────────────────────────────
      for (const [depName, r] of Object.entries(gauges.deploymentReplicaMap)) {
        const safe = esc(depName);
        rows.push(`('${now}', '${firstClusterId}', 'deployment', '${safe}', '', 'k8s.deployment.replicas.desired', ${r.desired}, map())`);
        rows.push(`('${now}', '${firstClusterId}', 'deployment', '${safe}', '', 'k8s.deployment.replicas.available', ${r.available}, map())`);
        rows.push(`('${now}', '${firstClusterId}', 'deployment', '${safe}', '', 'k8s.deployment.replicas.unavailable', ${r.unavailable}, map())`);
        rows.push(`('${now}', '${firstClusterId}', 'deployment', '${safe}', '', 'k8s.deployment.replicas.updated', ${r.updated}, map())`);
      }

      // ── PV gauges ──────────────────────────────────────────────────
      // PV phase distribution
      for (const [phase, count] of Object.entries(gauges.pvPhaseCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'cluster', '${firstClusterId}', '', 'k8s.cluster.pv.phase', ${count}, {'phase': '${phase}'})`);
      }
      // PV count by storage class
      for (const [sc, count] of Object.entries(gauges.pvStorageClassCount)) {
        if (count <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'cluster', '${firstClusterId}', '', 'k8s.cluster.pv.storage_class_count', ${count}, {'storageclass': '${esc(sc)}'})`);
      }
      // PV capacity by storage class (GiB)
      for (const [sc, capGiB] of Object.entries(gauges.pvCapacityByClass)) {
        if (capGiB <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'cluster', '${firstClusterId}', '', 'k8s.cluster.pv.capacity_by_class', ${Math.round(capGiB * 100) / 100}, {'storageclass': '${esc(sc)}'})`);
      }
      // PV usage by namespace (GiB, bound PVCs)
      for (const [ns, capGiB] of Object.entries(gauges.pvUsageByNamespace)) {
        if (capGiB <= 0) continue;
        rows.push(`('${now}', '${firstClusterId}', 'namespace', '${esc(ns)}', '${esc(ns)}', 'k8s.namespace.pv.usage', ${Math.round(capGiB * 100) / 100}, map())`);
      }

      if (rows.length === 0) return;

      await this.clickhouse.getClient().query({
        query: `
          INSERT INTO ${rawTable}
            (timestamp, cluster_id, resource_type, resource_name, namespace, metric_name, value, labels)
          VALUES ${rows.join(",\n")}
        `,
      });
    } catch (err) {
      this.logger.warn(`Failed to record gauge snapshots: ${err}`);
    }
  }

  /**
   * Query a metric grouped by namespace column (not labels).
   * Used for agent-collected metrics like k8s.service.count, k8s.ingress.count.
   */
  private async queryGroupedByNamespace(
    srcDb: string,
    tsExpr: string,
    tsWhere: string,
    avgFn: string,
    clusterIdList: string,
    metricName: string,
    extraWhere = "",
  ): Promise<Record<string, Array<[number, number]>>> {
    const res = await this.clickhouse.getClient().query({
      query: `
        SELECT
          ${tsExpr}    AS ts_ms,
          namespace    AS grp,
          ${avgFn}     AS avg_val
        FROM ${srcDb}
        WHERE cluster_id IN (${clusterIdList})
          AND metric_name = '${metricName}'
          AND namespace != ''
          AND ${tsWhere}
          ${extraWhere}
        GROUP BY ts_ms, grp
        ORDER BY ts_ms ASC
      `,
      format: "JSONEachRow",
    });
    const rows = (await res.json()) as Array<{ ts_ms: string | number; grp: string; avg_val: string | number }>;
    const grp: Record<string, Array<[number, number]>> = {};
    for (const r of rows) {
      const key = r.grp || "Unknown";
      if (!grp[key]) grp[key] = [];
      grp[key].push([Number(r.ts_ms), Number(r.avg_val)]);
    }
    return grp;
  }

  private emptyResponse(): K8sOverviewResponse {
    return {
      overview: {
        clusterInfo: {
          name: "",
          version: "",
          platform: "",
          region: "",
          provider: "",
          apiServerUrl: "",
          createdAt: new Date().toISOString(),
        },
        cpuUsage: { real: 0, requests: 0, limits: 0, total: 0 },
        ramUsage: { real: 0, requests: 0, limits: 0, total: 0 },
        nodes: 0,
        namespaces: 0,
        runningPods: 0,
        services: 0,
        deployments: 0,
        resourceCounts: [],
      },
      statCards: [],
      cpuUsagePercentages: { real: 0, requests: 0, limits: 0 },
      ramUsagePercentages: { real: 0, requests: 0, limits: 0 },
      resourceCountTimeSeries: [],
      clusterCpuUtilization: [],
      clusterMemoryUtilization: [],
      cpuByNamespace: [],
      memoryByNamespace: [],
      cpuByInstance: [],
      memoryByInstance: [],
      diskByNode: [],
      networkByNode: [],
      cpuThrottledByNamespace: [],
      cpuThrottledByInstance: [],
      podsQoSData: [],
      podsStatusReason: [],
      oomEventsByNamespace: [],
      containerRestarts: [],
      networkByDevice: [],
      networkPacketsDropped: [],
      networkByNamespace: [],
      networkRxByNamespace: [],
      networkTxByNamespace: [],
      networkByInstance: [],
      networkByInstanceK8sProd: [],
      hpaTimeSeries: [],
      hpaMinMaxTimeSeries: [],
      hpaConditionTimeSeries: [],
      hpaTotalCount: 0,
      vpaTargetCpuTimeSeries: [],
      vpaTargetMemoryTimeSeries: [],
      vpaTotalCount: 0,
      pdbTimeSeries: [],
      pdbTotalDisruptionsAllowed: 0,
      memoryWorkingSetByPod: [],
      cpuByPod: [],
      memoryByPod: [],
      cpuThrottledByPod: [],
      oomKilledByPod: [],
      nodeConditionDiskPressure: [],
      nodeConditionMemoryPressure: [],
      nodeConditionPidPressure: [],
      nodeConditionNetworkUnavailable: [],
      podsByNamespace: [],
      deploymentsByNamespace: [],
      servicesByNamespace: [],
      ingressByNamespace: [],
      deploymentDesiredReplicas: [],
      deploymentAvailableReplicas: [],
      deploymentUnavailableReplicas: [],
      deploymentUpdatedReplicas: [],
      pvPhaseTimeSeries: [],
      pvStorageClassTimeSeries: [],
      pvCapacityByClassTimeSeries: [],
      pvUsageByNamespaceTimeSeries: [],
      pvInodesUsedByNsTimeSeries: [],
    };
  }
}
