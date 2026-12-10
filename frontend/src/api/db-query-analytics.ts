import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  QANQuery,
  QANListResponse,
  QANListParams,
  QANFilterGroup,
  QANEngine,
} from "@/types/db-query-analytics";

const BASE = "/db-monitoring/query-analytics";

// ============================================================================
// Mock Data (only used when config.useMock === true)
// ============================================================================

const now = new Date();
const hourAgo = new Date(now.getTime() - 3600000);

const mockQueries: QANQuery[] = [
  {
    queryId: "digest-001",
    fingerprint: "SELECT * FROM users WHERE id = ?",
    schema: "production",
    engine: "mysql",
    calls: 15234,
    totalDurationMs: 45678.5,
    avgDurationMs: 3.0,
    maxDurationMs: 125.4,
    p50DurationMs: 2.1,
    p95DurationMs: 8.7,
    p99DurationMs: 45.2,
    rowsExamined: 457020,
    rowsSent: 15234,
    rowsAffected: 0,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [12, 18, 14, 22, 15, 20, 17, 25, 19, 14, 21, 16],
  },
  {
    queryId: "digest-002",
    fingerprint: "SELECT o.*, u.name FROM orders o JOIN users u ON o.user_id = u.id WHERE o.created_at > ?",
    schema: "production",
    engine: "mysql",
    calls: 5420,
    totalDurationMs: 284500.0,
    avgDurationMs: 52.5,
    maxDurationMs: 1250.0,
    p50DurationMs: 35.2,
    p95DurationMs: 180.5,
    p99DurationMs: 850.3,
    rowsExamined: 12500000,
    rowsSent: 54200,
    rowsAffected: 0,
    tmpTables: 120,
    tmpDiskTables: 5,
    noIndexUsed: true,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [45, 52, 38, 67, 55, 48, 61, 70, 42, 58, 50, 63],
  },
  {
    queryId: "digest-003",
    fingerprint: "INSERT INTO audit_log (action, user_id, timestamp) VALUES (?, ?, NOW())",
    schema: "production",
    engine: "mysql",
    calls: 89010,
    totalDurationMs: 17802.0,
    avgDurationMs: 0.2,
    maxDurationMs: 12.5,
    p50DurationMs: 0.15,
    p95DurationMs: 0.8,
    p99DurationMs: 3.2,
    rowsExamined: 0,
    rowsSent: 0,
    rowsAffected: 89010,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [150, 145, 160, 155, 148, 162, 152, 158, 143, 155, 150, 147],
  },
  {
    queryId: "ch-qfp-001",
    fingerprint: "SELECT toStartOfMonth(timestamp) AS month, count() AS cnt FROM events GROUP BY month ORDER BY month",
    schema: "analytics",
    engine: "clickhouse",
    calls: 1205,
    totalDurationMs: 36210.0,
    avgDurationMs: 30.0,
    maxDurationMs: 450.0,
    p50DurationMs: 18.5,
    p95DurationMs: 120.0,
    p99DurationMs: 380.0,
    rowsExamined: 85000000,
    rowsSent: 12050,
    rowsAffected: 0,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    queryKind: "Select",
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [8, 12, 10, 15, 9, 14, 11, 18, 7, 13, 10, 12],
  },
  {
    queryId: "pg-qid-001",
    fingerprint: "SELECT n.nspname, c.relname FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid",
    schema: "pg_catalog",
    engine: "postgresql",
    calls: 3450,
    totalDurationMs: 6900.0,
    avgDurationMs: 2.0,
    maxDurationMs: 85.0,
    p50DurationMs: 1.2,
    p95DurationMs: 12.5,
    p99DurationMs: 55.0,
    rowsExamined: 172500,
    rowsSent: 34500,
    rowsAffected: 0,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [5, 7, 6, 8, 5, 9, 6, 7, 4, 8, 6, 5],
  },
  {
    queryId: "digest-004",
    fingerprint: "SELECT * FROM products WHERE category_id = ? ORDER BY price DESC LIMIT ?",
    schema: "ecommerce",
    engine: "mariadb",
    calls: 22100,
    totalDurationMs: 155400.0,
    avgDurationMs: 7.0,
    maxDurationMs: 340.0,
    p50DurationMs: 4.5,
    p95DurationMs: 35.0,
    p99DurationMs: 180.0,
    rowsExamined: 8840000,
    rowsSent: 221000,
    rowsAffected: 0,
    tmpTables: 450,
    tmpDiskTables: 12,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [35, 42, 38, 50, 44, 47, 52, 40, 36, 48, 43, 39],
  },
  {
    queryId: "pg-qid-002",
    fingerprint: "UPDATE user_sessions SET last_active = NOW(), data = ? WHERE session_id = ?",
    schema: "app_db",
    engine: "postgresql",
    calls: 45230,
    totalDurationMs: 90460.0,
    avgDurationMs: 2.0,
    maxDurationMs: 450.0,
    p50DurationMs: 1.0,
    p95DurationMs: 8.0,
    p99DurationMs: 120.0,
    rowsExamined: 45230,
    rowsSent: 0,
    rowsAffected: 45230,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [75, 82, 70, 88, 79, 85, 90, 78, 72, 86, 80, 76],
  },
  {
    queryId: "ch-qfp-002",
    fingerprint: "INSERT INTO metrics_5m SELECT toStartOfFiveMinutes(time), service_name, avg(value) FROM metrics_raw GROUP BY time, service_name",
    schema: "telemetryflow_db",
    engine: "clickhouse",
    calls: 720,
    totalDurationMs: 864000.0,
    avgDurationMs: 1200.0,
    maxDurationMs: 3500.0,
    p50DurationMs: 950.0,
    p95DurationMs: 2800.0,
    p99DurationMs: 3200.0,
    rowsExamined: 7200000000,
    rowsSent: 7200,
    rowsAffected: 7200,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    queryKind: "Insert",
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12],
  },
  {
    queryId: "digest-005",
    fingerprint: "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND read = ?",
    schema: "production",
    engine: "mysql",
    calls: 125000,
    totalDurationMs: 37500.0,
    avgDurationMs: 0.3,
    maxDurationMs: 85.0,
    p50DurationMs: 0.2,
    p95DurationMs: 1.2,
    p99DurationMs: 15.0,
    rowsExamined: 375000,
    rowsSent: 125000,
    rowsAffected: 0,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: false,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [210, 198, 225, 195, 208, 218, 202, 215, 190, 220, 205, 200],
  },
  {
    queryId: "digest-006",
    fingerprint: "DELETE FROM sessions WHERE expires_at < NOW()",
    schema: "production",
    engine: "mysql",
    calls: 60,
    totalDurationMs: 540000.0,
    avgDurationMs: 9000.0,
    maxDurationMs: 15000.0,
    p50DurationMs: 8500.0,
    p95DurationMs: 14000.0,
    p99DurationMs: 14800.0,
    rowsExamined: 2500000,
    rowsSent: 0,
    rowsAffected: 2500000,
    tmpTables: 0,
    tmpDiskTables: 0,
    noIndexUsed: true,
    firstSeen: hourAgo.toISOString(),
    lastSeen: now.toISOString(),
    loadSparkline: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  },
];

