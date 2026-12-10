import config from "@/config";
import { iamClient } from "./iam";
import type {
  MssqlInstance,
  MssqlInstanceListResult,
  MssqlStats,
  MssqlMetricsResponse,
  MssqlQueryStats,
  MssqlQueryDetail,
  MssqlWaitStats,
  MssqlWaitCategory,
  MssqlWaitTrendPoint,
  MssqlMonitoringRule,
  MssqlMetricsQuery,
  ConnectionTestResult,
  AuthType,
  RuleOperator,
  RuleSeverity,
} from "@/types/db-monitoring-mssql";

export const DB_MSSQL_ENDPOINTS = {
  HEALTH: "/db-monitoring/mssql/health",
  STATS: "/db-monitoring/mssql/stats",
  LIST_INSTANCES: "/db-monitoring/mssql/instances",
  GET_INSTANCE: (id: string) => `/db-monitoring/mssql/instances/${id}`,
  REGISTER_INSTANCE: "/db-monitoring/mssql/instances",
  UPDATE_INSTANCE: (id: string) => `/db-monitoring/mssql/instances/${id}`,
  DELETE_INSTANCE: (id: string) => `/db-monitoring/mssql/instances/${id}`,
  TEST_CONNECTION: (id: string) => `/db-monitoring/mssql/instances/${id}/test`,
  GET_METRICS: (id: string) => `/db-monitoring/mssql/instances/${id}/metrics`,
  GET_METRICS_SUMMARY: (id: string) => `/db-monitoring/mssql/instances/${id}/metrics/summary`,
  LIST_QUERIES: (id: string) => `/db-monitoring/mssql/instances/${id}/queries`,
  GET_QUERY_DETAIL: (id: string, hash: string) => `/db-monitoring/mssql/instances/${id}/queries/${hash}`,
  GET_WAITS: (id: string) => `/db-monitoring/mssql/instances/${id}/waits`,
  GET_WAITS_TREND: (id: string) => `/db-monitoring/mssql/instances/${id}/waits/trend`,
  LIST_RULES: (id: string) => `/db-monitoring/mssql/instances/${id}/rules`,
  CREATE_RULE: (id: string) => `/db-monitoring/mssql/instances/${id}/rules`,
  UPDATE_RULE: (ruleId: string) => `/db-monitoring/mssql/rules/${ruleId}`,
  DELETE_RULE: (ruleId: string) => `/db-monitoring/mssql/rules/${ruleId}`,
};

