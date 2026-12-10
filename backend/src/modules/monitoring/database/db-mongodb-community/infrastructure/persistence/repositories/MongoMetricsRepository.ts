import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface MetricDataPoint {
  timestamp: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

export interface SlowQueryRecord {
  timestamp: string;
  database: string;
  collection: string;
  operation: string;
  fingerprint: string;
  millis: number;
  docsExamined: number;
  keysExamined: number;
  docsReturned: number;
}

export interface QueryFingerprint {
  fingerprint: string;
  operation: string;
  database: string;
  collection: string;
  totalCount: number;
  avgMillis: number;
  maxMillis: number;
  sumDocsExamined: number;
  sumDocsReturned: number;
}

export interface CollectionStats {
  database: string;
  collection: string;
  documentCount: number;
  dataSize: number;
  indexSize: number;
  avgDocSize: number;
  indexCount: number;
}

export interface IndexStats {
  name: string;
  keys: Record<string, number>;
  size: number;
  accesses: number;
  hitRatio: number;
}

@Injectable()
export class MongoMetricsRepository {
  private readonly logger = new Logger(MongoMetricsRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  // ---------------------------------------------------------------------------
  // Metrics time-series queries
  // ---------------------------------------------------------------------------

  async queryMetrics(params: {
    instanceId: string;
    organizationId: string;
    metricNames: string[];
    from: Date;
    to: Date;
    table: string;
  }): Promise<MetricDataPoint[]> {
    const { instanceId, organizationId, metricNames, from, to, table } = params;

    const isRaw = table === "db_mongodb_metrics";

    const selectCols = isRaw
      ? `
          timestamp,
          metric_name,
          metric_value   AS avg_value,
          metric_value   AS min_value,
          metric_value   AS max_value,
          1              AS count
        `
      : `
          timestamp,
          metric_name,
          avg_value,
          min_value,
          max_value,
          count
        `;

    const query = `
      SELECT ${selectCols}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        ${metricNames.length > 0 ? "AND metric_name IN {metricNames:Array(String)}" : ""}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY metric_name, timestamp ASC
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        metricNames,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{
      timestamp: string;
      metric_name: string;
      avg_value: number | string;
      min_value: number | string;
      max_value: number | string;
      count: number | string;
    }>;

    return rows.map((r) => ({
      timestamp: r.timestamp,
      metricName: r.metric_name,
      avgValue: Number(r.avg_value),
      minValue: Number(r.min_value),
      maxValue: Number(r.max_value),
      count: Number(r.count),
    }));
  }

  async insertMetrics(records: {
    timestamp: string;
    organization_id: string;
    workspace_id: string;
    instance_id: string;
    replica_set: string;
    member_state: string;
    metric_name: string;
    metric_value: number;
    labels: Record<string, string>;
  }[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_mongodb_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert MongoDB metrics: ${error.message}`, error.stack);
      throw error;
    }
  }

  // ---------------------------------------------------------------------------
  // Slow query analytics
  // ---------------------------------------------------------------------------

  async querySlowQueries(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    threshold?: number;
    limit?: number;
  }): Promise<SlowQueryRecord[]> {
    const { instanceId, organizationId, from, to, threshold, limit } = params;

    const query = `
      SELECT
        timestamp,
        database,
        collection,
        operation,
        fingerprint,
        millis,
        docs_examined,
        keys_examined,
        docs_returned
      FROM ${this.q("db_mongodb_queries")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
        ${threshold ? "AND millis >= {threshold:Float64}" : ""}
      ORDER BY millis DESC
      LIMIT {limit:UInt64}
    `;

    const qp: Record<string, unknown> = {
      organizationId,
      instanceId,
      fromTime: from.toISOString(),
      toTime: to.toISOString(),
      limit: limit || 50,
    };
    if (threshold) qp.threshold = threshold;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    return rows.map((r) => ({
      timestamp: r.timestamp,
      database: r.database,
      collection: r.collection,
      operation: r.operation,
      fingerprint: r.fingerprint,
      millis: Number(r.millis),
      docsExamined: Number(r.docs_examined),
      keysExamined: Number(r.keys_examined),
      docsReturned: Number(r.docs_returned),
    }));
  }

  async queryFingerprints(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<QueryFingerprint[]> {
    const { instanceId, organizationId, from, to, limit } = params;

    const query = `
      SELECT
        fingerprint,
        any(operation)     AS operation,
        any(database)      AS database,
        any(collection)    AS collection,
        count()            AS total_count,
        avg(millis)        AS avg_millis,
        max(millis)        AS max_millis,
        sum(docs_examined) AS sum_docs_examined,
        sum(docs_returned) AS sum_docs_returned
      FROM ${this.q("db_mongodb_queries")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY fingerprint
      ORDER BY total_count DESC
      LIMIT {limit:UInt64}
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: {
        organizationId,
        instanceId,
        fromTime: from.toISOString(),
        toTime: to.toISOString(),
        limit: limit || 50,
      },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];
    return rows.map((r) => ({
      fingerprint: r.fingerprint,
      operation: r.operation,
      database: r.database,
      collection: r.collection,
      totalCount: Number(r.total_count),
      avgMillis: Number(r.avg_millis),
      maxMillis: Number(r.max_millis),
      sumDocsExamined: Number(r.sum_docs_examined),
      sumDocsReturned: Number(r.sum_docs_returned),
    }));
  }

  // ---------------------------------------------------------------------------
  // Collection and index stats (from metric rows)
  // ---------------------------------------------------------------------------

  async queryCollections(params: {
    instanceId: string;
    organizationId: string;
    database?: string;
  }): Promise<CollectionStats[]> {
    const { instanceId, organizationId, database } = params;

    const dbFilter = database ? `AND labels['database'] = {database:String}` : "";

    const query = `
      SELECT
        labels['database']   AS database,
        labels['collection'] AS collection,
        metric_name,
        metric_value
      FROM ${this.q("db_mongodb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.collection.%'
        ${dbFilter}
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY database, collection
    `;

    const qp: Record<string, unknown> = { organizationId, instanceId };
    if (database) qp.database = database;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: qp,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];

    // Group by (database, collection) -> build CollectionStats
    const map = new Map<string, Partial<CollectionStats>>();
    for (const r of rows) {
      const key = `${r.database}.${r.collection}`;
      if (!map.has(key)) {
        map.set(key, { database: r.database, collection: r.collection });
      }
      const entry = map.get(key)!;
      const col = r.metric_name.split(".").pop();
      if (col === "document_count") entry.documentCount = Number(r.metric_value);
      if (col === "data_size") entry.dataSize = Number(r.metric_value);
      if (col === "index_size") entry.indexSize = Number(r.metric_value);
      if (col === "avg_doc_size") entry.avgDocSize = Number(r.metric_value);
      if (col === "index_count") entry.indexCount = Number(r.metric_value);
    }

    return Array.from(map.values()) as CollectionStats[];
  }

  async queryIndexStats(params: {
    instanceId: string;
    organizationId: string;
    database: string;
    collection: string;
  }): Promise<IndexStats[]> {
    const { instanceId, organizationId, database, collection } = params;

    const query = `
      SELECT
        labels['index_name'] AS name,
        labels['keys']       AS keys_str,
        metric_name,
        metric_value
      FROM ${this.q("db_mongodb_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND labels['database']   = {database:String}
        AND labels['collection'] = {collection:String}
        AND metric_name     LIKE 'db.index.%'
        AND timestamp >= now64(3) - INTERVAL 10 MINUTE
      ORDER BY name
    `;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: { organizationId, instanceId, database, collection },
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as any[];

    const map = new Map<string, Partial<IndexStats>>();
    for (const r of rows) {
      if (!map.has(r.name)) {
        map.set(r.name, { name: r.name, keys: {}, size: 0, accesses: 0, hitRatio: 0 });
      }
      const entry = map.get(r.name)!;
      const col = r.metric_name.split(".").pop();
      if (col === "size") entry.size = Number(r.metric_value);
      if (col === "accesses") entry.accesses = Number(r.metric_value);
      if (col === "hit_ratio") entry.hitRatio = Number(r.metric_value);
    }

    return Array.from(map.values()) as IndexStats[];
  }
}
