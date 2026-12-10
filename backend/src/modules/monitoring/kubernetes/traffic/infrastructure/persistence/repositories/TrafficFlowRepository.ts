import { Injectable, Logger } from '@nestjs/common';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';

/** Normalized flow record ready for ClickHouse insertion. */
export interface FlowRecord {
  timestamp: string; // ISO-8601
  source: string;
  sourceWorkload: string;
  sourceNamespace: string;
  destWorkload: string;
  destNamespace: string;
  protocol: string;
  port: number;
  l7Protocol: string;
  httpMethod: string;
  httpPath: string;
  httpStatus: number;
  bytesSent: number;
  bytesRecv: number;
  packets: number;
  verdict: string;
  dropReason: string;
  latencyMs: number;
  dnsQuery: string;
  dnsRcode: string;
  dnsTtl: number;
  sampleRatio: number;
}

export interface AggregatedFlowRow {
  srcWorkload: string;
  srcNamespace: string;
  dstWorkload: string;
  dstNamespace: string;
  protocol: string;
  l7Protocol: string;
  requestRate: number;
  errorRate: number;
  bytesSent: number;
  bytesRecv: number;
  avgLatencyMs: number;
}

export interface TopPathRow {
  httpMethod: string;
  httpPath: string;
  count: number;
  avgLatencyMs: number;
  errorPct: number;
}

export interface DnsRow {
  query: string;
  rcode: string;
  count: number;
  avgTtl: number;
  nxCount: number;
}

export interface DropRow {
  sourceWorkload: string;
  destWorkload: string;
  reason: string;
  count: number;
}

/** Convert an ISO-8601 string to the ClickHouse DateTime literal form. */
function chDateTime(iso: string): string {
  return iso.replace('T', ' ').replace('Z', '');
}

/** Truncate an ISO-8601 timestamp to its minute bucket (ClickHouse DateTime form). */
function minuteBucket(iso: string): string {
  const d = new Date(iso);
  d.setUTCSeconds(0, 0);
  return chDateTime(d.toISOString());
}

/** Truncate an ISO-8601 timestamp to its hour bucket (ClickHouse DateTime form). */
function hourBucket(iso: string): string {
  const d = new Date(iso);
  d.setUTCMinutes(0, 0, 0);
  return chDateTime(d.toISOString());
}

interface RollupAccumulator {
  period_start: string;
  organization_id: string;
  cluster_id: string;
  src_workload: string;
  dst_workload: string;
  src_namespace: string;
  dst_namespace: string;
  port: number;
  protocol: string;
  l7_protocol: string;
  flow_count: number;
  bytes_sent: number;
  bytes_recv: number;
  request_count: number;
  error_count: number;
  latency_sum: number;
  latency_count: number;
}

/**
 * ClickHouse persistence for K8s traffic flows. Writes go through async_insert;
 * reads are parameterized and wrap datetime bounds with
 * parseDateTime64BestEffort. A ClickHouse failure is logged, never thrown to the
 * agent (ingestion), and returns empty for reads.
 */
@Injectable()
export class TrafficFlowRepository {
  private readonly logger = new Logger(TrafficFlowRepository.name);
  private static readonly INSERT_SETTINGS = {
    async_insert: 1,
    wait_for_async_insert: 1,
  } as const;

  constructor(private readonly clickHouse: ClickHouseService) {}

  private get db(): string {
    return this.clickHouse.getDatabase();
  }