const mockFilterGroups: QANFilterGroup[] = [
  {
    name: "Schema",
    values: [
      { value: "production", count: 14500, percentage: 62.3 },
      { value: "analytics", count: 5200, percentage: 22.4 },
      { value: "staging", count: 2100, percentage: 9.0 },
      { value: "pg_catalog", count: 1450, percentage: 6.3 },
    ],
  },
  {
    name: "Engine",
    values: [
      { value: "mysql", count: 12000, percentage: 51.5 },
      { value: "clickhouse", count: 6800, percentage: 29.2 },
      { value: "postgresql", count: 3450, percentage: 14.8 },
      { value: "mariadb", count: 1050, percentage: 4.5 },
    ],
  },
  {
    name: "Query Kind",
    values: [
      { value: "Select", count: 15000, percentage: 64.4 },
      { value: "Insert", count: 5200, percentage: 22.3 },
      { value: "Update", count: 1800, percentage: 7.7 },
      { value: "Delete", count: 1300, percentage: 5.6 },
    ],
  },
];

// ============================================================================
// API Functions
// ============================================================================

export async function listQueries(params: QANListParams): Promise<QANListResponse> {
  if (config.useMock) {
    const filtered = mockQueries.filter((q) => {
      if (params.engine && q.engine !== params.engine) return false;
      if (params.engines && params.engines.length && !params.engines.includes(q.engine)) return false;
      if (params.schema && q.schema !== params.schema) return false;
      if (params.schemas && params.schemas.length && !params.schemas.includes(q.schema)) return false;
      if (params.queryKinds && params.queryKinds.length && (!q.queryKind || !params.queryKinds.includes(q.queryKind))) return false;
      if (params.search) {
        const s = params.search.toLowerCase();
        if (!q.fingerprint.toLowerCase().includes(s) && !q.schema.toLowerCase().includes(s)) return false;
      }
      return true;
    });
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 50;
    const start = (page - 1) * pageSize;
    const paged = filtered.slice(start, start + pageSize);
    return {
      queries: paged,
      pagination: { total: filtered.length, page, pageSize },
      filters: mockFilterGroups,
    };
  }

  return iamClient.get<QANListResponse>(BASE, { params });
}

export async function getQueryDetail(
  queryId: string,
  params: { engine?: QANEngine; instanceId?: string; from?: string; to?: string },
) {
  if (config.useMock) {
    const query = mockQueries.find((q) => q.queryId === queryId) ?? mockQueries[0];
    return {
      query,
      examples: [
        {
          timestamp: now.toISOString(),
          queryText: query.fingerprint.replace(/\?/g, "12345"),
          durationMs: query.avgDurationMs,
          rowsSent: query.rowsSent,
          rowsExamined: query.rowsExamined,
          schema: query.schema,
        },
      ],
      explain: null,
      tables: [],
      timeDistribution: [
        { range: "< 1ms", count: 45000, percentage: 55.6 },
        { range: "1-10ms", count: 18000, percentage: 22.2 },
        { range: "10-100ms", count: 12000, percentage: 14.8 },
        { range: "100ms-1s", count: 4500, percentage: 5.6 },
        { range: ">= 1s", count: 1500, percentage: 1.8 },
      ],
    };
  }

  return iamClient.get<any>(`${BASE}/${encodeURIComponent(queryId)}`, { params });
}

export async function getFilterOptions(params: {
  engine?: QANEngine;
  engines?: QANEngine[];
  instanceId?: string;
  from?: string;
  to?: string;
}): Promise<QANFilterGroup[]> {
  if (config.useMock) {
    return mockFilterGroups;
  }

  return iamClient.get<QANFilterGroup[]>(`${BASE}/filters`, { params });
}
