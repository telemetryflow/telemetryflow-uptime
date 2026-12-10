import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface AtlasQueryRecord {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  connection_id: string;
  cluster_name: string;
  namespace: string;
  query_hash: string;
  query_text: string;
  exec_count: number;
  total_execution_time_ms: number;
  avg_execution_time_ms: number;
  max_execution_time_ms: number;
  docs_examined: number;
  docs_returned: number;
  sort_spec?: string;
  indexes_used?: string;
  labels: Record<string, string>;
}

export interface AtlasSlowQueryResult {
  timestamp: string;
  namespace: string;
  query_hash: string;
  query_text: string;
  exec_count: number;
  total_execution_time_ms: number;
  avg_execution_time_ms: number;
  max_execution_time_ms: number;
  docs_examined: number;
  docs_returned: number;
  sort_spec: string;
  indexes_used: string;
}

export interface AtlasTargetingRatioResult {
  namespace: string;
  query_hash: string;
  query_text: string;
  total_docs_examined: number;
  total_docs_returned: number;
  targeting_ratio: number;
  exec_count: number;
  avg_execution_time_ms: number;
}

@Injectable()
export class AtlasQueriesClickhouseRepository {
  private readonly logger = new Logger(AtlasQueriesClickhouseRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertQueriesBatch(records: AtlasQueryRecord[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_mongodb_atlas_queries"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert Atlas queries: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  async querySlowQueries(params: {
    connectionId: string;
    organizationId: string;
    clusterName?: string;
    namespace?: string;
    from: Date;
    to: Date;
    threshold?: number;
    page?: number;
    limit?: number;
  }): Promise<{ items: AtlasSlowQueryResult[]; total: number }> {
    const {
      connectionId,
      organizationId,
      clusterName,
      namespace,
      from,
      to,
      threshold,
      page = 1,
      limit = 20,
    } = params;

    const offset = (page - 1) * limit;

    const qp: Record<string, unknown> = {
      organizationId,
      connectionId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
      offset,
      limit,
    };

    let whereExtra = "";
    if (clusterName) {
      whereExtra += " AND cluster_name = {clusterName:String}";
      qp.clusterName = clusterName;
    }
    if (namespace) {
      whereExtra += " AND namespace = {namespace:String}";
      qp.namespace = namespace;
    }
    if (threshold) {
      whereExtra += " AND avg_execution_time_ms >= {threshold:Float64}";
      qp.threshold = threshold;
    }

    // Count query
    const countQuery = `
      SELECT count(DISTINCT query_hash) AS total
      FROM ${this.q("db_mongodb_atlas_queries")}
      WHERE organization_id = {organizationId:String}
        AND connection_id = {connectionId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
        ${whereExtra}
    `;
    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const countRows = (await countResult.json()) as any[];
    const total = Number(countRows[0]?.total ?? 0);

    // Data query
    const dataQuery = `
      SELECT
        timestamp,
        namespace,
        query_hash,
        any(query_text) AS query_text,
        sum(exec_count) AS exec_count,
        sum(total_execution_time_ms) AS total_execution_time_ms,
        avg(avg_execution_time_ms) AS avg_execution_time_ms,
        max(max_execution_time_ms) AS max_execution_time_ms,
        sum(docs_examined) AS docs_examined,
        sum(docs_returned) AS docs_returned,
        any(sort_spec) AS sort_spec,
        any(indexes_used) AS indexes_used
      FROM ${this.q("db_mongodb_atlas_queries")}
      WHERE organization_id = {organizationId:String}
        AND connection_id = {connectionId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
        ${whereExtra}
      GROUP BY query_hash, namespace, timestamp
      ORDER BY avg_execution_time_ms DESC
      LIMIT {limit:UInt32} OFFSET {offset:UInt32}
    `;
    const dataResult = await this.clickhouse.getClient().query({
      query: dataQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const rows = (await dataResult.json()) as any[];

    const items: AtlasSlowQueryResult[] = rows.map((r) => ({
      timestamp: String(r.timestamp),
      namespace: String(r.namespace ?? ""),
      query_hash: String(r.query_hash ?? ""),
      query_text: String(r.query_text ?? ""),
      exec_count: Number(r.exec_count ?? 0),
      total_execution_time_ms: Number(r.total_execution_time_ms ?? 0),
      avg_execution_time_ms: Number(r.avg_execution_time_ms ?? 0),
      max_execution_time_ms: Number(r.max_execution_time_ms ?? 0),
      docs_examined: Number(r.docs_examined ?? 0),
      docs_returned: Number(r.docs_returned ?? 0),
      sort_spec: String(r.sort_spec ?? ""),
      indexes_used: String(r.indexes_used ?? ""),
    }));

    return { items, total };
  }

  async queryTargetingRatios(params: {
    connectionId: string;
    organizationId: string;
    clusterName?: string;
    from: Date;
    to: Date;
    page?: number;
    limit?: number;
  }): Promise<{ items: AtlasTargetingRatioResult[]; total: number }> {
    const {
      connectionId,
      organizationId,
      clusterName,
      from,
      to,
      page = 1,
      limit = 20,
    } = params;

    const offset = (page - 1) * limit;

    const qp: Record<string, unknown> = {
      organizationId,
      connectionId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
      offset,
      limit,
    };

    let whereExtra = "";
    if (clusterName) {
      whereExtra += " AND cluster_name = {clusterName:String}";
      qp.clusterName = clusterName;
    }

    // Count distinct query hashes
    const countQuery = `
      SELECT count(DISTINCT query_hash) AS total
      FROM ${this.q("db_mongodb_atlas_queries")}
      WHERE organization_id = {organizationId:String}
        AND connection_id = {connectionId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
        ${whereExtra}
        AND docs_returned > 0
    `;
    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const countRows = (await countResult.json()) as any[];
    const total = Number(countRows[0]?.total ?? 0);

    // Targeting ratio aggregation
    const dataQuery = `
      SELECT
        namespace,
        query_hash,
        any(query_text) AS query_text,
        sum(docs_examined) AS total_docs_examined,
        sum(docs_returned) AS total_docs_returned,
        if(sum(docs_returned) > 0, sum(docs_examined) / sum(docs_returned), 0) AS targeting_ratio,
        sum(exec_count) AS exec_count,
        avg(avg_execution_time_ms) AS avg_execution_time_ms
      FROM ${this.q("db_mongodb_atlas_queries")}
      WHERE organization_id = {organizationId:String}
        AND connection_id = {connectionId:String}
        AND timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp <= parseDateTime64BestEffort({toTime:String}, 3)
        ${whereExtra}
      GROUP BY query_hash, namespace
      HAVING total_docs_returned > 0
      ORDER BY targeting_ratio DESC
      LIMIT {limit:UInt32} OFFSET {offset:UInt32}
    `;
    const dataResult = await this.clickhouse.getClient().query({
      query: dataQuery,
      query_params: qp,
      format: "JSONEachRow",
    });
    const rows = (await dataResult.json()) as any[];

    const items: AtlasTargetingRatioResult[] = rows.map((r) => ({
      namespace: String(r.namespace ?? ""),
      query_hash: String(r.query_hash ?? ""),
      query_text: String(r.query_text ?? ""),
      total_docs_examined: Number(r.total_docs_examined ?? 0),
      total_docs_returned: Number(r.total_docs_returned ?? 0),
      targeting_ratio: Number(r.targeting_ratio ?? 0),
      exec_count: Number(r.exec_count ?? 0),
      avg_execution_time_ms: Number(r.avg_execution_time_ms ?? 0),
    }));

    return { items, total };
  }
}