  /**
   * Persist a batch of flows: raw rows + per-minute / per-hour service-pair
   * rollups + DNS L7 extraction + dropped-flow extraction.
   */
  async ingest(
    organizationId: string,
    clusterId: string,
    tenantId: string,
    flows: FlowRecord[],
  ): Promise<boolean> {
    if (!flows.length) return true;
    const client = this.clickHouse.getClient();
    const settings = TrafficFlowRepository.INSERT_SETTINGS;

    const minuteRollups = new Map<string, RollupAccumulator>();
    const hourRollups = new Map<string, RollupAccumulator>();
    const dnsRows: Array<Record<string, unknown>> = [];
    const dropRows: Array<Record<string, unknown>> = [];

    const rawRows = flows.map((f) => {
      this.accumulate(minuteRollups, organizationId, clusterId, f, minuteBucket(f.timestamp));
      this.accumulate(hourRollups, organizationId, clusterId, f, hourBucket(f.timestamp));

      if (f.l7Protocol.toUpperCase() === 'DNS' && f.dnsQuery) {
        const rcode = f.dnsRcode || 'NoError';
        dnsRows.push({
          timestamp: chDateTime(f.timestamp),
          organization_id: organizationId,
          cluster_id: clusterId,
          query: f.dnsQuery,
          rcode,
          count: 1,
          avg_ttl: f.dnsTtl,
          nx_count: rcode.toUpperCase() === 'NXDOMAIN' ? 1 : 0,
        });
      }

      if (f.verdict === 'dropped') {
        dropRows.push({
          timestamp: chDateTime(f.timestamp),
          organization_id: organizationId,
          cluster_id: clusterId,
          source_workload: f.sourceWorkload,
          dest_workload: f.destWorkload,
          reason: f.dropReason || 'unknown',
          count: 1,
        });
      }

      return {
        timestamp: chDateTime(f.timestamp),
        organization_id: organizationId,
        tenant_id: tenantId,
        cluster_id: clusterId,
        source: f.source,
        source_workload: f.sourceWorkload,
        source_namespace: f.sourceNamespace,
        dest_workload: f.destWorkload,
        dest_namespace: f.destNamespace,
        protocol: f.protocol,
        port: f.port,
        l7_protocol: f.l7Protocol,
        http_method: f.httpMethod,
        http_path: f.httpPath,
        http_status: f.httpStatus,
        bytes_sent: f.bytesSent,
        bytes_recv: f.bytesRecv,
        packets: f.packets,
        verdict: f.verdict,
        drop_reason: f.dropReason,
        latency_ms: f.latencyMs,
        sample_ratio: f.sampleRatio,
      };
    });

    try {
      await client.insert({
        table: `${this.db}.db_k8s_traffic_flows`,
        values: rawRows,
        format: 'JSONEachRow',
        clickhouse_settings: settings,
      });

      await client.insert({
        table: `${this.db}.db_k8s_traffic_flows_1m`,
        values: [...minuteRollups.values()],
        format: 'JSONEachRow',
        clickhouse_settings: settings,
      });

      await client.insert({
        table: `${this.db}.db_k8s_traffic_flows_1h`,
        values: [...hourRollups.values()],
        format: 'JSONEachRow',
        clickhouse_settings: settings,
      });

      if (dnsRows.length) {
        await client.insert({
          table: `${this.db}.db_k8s_traffic_dns`,
          values: dnsRows,
          format: 'JSONEachRow',
          clickhouse_settings: settings,
        });
      }

      if (dropRows.length) {
        await client.insert({
          table: `${this.db}.db_k8s_traffic_drops`,
          values: dropRows,
          format: 'JSONEachRow',
          clickhouse_settings: settings,
        });
      }
      return true;
    } catch (err: any) {
      this.logger.error(`traffic flow ingest failed: ${err?.message}`);
      return false;
    }
  }

