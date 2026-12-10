import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { MetricDataPoint, MetricsQueryParams } from "../../../domain/repositories/IClickHouseMetricsRepository";

const ALLOWED_REPLICATION_FIELDS = new Set(["queue_size", "inserts_in_queue", "merges_in_queue", "part_mutations_in_queue", "last_queue_update", "absolute_delay", "total_replicas", "active_replicas", "database", "table", "is_leader", "is_readonly", "is_session_expired", "future_parts_count", "parts_to_check_count", "zookeeper_path", "replica_path", "columns_version", "log_max_index", "log_pointer", "last_queue_update_ms"]);
const ALLOWED_CLUSTER_FIELDS = new Set(["errors_count", "slowdowns_count", "estimated_recovery_time", "is_local"]);
const ALLOWED_DICT_FIELDS = new Set(["bytes_allocated", "query_count", "hit_rate", "found_rate", "element_count", "load_factor", "status", "loading_start_epoch_ms"]);

// Parse the metrics query interval from env into a validated integer-minute
// value to prevent raw SQL interpolation of user/operator-controlled env input.
const METRICS_INTERVAL_MINUTES = Math.min(
  Math.max(parseInt(process.env.DB_METRICS_QUERY_INTERVAL_MIN ?? "10", 10) || 10, 1),
  1440,
);
const METRICS_INTERVAL = `INTERVAL ${METRICS_INTERVAL_MINUTES} MINUTE`;
const DEFAULT_CH_PORT = parseInt(process.env.DB_CLICKHOUSE_DEFAULT_PORT ?? "9000", 10);
const DEFAULT_CH_USER = process.env.DB_CLICKHOUSE_DEFAULT_USER ?? "default";

export interface TableInfo {
  database: string;
  table: string;
  engine: string;
  totalRows: number;
  totalBytes: number;
  totalBytesUncompressed: number;
  partitionCount: number;
  partCount: number;
  compressionRatio: number;
}

export interface ReplicationInfo {
  replicaName: string;
  database: string;
  table: string;
  isLeader: boolean;
  isReadonly: boolean;
  isSessionExpired: boolean;
  futurePartsCount: number;
  partsToCheckCount: number;
  zookeeperPath: string;
  replicaPath: string;
  columnsVersion: number;
  queueSize: number;
  inserts_in_queue: number;
  merges_in_queue: number;
  logMaxIndex: number;
  logPointer: number;
  lastQueueUpdateMs: number;
  absoluteDelay: number;
  totalReplicas: number;
  activeReplicas: number;
}

export interface ClusterNodeInfo {
  clusterName: string;
  shardNum: number;
  replicaNum: number;
  hostName: string;
  hostAddress: string;
  port: number;
  isLocal: boolean;
  user: string;
  defaultDatabase: string;
  errors_count: number;
  slowdowns_count: number;
  estimated_recovery_time: number;
  shardWeight: number;
}

export interface StorageInfo {
  diskName: string;
  path: string;
  freeBytes: number;
  totalBytes: number;
  keepFreeBytes: number;
  type: string;
}

export interface DiskSpaceSummary {
  disks: StorageInfo[];
  totalBytes: number;
  freeBytes: number;
  usedBytes: number;
  usagePercent: number;
}

export interface DictionaryInfo {
  database: string;
  name: string;
  status: string;
  origin: string;
  type: string;
  key: string;
  attribute_names: string[];
  attribute_types: string[];
  bytesAllocated: number;
  queryCount: number;
  hitRate: number;
  foundRate: number;
  elementCount: number;
  loadFactor: number;
  loadingStartEpochMs: number;
  lastSuccessfulUpdateTime: string;
  lastException: string;
  lastExceptionTime: string;
}

export interface TablePartInfo {
  partition: string;
  name: string;
  rows: number;
  bytesOnDisk: number;
  compressionRatio: number;
  modificationTime: string;
  isFrozen: boolean;
  minDate: string;
  maxDate: string;
}

