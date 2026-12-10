import { iamClient } from './iam';
import { config } from '@/config';
import type {
  DatabaseInstance,
  InstanceMetricsSummary,
  MetricTimeSeries,
  QueryDigest,
  SchemaOverview,
  ReplicationStatus,
  MonitoringRule,
  InstanceStats,
  RegisterInstancePayload,
  UpdateInstancePayload,
  CreateRulePayload,
  UpdateRulePayload,
  SlowQuery,
} from '@/types/db-monitoring-mysql';

const BASE = '/db-monitoring/mysql';

const ENDPOINTS = {
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  metrics: (id: string) => `${BASE}/instances/${id}/metrics`,
  metricsSummary: (id: string) => `${BASE}/instances/${id}/metrics/summary`,
  queries: (id: string) => `${BASE}/instances/${id}/queries`,
  queryDigest: (id: string, digest: string) => `${BASE}/instances/${id}/queries/${digest}`,
  slowQueries: (id: string) => `${BASE}/instances/${id}/slow-queries`,
  schema: (id: string) => `${BASE}/instances/${id}/schema`,
  tableDetail: (id: string, db: string, table: string) => `${BASE}/instances/${id}/schema/${db}/${table}`,
  replication: (id: string) => `${BASE}/instances/${id}/replication`,
  stats: `${BASE}/stats`,
  rules: `${BASE}/rules`,
  rule: (id: string) => `${BASE}/rules/${id}`,
};

const mockInstances: DatabaseInstance[] = [
  {
    id: 'a0000000-0000-0000-0000-000000000101', name: 'mysql-production-primary', displayName: 'Production MySQL Primary', type: 'mysql',
    host: 'mysql-prod-primary.internal', port: 3306, databaseName: null, version: '8.0.35', flavor: 'mysql', status: 'online',
    lastSeenAt: new Date().toISOString(), tags: { environment: 'production', role: 'primary', team: 'backend' },
    collectionIntervalSeconds: 15, queryAnalyticsEnabled: true, schemaMonitoringEnabled: true,
    includeDatabases: [], excludeDatabases: [],
    organizationId: 'a0000000-0000-0000-0000-000000000001', workspaceId: null, tenantId: null,
    createdAt: '2025-01-15T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'a0000000-0000-0000-0000-000000000102', name: 'mariadb-staging', displayName: 'Staging MariaDB', type: 'mariadb',
    host: 'mariadb-staging.internal', port: 3307, databaseName: 'app_staging', version: '11.2.3-MariaDB', flavor: 'mariadb', status: 'online',
    lastSeenAt: new Date().toISOString(), tags: { environment: 'staging', role: 'standalone', team: 'devops' },
    collectionIntervalSeconds: 30, queryAnalyticsEnabled: true, schemaMonitoringEnabled: false,
    includeDatabases: [], excludeDatabases: [],
    organizationId: 'a0000000-0000-0000-0000-000000000001', workspaceId: null, tenantId: null,
    createdAt: '2025-02-10T00:00:00Z', updatedAt: new Date().toISOString(),
  },
  {
    id: 'a0000000-0000-0000-0000-000000000103', name: 'percona-analytics-cluster', displayName: 'Analytics Percona Cluster', type: 'percona',
    host: 'percona-analytics.internal', port: 3308, databaseName: 'analytics', version: '8.0.34-26', flavor: 'percona', status: 'degraded',
    lastSeenAt: new Date(Date.now() - 120000).toISOString(), tags: { environment: 'production', role: 'cluster', team: 'data' },
    collectionIntervalSeconds: 15, queryAnalyticsEnabled: true, schemaMonitoringEnabled: true,
    includeDatabases: ['analytics'], excludeDatabases: ['mysql', 'information_schema'],
    organizationId: 'a0000000-0000-0000-0000-000000000001', workspaceId: null, tenantId: null,
    createdAt: '2025-03-01T00:00:00Z', updatedAt: new Date().toISOString(),
  },
];