  private accumulate(
    target: Map<string, RollupAccumulator>,
    organizationId: string,
    clusterId: string,
    f: FlowRecord,
    periodStart: string,
  ): void {
    const key = [
      periodStart,
      f.sourceWorkload,
      f.destWorkload,
      f.port,
      f.protocol,
      f.l7Protocol,
    ].join('|');
    const isRequest = f.l7Protocol !== '' || f.httpStatus > 0;
    const isError = f.httpStatus >= 500 || f.verdict === 'error';
    const hasLatency = f.latencyMs > 0;

    const existing = target.get(key);
    if (existing) {
      existing.flow_count += 1;
      existing.bytes_sent += f.bytesSent;
      existing.bytes_recv += f.bytesRecv;
      existing.request_count += isRequest ? 1 : 0;
      existing.error_count += isError ? 1 : 0;
      existing.latency_sum += f.latencyMs;
      existing.latency_count += hasLatency ? 1 : 0;
      return;
    }
    target.set(key, {
      period_start: periodStart,
      organization_id: organizationId,
      cluster_id: clusterId,
      src_workload: f.sourceWorkload,
      dst_workload: f.destWorkload,
      src_namespace: f.sourceNamespace,
      dst_namespace: f.destNamespace,
      port: f.port,
      protocol: f.protocol,
      l7_protocol: f.l7Protocol,
      flow_count: 1,
      bytes_sent: f.bytesSent,
      bytes_recv: f.bytesRecv,
      request_count: isRequest ? 1 : 0,
      error_count: isError ? 1 : 0,
      latency_sum: f.latencyMs,
      latency_count: hasLatency ? 1 : 0,
    });
  }

  // ── Reads ──────────────────────────────────────────────────────────────────

  async getAggregatedFlows(params: {
    organizationId: string;
    clusterId: string;
    namespace?: string;
    from: string;
    to: string;
    limit: number;
    offset: number;
  }): Promise<{ items: AggregatedFlowRow[]; total: number }> {
    // Window seconds guard against divide-by-zero for rate math.
    const windowSeconds = Math.max(
      1,
      (new Date(params.to).getTime() - new Date(params.from).getTime()) / 1000,
    );
    const nsClause = params.namespace
      ? `AND dst_workload IN (
           SELECT DISTINCT dest_workload FROM ${this.db}.db_k8s_traffic_flows
            WHERE organization_id = {orgId:String}
              AND cluster_id = {clusterId:String}
              AND dest_namespace = {namespace:String}
              AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                                AND parseDateTime64BestEffort({toTime:String}, 3)
         )`
      : '';
    const sql = `
      SELECT
        src_workload AS srcWorkload,
        dst_workload AS dstWorkload,
        any(src_namespace) AS srcNamespace,
        any(dst_namespace) AS dstNamespace,
        any(protocol) AS protocol,
        any(l7_protocol) AS l7Protocol,
        sum(request_count) AS requestSum,
        sum(error_count) AS errorSum,
        sum(bytes_sent) AS bytesSent,
        sum(bytes_recv) AS bytesRecv,
        sum(latency_sum) AS latencySum,
        sum(latency_count) AS latencyCount
      FROM ${this.db}.db_k8s_traffic_flows_1m
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND period_start BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                             AND parseDateTime64BestEffort({toTime:String}, 3)
        ${nsClause}
      GROUP BY src_workload, dst_workload
      ORDER BY bytesSent DESC
      LIMIT {limit:UInt32} OFFSET {offset:UInt32}`;

    const countSql = `
      SELECT count() AS total FROM (
        SELECT src_workload, dst_workload
        FROM ${this.db}.db_k8s_traffic_flows_1m
        WHERE organization_id = {orgId:String}
          AND cluster_id = {clusterId:String}
          AND period_start BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                               AND parseDateTime64BestEffort({toTime:String}, 3)
          ${nsClause}
        GROUP BY src_workload, dst_workload
      )`;

    const query_params = {
      orgId: params.organizationId,
      clusterId: params.clusterId,
      namespace: params.namespace ?? '',
      fromTime: params.from,
      toTime: params.to,
      limit: params.limit,
      offset: params.offset,
    };

    try {
      const client = this.clickHouse.getClient();
      const [rowsRes, countRes] = await Promise.all([
        client.query({ query: sql, query_params, format: 'JSONEachRow' }),
        client.query({ query: countSql, query_params, format: 'JSONEachRow' }),
      ]);
      const rows = await rowsRes.json<any>();
      const counts = await countRes.json<any>();
      const items: AggregatedFlowRow[] = rows.map((r: any) => {
        const latencyCount = Number(r.latencyCount) || 0;
        return {
          srcWorkload: r.srcWorkload,
          srcNamespace: r.srcNamespace,
          dstWorkload: r.dstWorkload,
          dstNamespace: r.dstNamespace,
          protocol: r.protocol,
          l7Protocol: r.l7Protocol,
          requestRate: Number(r.requestSum) / windowSeconds,
          errorRate: Number(r.errorSum) / windowSeconds,
          bytesSent: Number(r.bytesSent),
          bytesRecv: Number(r.bytesRecv),
          avgLatencyMs: latencyCount ? Number(r.latencySum) / latencyCount : 0,
        };
      });
      return { items, total: Number(counts[0]?.total ?? 0) };
    } catch (err: any) {
      this.logger.error(`getAggregatedFlows failed: ${err?.message}`);
      return { items: [], total: 0 };
    }
  }

