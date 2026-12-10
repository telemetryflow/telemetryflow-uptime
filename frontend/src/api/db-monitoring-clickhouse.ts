import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  ClickHouseInstance,
  ClickHouseInstanceListResult,
  ClickHouseInstanceQueryParams,
  TimeSeriesResponse,
  QueryFingerprintResponse,
  FingerprintDetail,
  TableHealthResponse,
  ReplicationStatusResponse,
  ClusterTopologyResponse,
  StorageResponse,
  DictionaryResponse,
  MetricsQueryParams,
  QueriesQueryParams,
} from "@/types/db-monitoring-clickhouse";

const BASE = "/db-monitoring/clickhouse";

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);

const mockInstances: ClickHouseInstance[] = [
  {
    id: "ch-inst-001",
    name: "clickhouse-analytics-prod",
    host: "clickhouse-prod.internal",
    httpPort: 8123,
    nativePort: 9000,
    clusterName: "production",
    version: "24.3.1",
    status: "healthy",
    lastSeenAt: now.toISOString(),
    organizationId: "org-001",
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: now.toISOString(),
  },
  {
    id: "ch-inst-002",
    name: "clickhouse-analytics-replica",
    host: "clickhouse-replica.internal",
    httpPort: 8123,
    nativePort: 9000,
    clusterName: "production",
    version: "24.3.1",
    status: "healthy",
    lastSeenAt: now.toISOString(),
    organizationId: "org-001",
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: now.toISOString(),
  },
  {
    id: "ch-inst-003",
    name: "clickhouse-staging",
    host: "clickhouse-staging.internal",
    httpPort: 8123,
    nativePort: 9000,
    clusterName: "staging",
    version: "24.2.1",
    status: "degraded",
    lastSeenAt: new Date(now.getTime() - 300_000).toISOString(),
    organizationId: "org-001",
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: now.toISOString(),
  },
];

const mockMetricsResponse: TimeSeriesResponse = {
  instance_id: "ch-inst-001",
  from: hourAgo.toISOString(),
  to: now.toISOString(),
  step: "1m",
  series: [
    {
      metric_name: "db.clickhouse.system.Query",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: Math.floor(Math.random() * 20) + 5,
        min: 2,
        max: 30,
      })),
    },
    {
      metric_name: "db.clickhouse.system.MemoryTracking",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: 4_000_000_000 + Math.random() * 1_000_000_000,
        min: 3_800_000_000,
        max: 5_200_000_000,
      })),
    },
  ],
};

const DB_CLICKHOUSE_ENDPOINTS = {
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  metrics: (id: string) => `${BASE}/instances/${id}/metrics`,
  queries: (id: string) => `${BASE}/instances/${id}/queries`,
  queryFingerprint: (id: string, fp: string) =>
    `${BASE}/instances/${id}/queries/${encodeURIComponent(fp)}`,
  tables: (id: string) => `${BASE}/instances/${id}/tables`,
  tableParts: (id: string, db: string, table: string) =>
    `${BASE}/instances/${id}/tables/${db}/${table}/parts`,
  replication: (id: string) => `${BASE}/instances/${id}/replication`,
  cluster: (id: string) => `${BASE}/instances/${id}/cluster`,
  storage: (id: string) => `${BASE}/instances/${id}/storage`,
  dictionaries: (id: string) => `${BASE}/instances/${id}/dictionaries`,
};

