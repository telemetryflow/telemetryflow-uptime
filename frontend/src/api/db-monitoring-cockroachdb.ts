import config from '@/config';
import { iamClient } from './iam';
import type {
  CockroachdbInstance,
  CockroachdbOverviewStats,
  CockroachdbInstanceListResult,
  CockroachdbMetricSeries,
  CockroachdbQueryFingerprint,
  CockroachdbContentionEvent,
  CockroachdbRangeHeatmap,
} from '@/types/db-monitoring-cockroachdb';

export const DB_COCKROACHDB_ENDPOINTS = {
  HEALTH: '/db-monitoring/cockroachdb/health',
  LIST_INSTANCES: '/db-monitoring/cockroachdb/instances',
  GET_INSTANCE: (id: string) => `/db-monitoring/cockroachdb/instances/${id}`,
  CREATE_INSTANCE: '/db-monitoring/cockroachdb/instances',
  UPDATE_INSTANCE: (id: string) => `/db-monitoring/cockroachdb/instances/${id}`,
  DELETE_INSTANCE: (id: string) => `/db-monitoring/cockroachdb/instances/${id}`,
  GET_OVERVIEW_STATS: '/db-monitoring/cockroachdb/overview',
  GET_METRICS: (id: string) => `/db-monitoring/cockroachdb/instances/${id}/metrics`,
  GET_QUERIES: (id: string) => `/db-monitoring/cockroachdb/instances/${id}/queries`,
  GET_QUERY_FINGERPRINT: (id: string, fp: string) => `/db-monitoring/cockroachdb/instances/${id}/queries/${encodeURIComponent(fp)}`,
  GET_CONTENTION: (id: string) => `/db-monitoring/cockroachdb/instances/${id}/contention`,
  GET_RANGE_HEATMAP: (id: string) => `/db-monitoring/cockroachdb/instances/${id}/ranges/heatmap`,
};

// Mock data
const mockInstances: CockroachdbInstance[] = [
  {
    id: 'mock-crdb-001',
    name: 'CockroachDB Production Cluster',
    host: 'cockroachdb-prod.internal',
    sqlPort: 26257,
    adminPort: 8080,
    clusterId: 'crdb-prod-01',
    description: 'Production CockroachDB cluster (3 nodes)',
    version: '24.1.1',
    status: 'healthy',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    nodes: {
      n1: { id: 'n1', address: '10.0.1.1:26257', locality: 'region=us-east,zone=us-east-1a', isLive: true, ranges: 420, leases: 210 },
      n2: { id: 'n2', address: '10.0.1.2:26257', locality: 'region=us-east,zone=us-east-1b', isLive: true, ranges: 410, leases: 200 },
      n3: { id: 'n3', address: '10.0.1.3:26257', locality: 'region=us-east,zone=us-east-1c', isLive: true, ranges: 410, leases: 190 },
    },
    metadata: { totalRanges: 1240, totalReplicas: 3720, totalNodes: 3, liveNodes: 3 },
    lastSeenAt: new Date().toISOString(),
    createdAt: '2026-01-15T08:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'mock-crdb-002',
    name: 'CockroachDB Staging Cluster',
    host: 'cockroachdb-staging.internal',
    sqlPort: 26257,
    adminPort: 8080,
    clusterId: 'crdb-staging-01',
    description: 'Staging CockroachDB cluster',
    version: '24.1.0',
    status: 'degraded',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    nodes: {
      n1: { id: 'n1', address: '10.0.2.1:26257', locality: 'region=us-east,zone=us-east-1a', isLive: true, ranges: 180, leases: 90 },
      n2: { id: 'n2', address: '10.0.2.2:26257', locality: 'region=us-east,zone=us-east-1b', isLive: false, ranges: 0, leases: 0 },
      n3: { id: 'n3', address: '10.0.2.3:26257', locality: 'region=us-east,zone=us-east-1c', isLive: true, ranges: 180, leases: 90 },
    },
    metadata: { totalRanges: 360, totalReplicas: 720, totalNodes: 3, liveNodes: 2 },
    lastSeenAt: new Date(Date.now() - 300000).toISOString(),
    createdAt: '2026-02-01T10:00:00.000Z',
    updatedAt: new Date(Date.now() - 300000).toISOString(),
  },
];

const mockOverviewStats: CockroachdbOverviewStats = {
  totalInstances: 2,
  healthyInstances: 1,
  warningInstances: 1,
  criticalInstances: 0,
};

function generateMockMetrics(): CockroachdbMetricSeries[] {
  const now = Date.now();
  const metricNames = [
    'crdb.sql.query_count', 'crdb.sql_txn_commit_count', 'crdb.sql_conns',
    'crdb.capacity', 'crdb.capacity_available', 'crdb.ranges',
    'crdb.ranges_underreplicated', 'crdb.liveness.livenodes',
  ];
  return metricNames.map((name) => ({
    metricName: name,
    labels: {},
    points: Array.from({ length: 60 }, (_, i) => ({
      timestamp: new Date(now - (59 - i) * 60000).toISOString(),
      value: Math.random() * 1000 + 100,
    })),
  }));
}