  async getTopPaths(params: {
    organizationId: string;
    clusterId: string;
    from: string;
    to: string;
    limit: number;
  }): Promise<TopPathRow[]> {
    const sql = `
      SELECT
        http_method AS httpMethod,
        http_path AS httpPath,
        count() AS cnt,
        avg(latency_ms) AS avgLatencyMs,
        (countIf(http_status >= 400) * 100.0) / count() AS errorPct
      FROM ${this.db}.db_k8s_traffic_flows
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND http_path != ''
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY http_method, http_path
      ORDER BY cnt DESC
      LIMIT {limit:UInt32}`;
    try {
      const res = await this.clickHouse.getClient().query({
        query: sql,
        query_params: {
          orgId: params.organizationId,
          clusterId: params.clusterId,
          fromTime: params.from,
          toTime: params.to,
          limit: params.limit,
        },
        format: 'JSONEachRow',
      });
      const rows = await res.json<any>();
      return rows.map((r: any) => ({
        httpMethod: r.httpMethod,
        httpPath: r.httpPath,
        count: Number(r.cnt),
        avgLatencyMs: Number(r.avgLatencyMs) || 0,
        errorPct: Number(r.errorPct) || 0,
      }));
    } catch (err: any) {
      this.logger.error(`getTopPaths failed: ${err?.message}`);
      return [];
    }
  }

  async getDns(params: {
    organizationId: string;
    clusterId: string;
    from: string;
    to: string;
    limit: number;
  }): Promise<DnsRow[]> {
    const sql = `
      SELECT
        query,
        any(rcode) AS rcode,
        sum(count) AS cnt,
        avg(avg_ttl) AS avgTtl,
        sum(nx_count) AS nxCount
      FROM ${this.db}.db_k8s_traffic_dns
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY query
      ORDER BY cnt DESC
      LIMIT {limit:UInt32}`;
    try {
      const res = await this.clickHouse.getClient().query({
        query: sql,
        query_params: {
          orgId: params.organizationId,
          clusterId: params.clusterId,
          fromTime: params.from,
          toTime: params.to,
          limit: params.limit,
        },
        format: 'JSONEachRow',
      });
      const rows = await res.json<any>();
      return rows.map((r: any) => ({
        query: r.query,
        rcode: r.rcode,
        count: Number(r.cnt),
        avgTtl: Number(r.avgTtl) || 0,
        nxCount: Number(r.nxCount) || 0,
      }));
    } catch (err: any) {
      this.logger.error(`getDns failed: ${err?.message}`);
      return [];
    }
  }

  async getDrops(params: {
    organizationId: string;
    clusterId: string;
    from: string;
    to: string;
    limit: number;
  }): Promise<DropRow[]> {
    const sql = `
      SELECT
        source_workload AS sourceWorkload,
        dest_workload AS destWorkload,
        reason,
        sum(count) AS cnt
      FROM ${this.db}.db_k8s_traffic_drops
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY source_workload, dest_workload, reason
      ORDER BY cnt DESC
      LIMIT {limit:UInt32}`;
    try {
      const res = await this.clickHouse.getClient().query({
        query: sql,
        query_params: {
          orgId: params.organizationId,
          clusterId: params.clusterId,
          fromTime: params.from,
          toTime: params.to,
          limit: params.limit,
        },
        format: 'JSONEachRow',
      });
      const rows = await res.json<any>();
      return rows.map((r: any) => ({
        sourceWorkload: r.sourceWorkload,
        destWorkload: r.destWorkload,
        reason: r.reason,
        count: Number(r.cnt),
      }));
    } catch (err: any) {
      this.logger.error(`getDrops failed: ${err?.message}`);
      return [];
    }
  }