const mockStats: InstanceStats = { instanceCount: 3, onlineCount: 2, degradedCount: 1, offlineCount: 0 };

const mockDigests: QueryDigest[] = Array.from({ length: 20 }, (_, i) => ({
  digest: `digest-${String(i).padStart(4, '0')}`,
  digestText: `SELECT * FROM ${['users', 'orders', 'products', 'sessions', 'analytics'][i % 5]} WHERE ${['id', 'status', 'created_at', 'user_id', 'total'][i % 5]} = ?`,
  schemaName: ['app_production', 'app_staging', 'analytics'][i % 3],
  calls: Math.floor(Math.random() * 10000) + 100,
  totalTimeUs: Math.floor(Math.random() * 5000000) + 10000,
  avgTimeUs: Math.floor(Math.random() * 50000) + 100,
  maxTimeUs: Math.floor(Math.random() * 200000) + 1000,
  rowsSent: Math.floor(Math.random() * 1000),
  rowsExamined: Math.floor(Math.random() * 50000),
  rowsAffected: Math.floor(Math.random() * 100),
  tmpDiskTables: Math.random() > 0.7 ? 1 : 0,
  noIndexUsed: Math.random() > 0.8,
  firstSeen: new Date(Date.now() - 86400000).toISOString(),
  lastSeen: new Date().toISOString(),
}));

const mockSlowQueries: SlowQuery[] = mockDigests
  .filter((d) => d.avgTimeUs > 10000)
  .slice(0, 10)
  .map((d) => ({
    digest: d.digest,
    digest_text: d.digestText,
    schema_name: d.schemaName,
    avg_time_us: d.avgTimeUs,
    max_time_us: d.maxTimeUs,
    calls: d.calls,
    last_seen: d.lastSeen,
  }));

const mockRules: MonitoringRule[] = [
  { id: 'rule-001', instanceId: 'a0000000-0000-0000-0000-000000000101', metricName: 'db.mysql.connection_utilization', operator: 'gt', threshold: 0.8, durationSeconds: 0, severity: 'warning', enabled: false, notificationChannelIds: [], organizationId: 'a0000000-0000-0000-0000-000000000001', createdAt: '2025-01-15T00:00:00Z', updatedAt: '2025-01-15T00:00:00Z' },
  { id: 'rule-002', instanceId: 'a0000000-0000-0000-0000-000000000101', metricName: 'db.mysql.replication_lag_seconds', operator: 'gt', threshold: 30, durationSeconds: 0, severity: 'critical', enabled: false, notificationChannelIds: [], organizationId: 'a0000000-0000-0000-0000-000000000001', createdAt: '2025-01-15T00:00:00Z', updatedAt: '2025-01-15T00:00:00Z' },
];

