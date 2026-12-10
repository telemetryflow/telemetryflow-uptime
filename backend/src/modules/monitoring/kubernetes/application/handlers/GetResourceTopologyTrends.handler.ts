import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { GetResourceTopologyTrendsQuery } from "../queries/GetResourceTopologyTrends.query";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

/** [epochMs, value] time-series point. */
type SeriesPoint = [number, number];

/**
 * Per-workload Resource Usage Trends. Arrays of [epochMs, value] buckets:
 *  - cpu:         sum of pod CPU usage        → millicores (mCore)
 *  - memory:      sum of pod memory workingset → mebibytes (Mi)
 *  - podCount:    distinct pods reporting      → count
 *  - utilization: cpu-usage / cpu-requests    → percent
 */
export interface ResourceTopologyTrendsResponse {
  cpu: SeriesPoint[];
  memory: SeriesPoint[];
  podCount: SeriesPoint[];
  utilization: SeriesPoint[];
}

const EMPTY: ResourceTopologyTrendsResponse = {
  cpu: [],
  memory: [],
  podCount: [],
  utilization: [],
};

// Pod-level metric names (identical to those queried in GetKubernetesOverview).
const M_CPU = "k8s.pod.container.cpu_usage"; // cores
const M_MEM = "k8s.pod.container.memory_working_set"; // bytes
const M_CPU_REQ = "k8s.pod.container.cpu_request"; // cores

/** Choose a bucket step (seconds) targeting ~60 points across the window. */
function stepSeconds(rangeMs: number): number {
  const target = Math.max(1, Math.round(rangeMs / 1000 / 60));
  // Snap to sane bucket sizes.
  const buckets = [
    15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 21600, 43200, 86400,
    259200,
  ];
  for (const b of buckets) if (target <= b) return b;
  return buckets[buckets.length - 1];
}

@QueryHandler(GetResourceTopologyTrendsQuery)
export class GetResourceTopologyTrendsHandler
  implements IQueryHandler<GetResourceTopologyTrendsQuery>
{
  private readonly logger = new Logger(GetResourceTopologyTrendsHandler.name);
  private readonly cache = getModuleCache("kubernetes");

  constructor(private readonly clickhouse: ClickHouseService) {}

  async execute(
    query: GetResourceTopologyTrendsQuery,
  ): Promise<ResourceTopologyTrendsResponse> {
    const cacheKey = MetricsCache.buildKey({
      k: "res-topo-trends",
      cluster: query.clusterId,
      org: query.organizationId,
      ns: query.namespace,
      wl: query.workload,
      start: query.startMs,
      end: query.endMs,
    });
    const cached = this.cache.get<ResourceTopologyTrendsResponse>(cacheKey);
    if (cached !== undefined) return cached;

    const result = await this.executeUncached(query);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeUncached(
    query: GetResourceTopologyTrendsQuery,
  ): Promise<ResourceTopologyTrendsResponse> {
    const { clusterId, organizationId, namespace, workload } = query;
    if (!clusterId || !namespace || !workload) return EMPTY;

    const endMs = query.endMs > 0 ? query.endMs : Date.now();
    const startMs =
      query.startMs > 0 && query.startMs < endMs
        ? query.startMs
        : endMs - 3600_000;
    const step = stepSeconds(endMs - startMs);

    // ClickHouse DateTime64 boundaries: pass ISO strings via
    // parseDateTime64BestEffort (per backend/CLAUDE.md). Epoch bucket is emitted
    // as toUnixTimestamp(toStartOfInterval(...)) * 1000 — NEVER
    // toUnixTimestamp64Milli on a DateTime bucket (Code 43).
    const rawTable = this.clickhouse.qualifyTable("kubernetes_metrics");
    const sql = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL {step:UInt32} SECOND)) * 1000 AS ts_ms,
        metric_name,
        sum(value)                 AS sum_val,
        uniqExact(resource_name)   AS pod_ct
      FROM ${rawTable}
      WHERE organization_id = {org:String}
        AND cluster_id = {cluster:String}
        AND resource_type = 'pod'
        AND namespace = {ns:String}
        AND (resource_name = {wl:String} OR startsWith(resource_name, concat({wl:String}, '-')))
        AND metric_name IN ({mCpu:String}, {mMem:String}, {mCpuReq:String})
        AND timestamp >= parseDateTime64BestEffort({start:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({end:String}, 3)
      GROUP BY ts_ms, metric_name
      ORDER BY ts_ms ASC
    `;

    try {
      const res = await this.clickhouse.getClient().query({
        query: sql,
        query_params: {
          step,
          org: organizationId,
          cluster: clusterId,
          ns: namespace,
          wl: workload,
          mCpu: M_CPU,
          mMem: M_MEM,
          mCpuReq: M_CPU_REQ,
          start: new Date(startMs).toISOString(),
          end: new Date(endMs).toISOString(),
        },
        format: "JSONEachRow",
      });

      const rows = (await res.json()) as Array<{
        ts_ms: string | number;
        metric_name: string;
        sum_val: string | number;
        pod_ct: string | number;
      }>;
      if (rows.length === 0) return EMPTY;

      // Bucket → per-metric values.
      const cpuByTs = new Map<number, number>(); // cores
      const memByTs = new Map<number, number>(); // bytes
      const reqByTs = new Map<number, number>(); // cores
      const podsByTs = new Map<number, number>(); // distinct pods

      for (const row of rows) {
        const ts = Number(row.ts_ms);
        const v = Number(row.sum_val) || 0;
        switch (row.metric_name) {
          case M_CPU:
            cpuByTs.set(ts, v);
            podsByTs.set(ts, Number(row.pod_ct) || 0);
            break;
          case M_MEM:
            memByTs.set(ts, v);
            break;
          case M_CPU_REQ:
            reqByTs.set(ts, v);
            break;
        }
      }

      const round = (n: number) => Math.round(n * 100) / 100;
      const allTs = Array.from(
        new Set<number>([
          ...cpuByTs.keys(),
          ...memByTs.keys(),
          ...podsByTs.keys(),
        ]),
      ).sort((a, b) => a - b);

      const cpu: SeriesPoint[] = [];
      const memory: SeriesPoint[] = [];
      const podCount: SeriesPoint[] = [];
      const utilization: SeriesPoint[] = [];

      for (const ts of allTs) {
        const cpuCores = cpuByTs.get(ts) ?? 0;
        const reqCores = reqByTs.get(ts) ?? 0;
        cpu.push([ts, round(cpuCores * 1000)]); // cores → mCore
        memory.push([ts, round((memByTs.get(ts) ?? 0) / 1024 ** 2)]); // bytes → Mi
        podCount.push([ts, podsByTs.get(ts) ?? 0]);
        utilization.push([
          ts,
          reqCores > 0 ? round((cpuCores / reqCores) * 100) : 0,
        ]);
      }

      return { cpu, memory, podCount, utilization };
    } catch (err) {
      this.logger.warn(
        `GetResourceTopologyTrends ClickHouse query failed: ${err}`,
      );
      return EMPTY;
    }
  }
}
