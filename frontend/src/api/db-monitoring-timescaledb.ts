import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  TimescaledbInstance,
  TimescaledbInstanceListResult,
  TimescaledbOverviewStats,
  TimeSeriesResponse,
  HypertableListResponse,
  ChunkListResponse,
  ContinuousAggregateListResponse,
  CompressionStatsResponse,
  RetentionPolicyListResponse,
  JobListResponse,
  JobHistoryResponse,
  DataNodeListResponse,
  MetricsQueryParams,
} from "@/types/db-monitoring-timescaledb";

const BASE = "/db-monitoring/timescaledb";

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);

// ─── Mock Data ────────────────────────────────────────────────────────────────

const mockInstances: TimescaledbInstance[] = [
  {
    id: "tsdb-001",
    name: "timescaledb-analytics-prod",
    host: "tsdb-prod.internal",
    port: 5432,
    databaseName: "analytics",
    pgVersion: "16.2",
    tsdbVersion: "2.14.2",
    status: "healthy",
    isDistributed: false,
    lastSeenAt: now.toISOString(),
    tags: { env: "production", team: "data-platform" },
    organizationId: "a0000000-0000-0000-0000-000000000001",
    workspaceId: null,
    tenantId: null,
    createdAt: "2024-01-01T00:00:00Z",
    updatedAt: now.toISOString(),
    deletedAt: null,
  },
  {
    id: "tsdb-002",
    name: "timescaledb-iot-hub",
    host: "tsdb-iot.internal",
    port: 5432,
    databaseName: "iot_metrics",
    pgVersion: "16.1",
    tsdbVersion: "2.14.2",
    status: "healthy",
    isDistributed: true,
    lastSeenAt: now.toISOString(),
    tags: { env: "production", team: "iot" },
    organizationId: "a0000000-0000-0000-0000-000000000001",
    workspaceId: null,
    tenantId: null,
    createdAt: "2024-03-15T00:00:00Z",
    updatedAt: now.toISOString(),
    deletedAt: null,
  },
];

const mockOverviewStats: TimescaledbOverviewStats = {
  totalInstances: 2,
  healthyInstances: 2,
  warningInstances: 0,
  criticalInstances: 0,
  offlineInstances: 0,
};

const mockMetricsResponse: TimeSeriesResponse = {
  instance_id: "tsdb-001",
  from: hourAgo.toISOString(),
  to: now.toISOString(),
  step: "60s",
  series: [
    {
      metric_name: "db.timescaledb.connections.active",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: Math.floor(Math.random() * 30) + 10,
        min: 5,
        max: 45,
      })),
    },
    {
      metric_name: "db.timescaledb.hypertable.total_size_bytes",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: 45_000_000_000 + Math.random() * 2_000_000_000,
        min: 44_000_000_000,
        max: 47_000_000_000,
      })),
    },
  ],
};

const DB_TIMESCALEDB_ENDPOINTS = {
  health: `${BASE}/health`,
  overview: `${BASE}/overview`,
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  metrics: (id: string) => `${BASE}/instances/${id}/metrics`,
  hypertables: (id: string) => `${BASE}/instances/${id}/hypertables`,
  chunks: (id: string) => `${BASE}/instances/${id}/chunks`,
  caggs: (id: string) => `${BASE}/instances/${id}/caggs`,
  compression: (id: string) => `${BASE}/instances/${id}/compression`,
  retention: (id: string) => `${BASE}/instances/${id}/retention`,
  jobs: (id: string) => `${BASE}/instances/${id}/jobs`,
  jobHistory: (id: string) => `${BASE}/instances/${id}/jobs/history`,
  dataNodes: (id: string) => `${BASE}/instances/${id}/data-nodes`,
};