  /** Aggregate summary counts + top talkers for the overview panel. */
  async getOverview(params: {
    organizationId: string;
    clusterId: string;
    from: string;
    to: string;
  }): Promise<{
    totalFlows: number;
    requestRate: number;
    errorRate: number;
    droppedFlows: number;
    servicePairs: number;
    dnsQueries: number;
    topTalkers: Array<{ workload: string; requestRate: number }>;
  }> {
    const windowSeconds = Math.max(
      1,
      (new Date(params.to).getTime() - new Date(params.from).getTime()) / 1000,
    );
    const query_params = {
      orgId: params.organizationId,
      clusterId: params.clusterId,
      fromTime: params.from,
      toTime: params.to,
    };
    const summarySql = `
      SELECT
        sum(flow_count) AS totalFlows,
        sum(request_count) AS requestSum,
        sum(error_count) AS errorSum,
        uniqExact((src_workload, dst_workload)) AS servicePairs
      FROM ${this.db}.db_k8s_traffic_flows_1m
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND period_start BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                             AND parseDateTime64BestEffort({toTime:String}, 3)`;
    const dropSql = `
      SELECT sum(count) AS droppedFlows
      FROM ${this.db}.db_k8s_traffic_drops
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)`;
    const dnsSql = `
      SELECT sum(count) AS dnsQueries
      FROM ${this.db}.db_k8s_traffic_dns
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND timestamp BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                          AND parseDateTime64BestEffort({toTime:String}, 3)`;
    const talkersSql = `
      SELECT src_workload AS workload, sum(request_count) AS requestSum
      FROM ${this.db}.db_k8s_traffic_flows_1m
      WHERE organization_id = {orgId:String}
        AND cluster_id = {clusterId:String}
        AND period_start BETWEEN parseDateTime64BestEffort({fromTime:String}, 3)
                             AND parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY src_workload
      ORDER BY requestSum DESC
      LIMIT 10`;

    try {
      const client = this.clickHouse.getClient();
      const [sRes, dRes, nRes, tRes] = await Promise.all([
        client.query({ query: summarySql, query_params, format: 'JSONEachRow' }),
        client.query({ query: dropSql, query_params, format: 'JSONEachRow' }),
        client.query({ query: dnsSql, query_params, format: 'JSONEachRow' }),
        client.query({ query: talkersSql, query_params, format: 'JSONEachRow' }),
      ]);
      const s = (await sRes.json<any>())[0] ?? {};
      const d = (await dRes.json<any>())[0] ?? {};
      const n = (await nRes.json<any>())[0] ?? {};
      const talkers = await tRes.json<any>();
      return {
        totalFlows: Number(s.totalFlows ?? 0),
        requestRate: Number(s.requestSum ?? 0) / windowSeconds,
        errorRate: Number(s.errorSum ?? 0) / windowSeconds,
        droppedFlows: Number(d.droppedFlows ?? 0),
        servicePairs: Number(s.servicePairs ?? 0),
        dnsQueries: Number(n.dnsQueries ?? 0),
        topTalkers: talkers.map((r: any) => ({
          workload: r.workload,
          requestRate: Number(r.requestSum) / windowSeconds,
        })),
      };
    } catch (err: any) {
      this.logger.error(`getOverview failed: ${err?.message}`);
      return {
        totalFlows: 0,
        requestRate: 0,
        errorRate: 0,
        droppedFlows: 0,
        servicePairs: 0,
        dnsQueries: 0,
        topTalkers: [],
      };
    }
  }
}
