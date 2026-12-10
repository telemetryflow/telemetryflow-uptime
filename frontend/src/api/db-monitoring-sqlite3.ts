import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  Sqlite3Database,
  Sqlite3DatabaseListResult,
  Sqlite3OverviewStats,
  Sqlite3MetricsResponse,
  Sqlite3TablesResponse,
  Sqlite3PragmaResponse,
  Sqlite3IntegrityResponse,
  Sqlite3LocksResponse,
  MetricsQueryParams,
} from "@/types/db-monitoring-sqlite3";

const BASE = "/db-monitoring/sqlite3";

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600_000);

// ── Mock Data ───────────────────────────────────────────────────────────────────

const mockDatabases: Sqlite3Database[] = [
  {
    id: "sqlite3-db-001",
    name: "app-config.db",
    filePath: "/var/data/sqlite/app-config.db",
    fileSize: 45056000,
    journalMode: "wal",
    pageCount: 10998,
    pageSize: 4096,
    utilizationPct: 82.5,
    status: "healthy",
    lastSeenAt: now.toISOString(),
    metadata: { version: "3.44.2", encoding: "UTF-8", synchronous: "NORMAL", cacheSize: 2000, foreignKeys: "ON" },
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: "2025-01-15T08:00:00Z",
    updatedAt: now.toISOString(),
  },
  {
    id: "sqlite3-db-002",
    name: "user-analytics.db",
    filePath: "/var/data/sqlite/user-analytics.db",
    fileSize: 157286400,
    journalMode: "wal",
    pageCount: 38400,
    pageSize: 4096,
    utilizationPct: 91.2,
    status: "healthy",
    lastSeenAt: now.toISOString(),
    metadata: { version: "3.44.2", encoding: "UTF-8", synchronous: "FULL", cacheSize: 10000, foreignKeys: "ON" },
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: "2025-02-01T10:30:00Z",
    updatedAt: now.toISOString(),
  },
  {
    id: "sqlite3-db-003",
    name: "session-cache.db",
    filePath: "/var/data/sqlite/session-cache.db",
    fileSize: 8388608,
    journalMode: "delete",
    pageCount: 2048,
    pageSize: 4096,
    utilizationPct: 67.8,
    status: "warning",
    lastSeenAt: new Date(now.getTime() - 300000).toISOString(),
    metadata: { version: "3.42.0", encoding: "UTF-8", synchronous: "NORMAL", cacheSize: 2000, foreignKeys: "OFF" },
    organizationId: "a0000000-0000-0000-0000-000000000001",
    createdAt: "2025-03-10T14:00:00Z",
    updatedAt: now.toISOString(),
  },
];

const mockMetricsResponse: Sqlite3MetricsResponse = {
  instance_id: "sqlite3-db-001",
  from: hourAgo.toISOString(),
  to: now.toISOString(),
  step: "60s",
  series: [
    {
      metric_name: "sqlite.file_size_bytes",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: 45056000 + Math.random() * 500_000,
        min: 45000000,
        max: 45600000,
      })),
    },
    {
      metric_name: "sqlite.cache.hit_ratio",
      data: Array.from({ length: 60 }, (_, i) => ({
        timestamp: new Date(hourAgo.getTime() + i * 60_000).toISOString(),
        avg: 95 + Math.random() * 4,
        min: 92,
        max: 99.5,
      })),
    },
  ],
};

const DB_SQLITE3_ENDPOINTS = {
  health: `${BASE}/health`,
  overview: `${BASE}/overview`,
  instances: `${BASE}/instances`,
  instance: (id: string) => `${BASE}/instances/${id}`,
  metrics: (id: string) => `${BASE}/instances/${id}/metrics`,
  tables: (id: string) => `${BASE}/instances/${id}/tables`,
  pragmas: (id: string) => `${BASE}/instances/${id}/pragmas`,
  integrity: (id: string) => `${BASE}/instances/${id}/integrity`,
  triggerIntegrity: (id: string) => `${BASE}/instances/${id}/integrity`,
  locks: (id: string) => `${BASE}/instances/${id}/locks`,
};