const mockQueries: CockroachdbQueryFingerprint[] = [
  {
    fingerprintId: 'fp-001', queryFingerprint: 'SELECT * FROM users WHERE id = $1',
    appName: 'api-service', executionCount: 15420, rowsReadAvg: 1.2,
    rowsWrittenAvg: 0, latencyMeanMs: 2.3, latencyP50Ms: 1.8,
    latencyP90Ms: 4.2, latencyP99Ms: 12.1, maxMemUsageAvg: 4096,
    contentionTimeAvgMs: 0.1, cpuNanosAvg: 850000, queryType: 'DML',
  },
  {
    fingerprintId: 'fp-002', queryFingerprint: 'INSERT INTO orders (user_id, total) VALUES ($1, $2)',
    appName: 'order-service', executionCount: 8930, rowsReadAvg: 0,
    rowsWrittenAvg: 1.0, latencyMeanMs: 5.6, latencyP50Ms: 3.2,
    latencyP90Ms: 8.9, latencyP99Ms: 45.2, maxMemUsageAvg: 8192,
    contentionTimeAvgMs: 2.3, cpuNanosAvg: 1200000, queryType: 'DML',
  },
  {
    fingerprintId: 'fp-003', queryFingerprint: 'UPDATE inventory SET stock = stock - $1 WHERE product_id = $2',
    appName: 'inventory-service', executionCount: 6740, rowsReadAvg: 1.0,
    rowsWrittenAvg: 1.0, latencyMeanMs: 8.1, latencyP50Ms: 5.4,
    latencyP90Ms: 15.3, latencyP99Ms: 89.4, maxMemUsageAvg: 12288,
    contentionTimeAvgMs: 15.7, cpuNanosAvg: 2100000, queryType: 'DML',
  },
];

export const dbMonitoringCockroachdbApi = {
  async listInstances(params?: Record<string, unknown>): Promise<CockroachdbInstanceListResult> {
    if (config.useMock) return { instances: mockInstances, total: mockInstances.length };
    const res = await iamClient.get<any>(DB_COCKROACHDB_ENDPOINTS.LIST_INSTANCES, { params });
    const payload = res.data ?? res;
    if (payload.data && !payload.instances) {
      payload.instances = payload.data;
    }
    return payload;
  },

  async getInstance(id: string): Promise<CockroachdbInstance> {
    if (config.useMock) return mockInstances[0];
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_INSTANCE(id));
  },

  async createInstance(data: Partial<CockroachdbInstance>): Promise<CockroachdbInstance> {
    if (config.useMock) return { ...mockInstances[0], ...data, id: 'new-crdb-' + Date.now() } as CockroachdbInstance;
    return iamClient.post(DB_COCKROACHDB_ENDPOINTS.CREATE_INSTANCE, data);
  },

  async updateInstance(id: string, data: Partial<CockroachdbInstance>): Promise<CockroachdbInstance> {
    if (config.useMock) return { ...mockInstances[0], ...data } as CockroachdbInstance;
    return iamClient.put(DB_COCKROACHDB_ENDPOINTS.UPDATE_INSTANCE(id), data);
  },

  async deleteInstance(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_COCKROACHDB_ENDPOINTS.DELETE_INSTANCE(id));
  },

  async getOverviewStats(): Promise<CockroachdbOverviewStats> {
    if (config.useMock) return mockOverviewStats;
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_OVERVIEW_STATS);
  },

  async getMetrics(
    instanceId: string,
    params?: { metric_names?: string; from?: string; to?: string; step?: string },
  ): Promise<CockroachdbMetricSeries[]> {
    if (config.useMock) return generateMockMetrics();
    const res = await iamClient.get<any>(DB_COCKROACHDB_ENDPOINTS.GET_METRICS(instanceId), { params });
    const data: any = res.data ?? res;
    // Backend may return flat array; group into CockroachdbMetricSeries[]
    if (Array.isArray(data)) {
      const grouped = new Map<string, CockroachdbMetricSeries>();
      for (const point of data) {
        const name = point.metricName ?? point.metric_name ?? '';
        if (!grouped.has(name)) {
          grouped.set(name, { metricName: name, labels: point.labels ?? {}, points: [] });
        }
        grouped.get(name)!.points.push({ timestamp: point.timestamp, value: Number(point.value ?? point.avgValue) });
      }
      return Array.from(grouped.values());
    }
    if (data?.series) return data.series;
    return data;
  },

  async getQueries(
    instanceId: string,
    params?: { from?: string; to?: string; sort?: string; limit?: number },
  ): Promise<CockroachdbQueryFingerprint[]> {
    if (config.useMock) return mockQueries;
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_QUERIES(instanceId), { params });
  },

  async getQueryFingerprint(
    instanceId: string,
    fingerprintId: string,
    params?: { from?: string; to?: string },
  ): Promise<CockroachdbQueryFingerprint> {
    if (config.useMock) return mockQueries[0];
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_QUERY_FINGERPRINT(instanceId, fingerprintId), { params });
  },

  async getContention(
    instanceId: string,
    params?: { from?: string; to?: string },
  ): Promise<CockroachdbContentionEvent[]> {
    if (config.useMock) return [];
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_CONTENTION(instanceId), { params });
  },

  async getRangeHeatmap(instanceId: string): Promise<CockroachdbRangeHeatmap> {
    if (config.useMock) return {};
    return iamClient.get(DB_COCKROACHDB_ENDPOINTS.GET_RANGE_HEATMAP(instanceId));
  },
};