export const dbMonitoringMysqlApi = {
  listInstances: async (params?: Record<string, any>): Promise<{ instances: DatabaseInstance[]; total: number }> => {
    if (config.useMock) return { instances: mockInstances, total: mockInstances.length };
    const { data } = await iamClient.get<any>(ENDPOINTS.instances, { params });
    return data;
  },

  registerInstance: async (payload: RegisterInstancePayload): Promise<DatabaseInstance> => {
    if (config.useMock) return { ...mockInstances[0], id: `inst-${Date.now()}`, ...payload } as DatabaseInstance;
    const { data } = await iamClient.post<any>(ENDPOINTS.instances, payload);
    return data;
  },

  getInstance: async (id: string): Promise<DatabaseInstance> => {
    if (config.useMock) return mockInstances.find((i) => i.id === id) ?? mockInstances[0];
    const { data } = await iamClient.get<any>(ENDPOINTS.instance(id));
    return data;
  },

  updateInstance: async (id: string, payload: UpdateInstancePayload): Promise<DatabaseInstance> => {
    if (config.useMock) return { ...mockInstances[0], ...payload } as DatabaseInstance;
    const { data } = await iamClient.put<any>(ENDPOINTS.instance(id), payload);
    return data;
  },

  deregisterInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(ENDPOINTS.instance(id));
  },

  getMetrics: async (id: string, params: { metricNames: string; from: string; to: string; step?: string; timezone?: string }): Promise<MetricTimeSeries[]> => {
    if (config.useMock) return [];
    const { data } = await iamClient.get<any>(ENDPOINTS.metrics(id), { params });
    // Backend returns flat TimeSeriesPoint[]; group into MetricTimeSeries[]
    if (Array.isArray(data)) {
      const grouped = new Map<string, MetricTimeSeries>();
      for (const point of data) {
        const name = point.metricName ?? point.metric_name ?? '';
        if (!grouped.has(name)) {
          grouped.set(name, { metricName: name, instanceId: id, data: [] });
        }
        grouped.get(name)!.data.push({ timestamp: point.timestamp, value: Number(point.value ?? point.avgValue) });
      }
      return Array.from(grouped.values());
    }
    if (data?.series) return data.series;
    return data;
  },

  getMetricsSummary: async (id: string): Promise<InstanceMetricsSummary> => {
    if (config.useMock) return { instanceId: id, metrics: [] };
    const { data } = await iamClient.get<any>(ENDPOINTS.metricsSummary(id));
    return data;
  },

  listQueryDigests: async (id: string, params?: Record<string, any>): Promise<{ rows: QueryDigest[]; total: number }> => {
    if (config.useMock) return { rows: mockDigests, total: mockDigests.length };
    const { data } = await iamClient.get<any>(ENDPOINTS.queries(id), { params });
    return data;
  },

  getQueryDigestDetail: async (id: string, digest: string, params?: Record<string, any>): Promise<QueryDigest | null> => {
    if (config.useMock) return mockDigests.find((d) => d.digest === digest) ?? null;
    const { data } = await iamClient.get<any>(ENDPOINTS.queryDigest(id, digest), { params });
    return data;
  },

  getSlowQueries: async (id: string, params?: Record<string, any>): Promise<SlowQuery[]> => {
    if (config.useMock) return mockSlowQueries;
    const { data } = await iamClient.get<any>(ENDPOINTS.slowQueries(id), { params });
    return data;
  },

  getSchemaOverview: async (id: string): Promise<SchemaOverview> => {
    if (config.useMock) return { databases: [], tables: [] };
    const { data } = await iamClient.get<any>(ENDPOINTS.schema(id));
    return data;
  },

  getReplicationStatus: async (id: string): Promise<ReplicationStatus> => {
    if (config.useMock) return { instanceId: id, metrics: [] };
    const { data } = await iamClient.get<any>(ENDPOINTS.replication(id));
    return data;
  },

  getStats: async (): Promise<InstanceStats> => {
    if (config.useMock) return mockStats;
    const { data } = await iamClient.get<any>(ENDPOINTS.stats);
    return data;
  },

  listRules: async (params?: Record<string, any>): Promise<MonitoringRule[]> => {
    if (config.useMock) return mockRules;
    const { data } = await iamClient.get<any>(ENDPOINTS.rules, { params });
    return data;
  },

  createRule: async (payload: CreateRulePayload): Promise<MonitoringRule> => {
    if (config.useMock) return { ...mockRules[0], id: `rule-${Date.now()}`, ...payload };
    const { data } = await iamClient.post<any>(ENDPOINTS.rules, payload);
    return data;
  },

  updateRule: async (id: string, payload: UpdateRulePayload): Promise<MonitoringRule> => {
    if (config.useMock) return { ...mockRules[0], ...payload };
    const { data } = await iamClient.put<any>(ENDPOINTS.rule(id), payload);
    return data;
  },

  deleteRule: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(ENDPOINTS.rule(id));
  },
};