export const dbMonitoringSqlite3Api = {
  getOverview: async (): Promise<Sqlite3OverviewStats> => {
    if (config.useMock) {
      return {
        totalInstances: mockDatabases.length,
        healthyInstances: mockDatabases.filter((d) => d.status === "healthy").length,
        warningInstances: mockDatabases.filter((d) => d.status === "warning").length,
        criticalInstances: mockDatabases.filter((d) => d.status === "critical").length,
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.overview);
    return res.data ?? res;
  },

  getInstances: async (params?: { status?: string; page?: number; limit?: number }): Promise<Sqlite3DatabaseListResult> => {
    if (config.useMock) {
      let filtered = [...mockDatabases];
      if (params?.status) filtered = filtered.filter((d) => d.status === params.status);
      const page = params?.page ?? 1;
      const limit = params?.limit ?? 20;
      const start = (page - 1) * limit;
      return {
        databases: filtered.slice(start, start + limit),
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.instances, { params });
    return res.data ?? res;
  },

  getInstanceById: async (id: string): Promise<Sqlite3Database> => {
    if (config.useMock) {
      return mockDatabases.find((d) => d.id === id) ?? mockDatabases[0];
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.instance(id));
    return res.data ?? res;
  },

  createInstance: async (payload: {
    name: string;
    filePath: string;
    fileSize?: number;
    journalMode?: string;
  }): Promise<{ id: string }> => {
    if (config.useMock) return { id: "sqlite3-new-" + Date.now() };
    const res = await iamClient.post<any>(DB_SQLITE3_ENDPOINTS.instances, payload);
    return res.data ?? res;
  },

  updateInstance: async (id: string, payload: Partial<Sqlite3Database>): Promise<{ id: string }> => {
    if (config.useMock) return { id };
    const res = await iamClient.put<any>(DB_SQLITE3_ENDPOINTS.instance(id), payload);
    return res.data ?? res;
  },

  deleteInstance: async (id: string): Promise<void> => {
    if (config.useMock) return;
    await iamClient.delete<any>(DB_SQLITE3_ENDPOINTS.instance(id));
  },

  getMetrics: async (id: string, params?: MetricsQueryParams): Promise<Sqlite3MetricsResponse> => {
    if (config.useMock) return { ...mockMetricsResponse, instance_id: id };
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.metrics(id), { params });
    return res.data ?? res;
  },

  getTables: async (id: string): Promise<Sqlite3TablesResponse> => {
    if (config.useMock) {
      return {
        tables: [
          { id: "t-001", tableName: "app_settings", tableType: "table", rowCount: 256, columnCount: 5, indexCount: 1, withoutRowid: false, strictMode: false, sqlDefinition: "CREATE TABLE app_settings (key TEXT PRIMARY KEY, value TEXT, updated_at DATETIME, category TEXT, is_encrypted INTEGER DEFAULT 0)" },
          { id: "t-002", tableName: "feature_flags", tableType: "table", rowCount: 89, columnCount: 6, indexCount: 1, withoutRowid: false, strictMode: false, sqlDefinition: "CREATE TABLE feature_flags (id INTEGER PRIMARY KEY, name TEXT UNIQUE, enabled INTEGER DEFAULT 1, description TEXT, created_at DATETIME, updated_at DATETIME)" },
          { id: "t-003", tableName: "audit_log", tableType: "table", rowCount: 52480, columnCount: 7, indexCount: 2, withoutRowid: false, strictMode: false, sqlDefinition: "CREATE TABLE audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT, resource TEXT, user_id TEXT, timestamp DATETIME, old_value TEXT, new_value TEXT)" },
        ],
        indexes: [
          { id: "i-001", indexName: "sqlite_autoindex_feature_flags_1", tableName: "feature_flags", isUnique: true, isPrimary: false, columns: ["name"] },
          { id: "i-002", indexName: "idx_audit_log_timestamp", tableName: "audit_log", isUnique: false, isPrimary: false, columns: ["timestamp"] },
          { id: "i-003", indexName: "idx_audit_log_user_id", tableName: "audit_log", isUnique: false, isPrimary: false, columns: ["user_id"] },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.tables(id));
    return res.data ?? res;
  },

  getPragmas: async (id: string): Promise<Sqlite3PragmaResponse> => {
    if (config.useMock) {
      return {
        databaseId: id,
        databaseName: "app-config.db",
        pragmas: [
          { name: "journal_mode", value: "wal", description: "Write-ahead log mode" },
          { name: "page_size", value: "4096", description: "Database page size in bytes" },
          { name: "page_count", value: "10998", description: "Total number of pages" },
          { name: "database_size", value: "45056000", description: "Database size in bytes" },
          { name: "utilization", value: "82.5%", description: "Page utilization percentage" },
          { name: "synchronous", value: "NORMAL", description: "Synchronization mode" },
          { name: "cache_size", value: "2000", description: "Page cache size" },
          { name: "foreign_keys", value: "ON", description: "Foreign key enforcement" },
          { name: "encoding", value: "UTF-8", description: "Text encoding" },
          { name: "version", value: "3.44.2", description: "SQLite library version" },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.pragmas(id));
    return res.data ?? res;
  },

  getIntegrity: async (id: string, from?: string, to?: string): Promise<Sqlite3IntegrityResponse> => {
    if (config.useMock) {
      return {
        checks: [
          { timestamp: now.toISOString(), checkType: "integrity_check", status: "ok", message: "ok", errorCount: 0, details: {} },
          { timestamp: new Date(now.getTime() - 3600000).toISOString(), checkType: "integrity_check", status: "ok", message: "ok", errorCount: 0, details: {} },
          { timestamp: new Date(now.getTime() - 7200000).toISOString(), checkType: "foreign_key_check", status: "ok", message: "No foreign key violations", errorCount: 0, details: {} },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.integrity(id), { params: { from, to } });
    return res.data ?? res;
  },

  triggerIntegrityCheck: async (id: string, checkType: string): Promise<{ status: string; message: string }> => {
    if (config.useMock) return { status: "triggered", message: `Integrity check '${checkType}' triggered` };
    const res = await iamClient.post<any>(DB_SQLITE3_ENDPOINTS.triggerIntegrity(id), { checkType });
    return res.data ?? res;
  },

  getLocks: async (id: string): Promise<Sqlite3LocksResponse> => {
    if (config.useMock) {
      return {
        locks: [
          { lockType: "database", waitCount: 12, waitTimeMs: 45, contentionCount: 2 },
        ],
      };
    }
    const res = await iamClient.get<any>(DB_SQLITE3_ENDPOINTS.locks(id));
    return res.data ?? res;
  },
};

export { DB_SQLITE3_ENDPOINTS };