export const dbMonitoringTimescaledbApi = {
  // ── Overview ────────────────────────────────────────────────────────────

  getOverviewStats: async (): Promise<TimescaledbOverviewStats> => {
    if (config.useMock) return mockOverviewStats;
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.overview);
    return res;
  },

  // ── Instance CRUD ───────────────────────────────────────────────────────

  listInstances: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
  }): Promise<TimescaledbInstanceListResult> => {
    if (config.useMock) {
      return {
        instances: mockInstances,
        total: mockInstances.length,
        page: 1,
        limit: 20,
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.instances, { params });
    return res;
  },

  getInstance: async (id: string): Promise<TimescaledbInstance> => {
    if (config.useMock) return mockInstances.find((i) => i.id === id) ?? mockInstances[0];
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.instance(id));
    return res;
  },

  createInstance: async (payload: {
    name: string;
    host: string;
    port?: number;
    databaseName: string;
    pgVersion?: string;
    tsdbVersion?: string;
    isDistributed?: boolean;
    tags?: Record<string, string>;
  }): Promise<{ id: string }> => {
    if (config.useMock) return { id: "tsdb-new-" + Date.now() };
    const res = await iamClient.post<any>(DB_TIMESCALEDB_ENDPOINTS.instances, payload);
    return res;
  },

  updateInstance: async (
    id: string,
    payload: Partial<{
      name: string;
      host: string;
      port: number;
      databaseName: string;
      pgVersion: string;
      tsdbVersion: string;
      isDistributed: boolean;
      tags: Record<string, string>;
    }>,
  ): Promise<{ id: string }> => {
    if (config.useMock) return { id };
    const res = await iamClient.put<any>(DB_TIMESCALEDB_ENDPOINTS.instance(id), payload);
    return res;
  },

  deleteInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_TIMESCALEDB_ENDPOINTS.instance(id));
  },

  // ── Metrics ─────────────────────────────────────────────────────────────

  getMetrics: async (
    id: string,
    params?: MetricsQueryParams,
  ): Promise<TimeSeriesResponse> => {
    if (config.useMock) return { ...mockMetricsResponse, instance_id: id };
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.metrics(id), { params });
    return res;
  },

  // ── Hypertables ─────────────────────────────────────────────────────────

  getHypertables: async (id: string): Promise<HypertableListResponse> => {
    if (config.useMock) {
      return {
        hypertables: [
          { hypertableSchema: "public", hypertableName: "events", numChunks: 720, uncompressedChunkCount: 12, compressedChunkCount: 708, totalSizeBytes: 45000000000, uncompressedTotalBytes: 180000000000, compressedTotalBytes: 45000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "1 day" },
          { hypertableSchema: "public", hypertableName: "metrics", numChunks: 4320, uncompressedChunkCount: 48, compressedChunkCount: 4272, totalSizeBytes: 120000000000, uncompressedTotalBytes: 480000000000, compressedTotalBytes: 120000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "6 hours" },
          { hypertableSchema: "public", hypertableName: "logs", numChunks: 1440, uncompressedChunkCount: 24, compressedChunkCount: 1416, totalSizeBytes: 90000000000, uncompressedTotalBytes: 360000000000, compressedTotalBytes: 90000000000, compressionRatio: 4.0, isCompressionEnabled: true, chunkInterval: "1 day" },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.hypertables(id));
    return res;
  },

  // ── Chunks ──────────────────────────────────────────────────────────────

  getChunks: async (id: string, hypertable?: string): Promise<ChunkListResponse> => {
    if (config.useMock) return { chunks: [] };
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.chunks(id), {
      params: hypertable ? { hypertable } : undefined,
    });
    return res;
  },

  // ── Continuous Aggregates ───────────────────────────────────────────────

  getContinuousAggregates: async (id: string): Promise<ContinuousAggregateListResponse> => {
    if (config.useMock) {
      return {
        continuousAggregates: [
          { caggSchema: "public", caggName: "events_1h", materialized: true, lastRefresh: now.toISOString() },
          { caggSchema: "public", caggName: "metrics_5m", materialized: true, lastRefresh: now.toISOString() },
          { caggSchema: "public", caggName: "events_daily", materialized: true, lastRefresh: now.toISOString() },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.caggs(id));
    return res;
  },

  // ── Compression ─────────────────────────────────────────────────────────

  getCompressionStats: async (id: string): Promise<CompressionStatsResponse> => {
    if (config.useMock) {
      return {
        compressionStats: [
          { metricName: "db.timescaledb.compression.total_compressed_bytes", metricValue: 255000000000 },
          { metricName: "db.timescaledb.compression.total_uncompressed_bytes", metricValue: 1020000000000 },
          { metricName: "db.timescaledb.compression.ratio", metricValue: 4.0 },
          { metricName: "db.timescaledb.compression.uncompressed_chunks", metricValue: 84 },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.compression(id));
    return res;
  },

  // ── Retention ───────────────────────────────────────────────────────────

  getRetentionPolicies: async (id: string): Promise<RetentionPolicyListResponse> => {
    if (config.useMock) {
      return {
        retentionPolicies: [
          { metricName: "db.timescaledb.retention.events.days", metricValue: 90 },
          { metricName: "db.timescaledb.retention.metrics.days", metricValue: 30 },
          { metricName: "db.timescaledb.retention.logs.days", metricValue: 14 },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.retention(id));
    return res;
  },

  // ── Jobs ────────────────────────────────────────────────────────────────

  getJobs: async (id: string): Promise<JobListResponse> => {
    if (config.useMock) {
      return {
        jobs: [
          { applicationName: "compression_policy", lastRunStatus: "successful", scheduleInterval: "1 day", totalRuns: 30, totalFailures: 0 },
          { applicationName: "retention_policy", lastRunStatus: "successful", scheduleInterval: "1 day", totalRuns: 30, totalFailures: 1 },
          { applicationName: "continuous_aggregate_refresh", lastRunStatus: "successful", scheduleInterval: "1 hour", totalRuns: 720, totalFailures: 2 },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.jobs(id));
    return res;
  },

  getJobHistory: async (id: string, jobName?: string, limit?: number): Promise<JobHistoryResponse> => {
    if (config.useMock) return { history: [] };
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.jobHistory(id), {
      params: { job_name: jobName, limit },
    });
    return res;
  },

  // ── Data Nodes ──────────────────────────────────────────────────────────

  getDataNodes: async (id: string): Promise<DataNodeListResponse> => {
    if (config.useMock) {
      return {
        dataNodes: [
          { nodeName: "data_node_1", host: "tsdb-dn1.internal", availableBytes: 500000000000 },
          { nodeName: "data_node_2", host: "tsdb-dn2.internal", availableBytes: 480000000000 },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_TIMESCALEDB_ENDPOINTS.dataNodes(id));
    return res;
  },
};

export { DB_TIMESCALEDB_ENDPOINTS };