const mockInstances: MssqlInstance[] = [
  {
    id: "mock-mssql-001",
    name: "SQL Server Production",
    displayName: "SQL Server Production (Enterprise)",
    host: "mssql-prod.internal",
    port: 1433,
    instanceName: "PROD",
    authType: "windows_ntlm" as AuthType,
    username: "TELEMETRYFLOW\\monitoring",
    domain: "TELEMETRYFLOW",
    databaseName: "master",
    encrypt: true,
    trustServerCertificate: false,
    edition: "Microsoft SQL Server 2022 Enterprise",
    productVersion: "16.0.1000.6",
    engineEdition: 3,
    status: "online",
    lastSeenAt: new Date().toISOString(),
    tags: { environment: "production", critical: "true" },
    collectionIntervalSeconds: 10,
    queryAnalyticsEnabled: true,
    indexMonitoringEnabled: true,
    agMonitoringEnabled: true,
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "mock-mssql-002",
    name: "SQL Server Dev",
    displayName: "SQL Server Dev (Developer)",
    host: "mssql-dev.internal",
    port: 1433,
    authType: "sql_server" as AuthType,
    username: "sa",
    databaseName: "master",
    encrypt: true,
    trustServerCertificate: true,
    edition: "Microsoft SQL Server 2019 Developer",
    productVersion: "15.0.2000.5",
    engineEdition: 3,
    status: "online",
    lastSeenAt: new Date().toISOString(),
    tags: { environment: "development" },
    collectionIntervalSeconds: 30,
    queryAnalyticsEnabled: true,
    indexMonitoringEnabled: true,
    agMonitoringEnabled: false,
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "mock-mssql-003",
    name: "Azure SQL Database",
    displayName: "Azure SQL Database (S3)",
    host: "tfo-prod.database.windows.net",
    port: 1433,
    authType: "sql_server" as AuthType,
    username: "admin@tfo-prod",
    databaseName: "app_db",
    encrypt: true,
    trustServerCertificate: false,
    edition: "Azure SQL Database",
    productVersion: "16.0.1000.6",
    engineEdition: 5,
    status: "online",
    lastSeenAt: new Date().toISOString(),
    tags: { environment: "production", cloud: "azure" },
    collectionIntervalSeconds: 10,
    queryAnalyticsEnabled: true,
    indexMonitoringEnabled: true,
    agMonitoringEnabled: false,
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockStats: MssqlStats = {
  totalInstances: 3,
  onlineInstances: 3,
  offlineInstances: 0,
  degradedInstances: 0,
  unknownInstances: 0,
};

function buildQueryParams(query: MssqlMetricsQuery): string {
  const params = new URLSearchParams();
  if (query.metric_names?.length) params.set("metric_names", query.metric_names.join(","));
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.step) params.set("step", query.step);
  if (query.timezone) params.set("timezone", query.timezone);
  return params.toString();
}

export const dbMonitoringMssqlApi = {
  // Instances CRUD
  async listInstances(params?: { page?: number; pageSize?: number; status?: string; search?: string }): Promise<MssqlInstanceListResult> {
    if (config.useMock) {
      return { data: mockInstances, total: mockInstances.length, page: 1, limit: 20, totalPages: 1 };
    }
    const qp = new URLSearchParams();
    if (params?.page) qp.set("page", String(params.page));
    if (params?.pageSize) qp.set("pageSize", String(params.pageSize));
    if (params?.status) qp.set("status", params.status);
    if (params?.search) qp.set("search", params.search);
    const qs = qp.toString();
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.LIST_INSTANCES}${qs ? `?${qs}` : ""}`);
  },

  async getInstance(id: string): Promise<MssqlInstance> {
    if (config.useMock) return mockInstances[0];
    return iamClient.get(DB_MSSQL_ENDPOINTS.GET_INSTANCE(id));
  },

  async registerInstance(data: Partial<MssqlInstance> & { password?: string }): Promise<MssqlInstance> {
    if (config.useMock) return { ...mockInstances[0], ...data } as MssqlInstance;
    return iamClient.post(DB_MSSQL_ENDPOINTS.REGISTER_INSTANCE, data);
  },

  async updateInstance(id: string, data: Partial<MssqlInstance> & { password?: string }): Promise<MssqlInstance> {
    if (config.useMock) return { ...mockInstances[0], ...data } as MssqlInstance;
    return iamClient.put(DB_MSSQL_ENDPOINTS.UPDATE_INSTANCE(id), data);
  },

  async deleteInstance(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_MSSQL_ENDPOINTS.DELETE_INSTANCE(id));
  },

  async testConnection(id: string): Promise<ConnectionTestResult> {
    if (config.useMock) {
      return { success: true, host: "mock", port: 1433, message: "Connection OK (mock)" };
    }
    return iamClient.post(DB_MSSQL_ENDPOINTS.TEST_CONNECTION(id));
  },

  // Stats
  async getStats(): Promise<MssqlStats> {
    if (config.useMock) return mockStats;
    return iamClient.get(DB_MSSQL_ENDPOINTS.STATS);
  },

  // Metrics
  async getMetrics(instanceId: string, query: MssqlMetricsQuery): Promise<MssqlMetricsResponse> {
    if (config.useMock) {
      return {
        instanceId, from: query.from || new Date(Date.now() - 3600000).toISOString(),
        to: query.to || new Date().toISOString(), step: 60, table: "db_mssql_metrics", series: [],
      };
    }
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.GET_METRICS(instanceId)}?${buildQueryParams(query)}`);
  },

  async getMetricsSummary(instanceId: string): Promise<any> {
    if (config.useMock) return { ...mockInstances[0], latestMetrics: [] };
    return iamClient.get(DB_MSSQL_ENDPOINTS.GET_METRICS_SUMMARY(instanceId));
  },

  // Queries
  async listQueryStats(instanceId: string, params?: { from?: string; to?: string; sort?: string; database?: string }): Promise<any> {
    if (config.useMock) return { data: [], total: 0 };
    const qp = new URLSearchParams();
    if (params?.from) qp.set("from", params.from);
    if (params?.to) qp.set("to", params.to);
    if (params?.sort) qp.set("sort", params.sort);
    if (params?.database) qp.set("database", params.database);
    const qs = qp.toString();
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.LIST_QUERIES(instanceId)}${qs ? `?${qs}` : ""}`);
  },

  async getQueryDetail(instanceId: string, queryHash: string, from?: string, to?: string): Promise<MssqlQueryDetail> {
    if (config.useMock) {
      return { query_hash: queryHash, sql_text: "SELECT * FROM mock", database_name: "master", execution_count: 100, total_worker_time_us: 50000, total_elapsed_time_us: 60000, total_logical_reads: 1000, trend: [] };
    }
    const qp = new URLSearchParams();
    if (from) qp.set("from", from);
    if (to) qp.set("to", to);
    const qs = qp.toString();
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.GET_QUERY_DETAIL(instanceId, encodeURIComponent(queryHash))}${qs ? `?${qs}` : ""}`);
  },

  // Waits
  async getWaitStats(instanceId: string, params?: { from?: string; to?: string; categories?: string[] }): Promise<{ stats: MssqlWaitStats[]; byCategory: MssqlWaitCategory[] }> {
    if (config.useMock) return { stats: [], byCategory: [] };
    const qp = new URLSearchParams();
    if (params?.from) qp.set("from", params.from);
    if (params?.to) qp.set("to", params.to);
    if (params?.categories?.length) qp.set("categories", params.categories.join(","));
    const qs = qp.toString();
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.GET_WAITS(instanceId)}${qs ? `?${qs}` : ""}`);
  },

  async getWaitStatsTrend(instanceId: string, params?: { from?: string; to?: string; categories?: string[] }): Promise<MssqlWaitTrendPoint[]> {
    if (config.useMock) return [];
    const qp = new URLSearchParams();
    if (params?.from) qp.set("from", params.from);
    if (params?.to) qp.set("to", params.to);
    if (params?.categories?.length) qp.set("categories", params.categories.join(","));
    const qs = qp.toString();
    return iamClient.get(`${DB_MSSQL_ENDPOINTS.GET_WAITS_TREND(instanceId)}${qs ? `?${qs}` : ""}`);
  },

  // Rules
  async listRules(instanceId: string): Promise<MssqlMonitoringRule[]> {
    if (config.useMock) return [];
    return iamClient.get(DB_MSSQL_ENDPOINTS.LIST_RULES(instanceId));
  },

  async createRule(instanceId: string, data: { metricName: string; operator: RuleOperator; threshold: number; severity?: RuleSeverity; durationSeconds?: number }): Promise<MssqlMonitoringRule> {
    if (config.useMock) return {} as MssqlMonitoringRule;
    return iamClient.post(DB_MSSQL_ENDPOINTS.CREATE_RULE(instanceId), data);
  },

  async updateRule(ruleId: string, data: Partial<MssqlMonitoringRule>): Promise<MssqlMonitoringRule> {
    if (config.useMock) return {} as MssqlMonitoringRule;
    return iamClient.put(DB_MSSQL_ENDPOINTS.UPDATE_RULE(ruleId), data);
  },

  async deleteRule(ruleId: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(DB_MSSQL_ENDPOINTS.DELETE_RULE(ruleId));
  },
};