export const dbMonitoringClickhouseApi = {
  getInstances: async (
    params?: ClickHouseInstanceQueryParams,
  ): Promise<ClickHouseInstanceListResult> => {
    if (config.useMock) {
      return {
        instances: mockInstances,
        total: mockInstances.length,
        page: 1,
        limit: 20,
        totalPages: 1,
      };
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.instances, {
      params,
    });
    const payload = res.data;
    if (payload.data && !payload.instances) {
      payload.instances = payload.data;
    }
    return payload;
  },

  getInstanceById: async (id: string): Promise<ClickHouseInstance> => {
    if (config.useMock) {
      return mockInstances.find((i) => i.id === id) ?? mockInstances[0];
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.instance(id));
    return res;
  },

  createInstance: async (payload: {
    name: string;
    host: string;
    httpPort?: number;
    nativePort?: number;
    clusterName?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ id: string }> => {
    if (config.useMock) return { id: "ch-new-" + Date.now() };
    const res = await iamClient.post<any>(
      DB_CLICKHOUSE_ENDPOINTS.instances,
      payload,
    );
    return res;
  },

  updateInstance: async (
    id: string,
    payload: Partial<{
      name: string;
      host: string;
      httpPort: number;
      nativePort: number;
      clusterName: string;
      metadata: Record<string, unknown>;
    }>,
  ): Promise<{ id: string }> => {
    if (config.useMock) return { id };
    const res = await iamClient.put<any>(
      DB_CLICKHOUSE_ENDPOINTS.instance(id),
      payload,
    );
    return res;
  },

  deleteInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_CLICKHOUSE_ENDPOINTS.instance(id));
  },

  getMetrics: async (
    id: string,
    params?: MetricsQueryParams,
  ): Promise<TimeSeriesResponse> => {
    if (config.useMock) return { ...mockMetricsResponse, instance_id: id };
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.metrics(id), {
      params,
    });
    return res;
  },

  getQueries: async (
    id: string,
    params?: QueriesQueryParams,
  ): Promise<QueryFingerprintResponse> => {
    if (config.useMock) {
      return {
        data: [
          {
            query_fingerprint: "SELECT * FROM events WHERE user_id = ?",
            query_kind: "Select",
            total_count: 15234,
            error_count: 3,
            avg_duration_ms: 12.5,
            p50_duration_ms: 8.1,
            p95_duration_ms: 45.3,
            p99_duration_ms: 120.7,
            max_duration_ms: 3500,
            total_read_rows: 45_000_000,
            total_read_bytes: 2_800_000_000,
            total_memory_usage: 150_000_000,
            sample_query: "SELECT * FROM events WHERE user_id = 12345",
          },
          {
            query_fingerprint: "INSERT INTO events VALUES ?",
            query_kind: "Insert",
            total_count: 8900,
            error_count: 0,
            avg_duration_ms: 3.2,
            p50_duration_ms: 2.1,
            p95_duration_ms: 8.9,
            p99_duration_ms: 15.3,
            max_duration_ms: 450,
            total_read_rows: 0,
            total_read_bytes: 0,
            total_memory_usage: 80_000_000,
            sample_query: "INSERT INTO events VALUES (1,2,3)",
          },
        ],
        total: 2,
        page: 1,
        limit: 50,
      };
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.queries(id), {
      params,
    });
    return res;
  },

  getQueryFingerprint: async (
    id: string,
    fingerprint: string,
    params?: { from?: string; to?: string; limit?: number },
  ): Promise<FingerprintDetail> => {
    if (config.useMock) {
      return {
        fingerprint,
        sample_queries: [
          {
            query_id: "q-001",
            query: "SELECT * FROM events WHERE user_id = 12345",
            event_time: now.toISOString(),
            duration_ms: 12.5,
            read_rows: 1500,
            memory_usage: 50000,
          },
        ],
        stats: {
          query_fingerprint: fingerprint,
          query_kind: "Select",
          total_count: 15234,
          error_count: 3,
          avg_duration_ms: 12.5,
          p50_duration_ms: 8.1,
          p95_duration_ms: 45.3,
          p99_duration_ms: 120.7,
          max_duration_ms: 3500,
          total_read_rows: 45_000_000,
          total_read_bytes: 2_800_000_000,
          total_memory_usage: 150_000_000,
          sample_query: "SELECT * FROM events WHERE user_id = 12345",
        },
      };
    }
    const res = await iamClient.get<any>(
      DB_CLICKHOUSE_ENDPOINTS.queryFingerprint(id, fingerprint),
      { params },
    );
    return res;
  },

  getTables: async (
    id: string,
    params?: { database?: string },
  ): Promise<TableHealthResponse> => {
    if (config.useMock) {
      return {
        tables: [
          {
            database: "analytics",
            table: "events",
            engine: "MergeTree",
            active_parts_count: 24,
            total_rows: 1_500_000_000,
            compressed_bytes: 45_000_000_000,
            uncompressed_bytes: 180_000_000_000,
            compression_ratio: 4.0,
            partition_count: 30,
            active_merges: 2,
            pending_mutations: 0,
            health: "healthy",
          },
          {
            database: "analytics",
            table: "sessions",
            engine: "MergeTree",
            active_parts_count: 350,
            total_rows: 500_000_000,
            compressed_bytes: 12_000_000_000,
            uncompressed_bytes: 36_000_000_000,
            compression_ratio: 3.0,
            partition_count: 30,
            active_merges: 5,
            pending_mutations: 2,
            health: "critical",
          },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.tables(id), {
      params,
    });
    return res;
  },

  getTableParts: async (
    id: string,
    db: string,
    table: string,
  ): Promise<TableHealthResponse> => {
    if (config.useMock)
      return await dbMonitoringClickhouseApi.getTables(id, { database: db });
    const res = await iamClient.get<any>(
      DB_CLICKHOUSE_ENDPOINTS.tableParts(id, db, table),
    );
    return res;
  },

  getReplication: async (id: string): Promise<ReplicationStatusResponse> => {
    if (config.useMock) {
      return {
        replicas: [
          {
            database: "analytics",
            table: "events",
            replica_name: "replica1",
            is_leader: true,
            is_readonly: false,
            is_session_expired: false,
            absolute_delay: 0,
            queue_size: 3,
            inserts_in_queue: 1,
            merges_in_queue: 2,
            future_parts: 5,
            parts_to_check: 0,
            total_replicas: 2,
            active_replicas: 2,
            health: "healthy",
          },
          {
            database: "analytics",
            table: "events",
            replica_name: "replica2",
            is_leader: false,
            is_readonly: false,
            is_session_expired: false,
            absolute_delay: 12,
            queue_size: 5,
            inserts_in_queue: 2,
            merges_in_queue: 3,
            future_parts: 8,
            parts_to_check: 1,
            total_replicas: 2,
            active_replicas: 2,
            health: "healthy",
          },
        ],
      };
    }
    const res = await iamClient.get<any>(
      DB_CLICKHOUSE_ENDPOINTS.replication(id),
    );
    return res;
  },

  getCluster: async (id: string): Promise<ClusterTopologyResponse> => {
    if (config.useMock) {
      return {
        cluster_name: "production",
        shards: [
          {
            shard_num: 1,
            shard_weight: 1,
            replicas: [
              {
                replica_num: 1,
                host_name: "ch-node1",
                host_address: "10.0.0.1",
                port: 9000,
                is_local: false,
                errors_count: 0,
                slowdowns_count: 0,
                estimated_recovery_time: 0,
              },
              {
                replica_num: 2,
                host_name: "ch-node2",
                host_address: "10.0.0.2",
                port: 9000,
                is_local: false,
                errors_count: 0,
                slowdowns_count: 0,
                estimated_recovery_time: 0,
              },
            ],
          },
          {
            shard_num: 2,
            shard_weight: 1,
            replicas: [
              {
                replica_num: 1,
                host_name: "ch-node3",
                host_address: "10.0.0.3",
                port: 9000,
                is_local: false,
                errors_count: 2,
                slowdowns_count: 0,
                estimated_recovery_time: 0,
              },
            ],
          },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.cluster(id));
    return res;
  },

  getStorage: async (id: string): Promise<StorageResponse> => {
    if (config.useMock) {
      return {
        disks: [
          {
            name: "default",
            path: "/var/lib/clickhouse",
            free_space: 200_000_000_000,
            total_space: 500_000_000_000,
            unreserved_space: 180_000_000_000,
            keep_free_space: 0,
            type: "local",
            used_percent: 60,
          },
        ],
        policies: [
          {
            policy_name: "default",
            volumes: [
              {
                volume_name: "main",
                volume_priority: 1,
                disks: ["default"],
                max_data_part_size: 0,
                move_factor: 0.1,
              },
            ],
          },
        ],
        table_compression: [
          {
            database: "analytics",
            table: "events",
            compressed_bytes: 45_000_000_000,
            uncompressed_bytes: 180_000_000_000,
            compression_ratio: 4.0,
            marks_bytes: 1_200_000_000,
          },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_CLICKHOUSE_ENDPOINTS.storage(id));
    return res;
  },

  getDictionaries: async (id: string): Promise<DictionaryResponse> => {
    if (config.useMock) {
      return {
        dictionaries: [
          {
            database: "analytics",
            name: "user_dict",
            status: "LOADED",
            origin: "ClickHouse",
            type: "Hashed",
            element_count: 150000,
            bytes_allocated: 25_000_000,
            load_factor: 0.72,
            loading_duration: 0.5,
            last_successful_update_time: now.toISOString(),
            last_exception: "",
          },
        ],
      };
    }
    const res = await iamClient.get<any>(
      DB_CLICKHOUSE_ENDPOINTS.dictionaries(id),
    );
    return res;
  },
};

export { DB_CLICKHOUSE_ENDPOINTS };