@Injectable()
export class ClickHouseMetricsRepository {
  private readonly logger = new Logger(ClickHouseMetricsRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async queryMetrics(params: MetricsQueryParams): Promise<MetricDataPoint[]> {
    const { instanceId, organizationId, metricNames, from, to, table } = params;

    const isRaw = table === "db_clickhouse_metrics";
    // Rollups are AggregatingMergeTree: read via -Merge accessors + GROUP BY so
    // the per-block partial aggregate states collapse to one value per bucket.
    const selectCols = isRaw
      ? `timestamp, metric_name, metric_value AS avg_value, metric_value AS min_value, metric_value AS max_value, 1 AS count`
      : `timestamp, metric_name, avgMerge(avg_value) AS avg_value, minMerge(min_value) AS min_value, maxMerge(max_value) AS max_value, countMerge(count) AS count`;
    const groupByClause = isRaw ? "" : "GROUP BY timestamp, metric_name";

    const query = `
      SELECT ${selectCols}
      FROM ${this.q(table)}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     IN {metricNames:Array(String)}
        AND timestamp       >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND timestamp       <= parseDateTime64BestEffort({toTime:String}, 3)
      ${groupByClause}
      ORDER BY metric_name, timestamp ASC
    `;

    try {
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
    } catch (error) {
      this.logger.error(`Failed to query metrics for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async insertMetrics(records: {
    timestamp: string;
    organization_id: string;
    workspace_id: string;
    instance_id: string;
    cluster_name: string;
    shard_num: number;
    replica_name: string;
    host: string;
    metric_name: string;
    metric_value: number;
    metric_type: string;
  }[]): Promise<void> {
    if (records.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.q("db_clickhouse_metrics"),
        values: records,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(`Failed to insert DB ClickHouse metrics: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryTables(params: {
    instanceId: string;
    organizationId: string;
    database?: string;
  }): Promise<TableInfo[]> {
    const { instanceId, organizationId, database } = params;

    const dbFilter = database ? `AND splitByChar('.', metric_name)[2] = {database:String}` : "";

    const query = `
      SELECT
        splitByChar('.', metric_name)[2]  AS database,
        splitByChar('.', metric_name)[3]  AS table,
        groupArray((metric_name, metric_value)) AS kv
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.table.%'
        ${dbFilter}
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      GROUP BY database, table
      ORDER BY database, table
    `;

    const qp: Record<string, unknown> = { organizationId, instanceId };
    if (database) qp.database = database;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: qp,
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        database: string;
        table: string;
        kv: Array<[string, number]>;
      }>;

      return rows.map((r) => {
        const vals = Object.fromEntries(r.kv);
        const total = Number(vals["db.table.total_bytes"] ?? 0);
        const uncompressed = Number(vals["db.table.total_bytes_uncompressed"] ?? 0);
        return {
          database: r.database,
          table: r.table,
          engine: "",
          totalRows: Number(vals["db.table.total_rows"] ?? 0),
          totalBytes: total,
          totalBytesUncompressed: uncompressed,
          partitionCount: 0,
          partCount: Number(vals["db.table.part_count"] ?? 0),
          compressionRatio: uncompressed > 0 ? total / uncompressed : 1,
        };
      });
    } catch (error) {
      this.logger.error(`Failed to query tables for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryReplication(params: {
    instanceId: string;
    organizationId: string;
  }): Promise<ReplicationInfo[]> {
    const { instanceId, organizationId } = params;

    const query = `
      SELECT metric_name, metric_value, replica_name, host
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.replication.%'
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      ORDER BY timestamp DESC
      LIMIT 1000
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { organizationId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        metric_value: number;
        replica_name: string;
        host: string;
      }>;

      const map = new Map<string, Partial<ReplicationInfo>>();
      for (const r of rows) {
        const key = r.replica_name || r.host;
        if (!map.has(key)) map.set(key, {
          replicaName: key,
          database: "",
          table: "",
          isLeader: false,
          isReadonly: false,
          isSessionExpired: false,
          futurePartsCount: 0,
          partsToCheckCount: 0,
          zookeeperPath: "",
          replicaPath: "",
          columnsVersion: 0,
          queueSize: 0,
          inserts_in_queue: 0,
          merges_in_queue: 0,
          logMaxIndex: 0,
          logPointer: 0,
          lastQueueUpdateMs: 0,
          absoluteDelay: 0,
          totalReplicas: 0,
          activeReplicas: 0,
        });
        const entry = map.get(key)!;
        const shortName = r.metric_name.split(".").pop() ?? r.metric_name;
        if (ALLOWED_REPLICATION_FIELDS.has(shortName)) {
          (entry as Record<string, unknown>)[shortName] = r.metric_value;
        }
      }

      return Array.from(map.values()) as ReplicationInfo[];
    } catch (error) {
      this.logger.error(`Failed to query replication for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryCluster(params: {
    instanceId: string;
    organizationId: string;
  }): Promise<ClusterNodeInfo[]> {
    const { instanceId, organizationId } = params;

    const query = `
      SELECT metric_name, metric_value, cluster_name, shard_num, replica_name, host
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.cluster.%'
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      ORDER BY cluster_name, shard_num, replica_name
      LIMIT 500
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { organizationId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        metric_value: number;
        cluster_name: string;
        shard_num: number;
        replica_name: string;
        host: string;
      }>;

      const map = new Map<string, Partial<ClusterNodeInfo>>();
      for (const r of rows) {
        const key = `${r.cluster_name}.${r.shard_num}.${r.replica_name}`;
        if (!map.has(key)) {
          map.set(key, {
            clusterName: r.cluster_name,
            shardNum: r.shard_num,
            replicaNum: 0,
            hostName: r.host,
            hostAddress: r.host,
            port: DEFAULT_CH_PORT,
            isLocal: false,
            user: DEFAULT_CH_USER,
            defaultDatabase: "",
            errors_count: 0,
            slowdowns_count: 0,
            estimated_recovery_time: 0,
            shardWeight: 1,
          });
        }
        const entry = map.get(key)!;
        const shortName = r.metric_name.split(".").pop() ?? r.metric_name;
        if (ALLOWED_CLUSTER_FIELDS.has(shortName)) {
          (entry as Record<string, unknown>)[shortName] = r.metric_value;
        }
      }

      return Array.from(map.values()) as ClusterNodeInfo[];
    } catch (error) {
      this.logger.error(`Failed to query cluster for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryStorage(params: {
    instanceId: string;
    organizationId: string;
  }): Promise<DiskSpaceSummary> {
    const { instanceId, organizationId } = params;

    const query = `
      SELECT metric_name, metric_value, host
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.disk.%'
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      ORDER BY metric_name
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { organizationId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        metric_value: number;
        host: string;
      }>;

      const ALLOWED_DISK_FIELDS = new Set(["free_bytes", "total_bytes", "keep_free_bytes"]);
      const diskMap = new Map<string, Partial<StorageInfo>>();
      for (const r of rows) {
        const parts = r.metric_name.split(".");
        const diskName = parts[2] ?? "default";
        if (!diskMap.has(diskName)) {
          diskMap.set(diskName, { diskName, path: "/", freeBytes: 0, totalBytes: 0, keepFreeBytes: 0, type: "local" });
        }
        const entry = diskMap.get(diskName)!;
        const col = parts.slice(3).join("_");
        if (ALLOWED_DISK_FIELDS.has(col)) {
          if (col === "free_bytes") entry.freeBytes = r.metric_value;
          if (col === "total_bytes") entry.totalBytes = r.metric_value;
          if (col === "keep_free_bytes") entry.keepFreeBytes = r.metric_value;
        }
      }

      const disks = Array.from(diskMap.values()) as StorageInfo[];
      const totalBytes = disks.reduce((s, d) => s + (d.totalBytes ?? 0), 0);
      const freeBytes = disks.reduce((s, d) => s + (d.freeBytes ?? 0), 0);
      const usedBytes = totalBytes - freeBytes;

      return {
        disks,
        totalBytes,
        freeBytes,
        usedBytes,
        usagePercent: totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0,
      };
    } catch (error) {
      this.logger.error(`Failed to query storage for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryDictionaries(params: {
    instanceId: string;
    organizationId: string;
  }): Promise<DictionaryInfo[]> {
    const { instanceId, organizationId } = params;

    const query = `
      SELECT metric_name, metric_value, host
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE 'db.dictionary.%'
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      ORDER BY metric_name
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: { organizationId, instanceId },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        metric_value: number;
        host: string;
      }>;

      const dictMap = new Map<string, Partial<DictionaryInfo>>();
      for (const r of rows) {
        const parts = r.metric_name.split(".");
        const db = parts[2] ?? "";
        const name = parts[3] ?? "";
        const key = `${db}.${name}`;
        if (!dictMap.has(key)) {
          dictMap.set(key, {
            database: db,
            name,
            status: "loaded",
            origin: "",
            type: "",
            key: "",
            attribute_names: [],
            attribute_types: [],
            bytesAllocated: 0,
            queryCount: 0,
            hitRate: 0,
            foundRate: 0,
            elementCount: 0,
            loadFactor: 0,
            loadingStartEpochMs: 0,
            lastSuccessfulUpdateTime: "",
            lastException: "",
            lastExceptionTime: "",
          });
        }
        const entry = dictMap.get(key)!;
        const col = parts.slice(4).join("_");
        if (ALLOWED_DICT_FIELDS.has(col)) {
          (entry as Record<string, unknown>)[col] = r.metric_value;
        }
      }

      return Array.from(dictMap.values()) as DictionaryInfo[];
    } catch (error) {
      this.logger.error(`Failed to query dictionaries for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }

  async queryTableParts(params: {
    instanceId: string;
    organizationId: string;
    database: string;
    table: string;
  }): Promise<TablePartInfo[]> {
    const { instanceId, organizationId, database, table } = params;

    const query = `
      SELECT metric_name, metric_value
      FROM ${this.q("db_clickhouse_metrics")}
      WHERE organization_id = {organizationId:String}
        AND instance_id     = {instanceId:String}
        AND metric_name     LIKE {metricPrefix:String}
        AND timestamp >= now64(3) - ${METRICS_INTERVAL}
      ORDER BY metric_name
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query,
        query_params: {
          organizationId,
          instanceId,
          metricPrefix: `db.part.${database}.${table}%`,
        },
        format: "JSONEachRow",
      });

      const rows = (await result.json()) as Array<{
        metric_name: string;
        metric_value: number;
      }>;

      const ALLOWED_PART_FIELDS = new Set(["rows", "bytes_on_disk", "compression_ratio", "modification_time", "is_frozen", "min_date", "max_date"]);
      const partMap = new Map<string, Partial<TablePartInfo>>();
      for (const r of rows) {
        const parts = r.metric_name.split(".");
        if (parts.length < 7) continue;
        const partition = parts[4] ?? "";
        const partName = parts[5] ?? "";
        const key = `${partition}/${partName}`;
        if (!partMap.has(key)) {
          partMap.set(key, {
            partition,
            name: partName,
            rows: 0,
            bytesOnDisk: 0,
            compressionRatio: 1,
            modificationTime: "",
            isFrozen: false,
            minDate: "",
            maxDate: "",
          });
        }
        const entry = partMap.get(key)!;
        const field = parts.slice(6).join("_");
        if (!ALLOWED_PART_FIELDS.has(field)) continue;
        if (field === "rows") entry.rows = r.metric_value;
        if (field === "bytes_on_disk") entry.bytesOnDisk = r.metric_value;
        if (field === "compression_ratio") entry.compressionRatio = r.metric_value;
        if (field === "modification_time") entry.modificationTime = String(r.metric_value);
        if (field === "is_frozen") entry.isFrozen = r.metric_value > 0;
        if (field === "min_date") entry.minDate = String(r.metric_value);
        if (field === "max_date") entry.maxDate = String(r.metric_value);
      }

      return Array.from(partMap.values()) as TablePartInfo[];
    } catch (error) {
      this.logger.error(`Failed to query table parts for instance ${instanceId}: ${error.message}`, error.stack);
      throw error;
    }
  }
}
