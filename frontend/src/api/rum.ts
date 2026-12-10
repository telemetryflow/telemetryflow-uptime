/**
 * RUM (Real User Monitoring) API client — Wave 6 (Overview + Sessions).
 *
 * Endpoint constants + typed client + a `config.useMock` branch that returns
 * realistic data so the Overview + Sessions pages render end-to-end before the
 * RUM ClickHouse tables have live data (they are empty in this environment).
 *
 * Backend contract (Wave-4 read API, committed) — envelope `{ success, data }`,
 * every route guarded by `rum:read`, org scope always from the JWT:
 *  - GET /api/v2/rum/overview?from&to&appId              → RumOverview
 *  - GET /api/v2/rum/sessions?page&pageSize&…            → RumPaginated<RumSessionRow>
 *  - GET /api/v2/rum/sessions/:sessionId                 → RumSessionDetail | null
 *  - GET /api/v2/rum/views  · /errors · /resources       → RumPaginated<…>
 *
 * The types below mirror the NestJS read-repository interface
 * (IRumQueryRepository) field-for-field. `from`/`to` are ISO-8601 strings
 * (backend wraps them in parseDateTime64BestEffort) — NOT epoch-ms.
 *
 * NOTE on charts: the Wave-4 overview endpoint returns aggregate KPIs only (no
 * time-series). The Overview page's trend charts are therefore fed from a
 * client-side timeseries mock in mock mode; in live mode they render empty
 * until a dedicated timeseries endpoint lands (Wave 7). No values are
 * fabricated in the view layer.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const RUM_ENDPOINTS = {
  OVERVIEW: "/api/v2/rum/overview",
  TIMESERIES: "/api/v2/rum/timeseries",
  SESSIONS: "/api/v2/rum/sessions",
  VIEWS: "/api/v2/rum/views",
  ERRORS: "/api/v2/rum/errors",
  RESOURCES: "/api/v2/rum/resources",
} as const;

// ── Types (mirror IRumQueryRepository exactly) ─────────────────────────────────
export interface RumOverview {
  activeUsers: number;
  sessions: number;
  viewsPerSession: number;
  errorRate: number; // percent
  apdex: number; // 0..1
  p75LcpMs: number;
  p75InpMs: number;
  p75Cls: number;
}

export interface RumSessionRow {
  sessionId: string;
  userRef: string;
  country: string;
  deviceType: string;
  browser: string;
  os: string;
  isBot: boolean;
  viewCount: number;
  errorCount: number;
  durationMs: number;
  startedAt: string;
}

export interface RumViewRow {
  viewId: string;
  sessionId: string;
  urlPath: string;
  lcpMs: number;
  inpMs: number;
  cls: number;
  fcpMs: number;
  ttfbMs: number;
  loadMs: number;
  interactionCount: number;
  timestamp: string;
}

export interface RumErrorRow {
  errorId: string;
  sessionId: string;
  viewId: string;
  fingerprint: string;
  type: string;
  message: string;
  stackPreview: string;
  release: string;
  count: number;
  firstSeen: string;
  lastSeen: string;
  timestamp: string;
}

export interface RumErrorGroupRow {
  fingerprint: string;
  type: string;
  message: string;
  release: string;
  count: number;
  affectedSessions: number;
  firstSeen: string;
  lastSeen: string;
}

export interface RumResourceRow {
  resourceId: string;
  sessionId: string;
  viewId: string;
  method: string;
  urlHost: string;
  urlPath: string;
  statusCode: number;
  durationMs: number;
  traceId: string;
  timestamp: string;
}

export interface RumSessionDetail extends RumSessionRow {
  views: RumViewRow[];
  errors: RumErrorRow[];
  resources: RumResourceRow[];
}

export interface RumPaginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Time-series bucket for the Overview + Performance trend charts. Mirrors the
 * backend RumTimeseriesBucket (GET /api/v2/rum/timeseries) field-for-field —
 * `ts` is UTC epoch ms (bucket start). In mock mode it is synthesized locally.
 */
export interface RumTimeseriesBucket {
  ts: number;
  sessions: number;
  views: number;
  errorCount: number;
  errorRate: number;
  p50LcpMs: number;
  p75LcpMs: number;
  p95LcpMs: number;
  p50InpMs: number;
  p75InpMs: number;
  p95InpMs: number;
  p50Cls: number;
  p75Cls: number;
  p95Cls: number;
  p50FcpMs: number;
  p75FcpMs: number;
  p95FcpMs: number;
  p50TtfbMs: number;
  p75TtfbMs: number;
  p95TtfbMs: number;
}

/** Window passed by the composable — epoch ms in, serialized to ISO for the API. */
export interface RumQueryWindow {
  from: number; // epoch ms
  to: number; // epoch ms
}

export interface RumSessionsQuery extends RumQueryWindow {
  page?: number;
  pageSize?: number;
  appId?: string;
  country?: string;
  deviceType?: string;
  browser?: string;
  hasError?: boolean;
  minDurationMs?: number;
}

export interface RumTimeseriesQuery extends RumQueryWindow {
  intervalSec?: number;
  appId?: string;
}

export interface RumViewsQuery extends RumQueryWindow {
  page?: number;
  pageSize?: number;
  appId?: string;
  sessionId?: string;
  urlPath?: string;
}

export interface RumErrorsQuery extends RumQueryWindow {
  page?: number;
  pageSize?: number;
  appId?: string;
  release?: string;
  type?: string;
}

export interface RumResourcesQuery extends RumQueryWindow {
  page?: number;
  pageSize?: number;
  appId?: string;
  sessionId?: string;
  viewId?: string;
  statusCode?: number;
}

// ── Query-string helpers ────────────────────────────────────────────────────────
function windowParams(w: RumQueryWindow): URLSearchParams {
  const params = new URLSearchParams();
  params.append("from", new Date(w.from).toISOString());
  params.append("to", new Date(w.to).toISOString());
  return params;
}

/** Pick a bucket width (seconds) that yields ~48 buckets across the window. */
function resolveIntervalSec(w: RumQueryWindow, override?: number): number {
  if (override && override > 0) return Math.floor(override);
  const spanSec = Math.max(60, (w.to - w.from) / 1000);
  const target = spanSec / 48;
  return Math.min(86_400, Math.max(30, Math.round(target)));
}

function timeseriesParams(q: RumTimeseriesQuery): string {
  const params = windowParams(q);
  params.append("intervalSec", String(resolveIntervalSec(q, q.intervalSec)));
  if (q.appId) params.append("appId", q.appId);
  return `?${params.toString()}`;
}

function pageParams(
  q: RumQueryWindow & { page?: number; pageSize?: number; appId?: string },
): URLSearchParams {
  const params = windowParams(q);
  if (q.page) params.append("page", String(q.page));
  if (q.pageSize) params.append("pageSize", String(q.pageSize));
  if (q.appId) params.append("appId", q.appId);
  return params;
}

function sessionsParams(q: RumSessionsQuery): string {
  const params = windowParams(q);
  if (q.page) params.append("page", String(q.page));
  if (q.pageSize) params.append("pageSize", String(q.pageSize));
  if (q.appId) params.append("appId", q.appId);
  if (q.country) params.append("country", q.country);
  if (q.deviceType) params.append("deviceType", q.deviceType);
  if (q.browser) params.append("browser", q.browser);
  if (q.hasError !== undefined) params.append("hasError", String(q.hasError));
  if (q.minDurationMs) params.append("minDurationMs", String(q.minDurationMs));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// ── Realistic mock (renders the pages without live data) ───────────────────────
function seeded(i: number, base: number, jitter: number): number {
  const s = Math.sin(i * 12.9898) * 43758.5453;
  return base + (s - Math.floor(s)) * jitter;
}

const MOCK_COUNTRIES = ["ID", "US", "SG", "JP", "DE", "IN", "BR", "GB"];
const MOCK_DEVICES = ["desktop", "mobile", "tablet"];
const MOCK_BROWSERS = ["Chrome", "Safari", "Firefox", "Edge"];
const MOCK_OS = ["macOS", "Windows", "iOS", "Android", "Linux"];
const MOCK_PATHS = [
  "/",
  "/dashboard",
  "/pricing",
  "/signals/metrics",
  "/checkout",
  "/docs/getting-started",
];

function mockOverview(): RumOverview {
  return {
    activeUsers: 3182,
    sessions: 4917,
    viewsPerSession: 4.6,
    errorRate: 2.3,
    apdex: 0.91,
    p75LcpMs: 2180,
    p75InpMs: 164,
    p75Cls: 0.07,
  };
}

function mockTimeseries(w: RumQueryWindow): RumTimeseriesBucket[] {
  const span = Math.max(3_600_000, w.to - w.from);
  const count = 48;
  const step = span / count;
  const out: RumTimeseriesBucket[] = [];
  for (let i = 0; i < count; i++) {
    const sessions = Math.round(seeded(i, 60, 90));
    const views = Math.round(sessions * seeded(i + 1, 3.5, 3));
    const errorCount = Math.round(seeded(i + 5, 3, 18));
    const lcp = seeded(i + 2, 1900, 900);
    const inp = seeded(i + 3, 130, 120);
    const cls = seeded(i + 4, 0.05, 0.12);
    const fcp = seeded(i + 6, 900, 600);
    const ttfb = seeded(i + 7, 220, 300);
    out.push({
      ts: Math.round(w.from + i * step),
      sessions,
      views,
      errorCount,
      errorRate: views > 0 ? errorCount / views : 0,
      p50LcpMs: Math.round(lcp * 0.8),
      p75LcpMs: Math.round(lcp),
      p95LcpMs: Math.round(lcp * 1.4),
      p50InpMs: Math.round(inp * 0.8),
      p75InpMs: Math.round(inp),
      p95InpMs: Math.round(inp * 1.5),
      p50Cls: Number((cls * 0.7).toFixed(3)),
      p75Cls: Number(cls.toFixed(3)),
      p95Cls: Number((cls * 1.6).toFixed(3)),
      p50FcpMs: Math.round(fcp * 0.8),
      p75FcpMs: Math.round(fcp),
      p95FcpMs: Math.round(fcp * 1.4),
      p50TtfbMs: Math.round(ttfb * 0.8),
      p75TtfbMs: Math.round(ttfb),
      p95TtfbMs: Math.round(ttfb * 1.5),
    });
  }
  return out;
}

function mockSessionRow(i: number): RumSessionRow {
  const viewCount = Math.round(seeded(i + 20, 1, 12));
  const errorCount = i % 4 === 0 ? Math.round(seeded(i + 21, 1, 5)) : 0;
  return {
    sessionId: `sess_${(1000 + i).toString(36)}${(i * 7919).toString(36)}`,
    userRef: `user_${(i % 137) + 1}`,
    country: MOCK_COUNTRIES[i % MOCK_COUNTRIES.length],
    deviceType: MOCK_DEVICES[i % MOCK_DEVICES.length],
    browser: MOCK_BROWSERS[i % MOCK_BROWSERS.length],
    os: MOCK_OS[i % MOCK_OS.length],
    isBot: false,
    viewCount,
    errorCount,
    durationMs: Math.round(seeded(i + 22, 15000, 900000)),
    startedAt: new Date(Date.now() - i * 137000).toISOString(),
  };
}

function mockSessions(q: RumSessionsQuery): RumPaginated<RumSessionRow> {
  const total = 137;
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  const items: RumSessionRow[] = [];
  for (let i = start; i < Math.min(start + pageSize, total); i++) {
    items.push(mockSessionRow(i));
  }
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

function mockSessionDetail(sessionId: string): RumSessionDetail {
  const base = mockSessionRow(1);
  base.sessionId = sessionId;
  const views: RumViewRow[] = MOCK_PATHS.slice(0, 5).map((p, i) => ({
    viewId: `view_${i}`,
    sessionId,
    urlPath: p,
    lcpMs: Math.round(seeded(i + 30, 1800, 1000)),
    inpMs: Math.round(seeded(i + 31, 120, 120)),
    cls: Number(seeded(i + 32, 0.04, 0.1).toFixed(3)),
    fcpMs: Math.round(seeded(i + 33, 900, 600)),
    ttfbMs: Math.round(seeded(i + 34, 220, 300)),
    loadMs: Math.round(seeded(i + 35, 2400, 1500)),
    interactionCount: Math.round(seeded(i + 36, 2, 20)),
    timestamp: new Date(Date.now() - (5 - i) * 42000).toISOString(),
  }));
  const errors: RumErrorRow[] = [
    {
      errorId: "err_0",
      sessionId,
      viewId: "view_1",
      fingerprint: "a1b2c3d4",
      type: "TypeError",
      message: "Cannot read properties of undefined (reading 'id')",
      stackPreview: "at renderRow (table.js:88)\n  at map (<anonymous>)",
      release: "web@2.4.1",
      count: 1,
      firstSeen: new Date(Date.now() - 200000).toISOString(),
      lastSeen: new Date(Date.now() - 120000).toISOString(),
      timestamp: new Date(Date.now() - 120000).toISOString(),
    },
  ];
  const resources: RumResourceRow[] = MOCK_PATHS.slice(0, 6).map((p, i) => ({
    resourceId: `res_${i}`,
    sessionId,
    viewId: `view_${i % 5}`,
    method: i % 3 === 0 ? "POST" : "GET",
    urlHost: "api.telemetryflow.id",
    urlPath: `/api/v2${p}`,
    statusCode: i % 7 === 0 ? 500 : 200,
    durationMs: Math.round(seeded(i + 40, 80, 900)),
    traceId: `${(i * 99991).toString(16)}`,
    timestamp: new Date(Date.now() - (6 - i) * 30000).toISOString(),
  }));
  return { ...base, views, errors, resources };
}

const MOCK_ERROR_TYPES = [
  "TypeError",
  "ReferenceError",
  "SyntaxError",
  "RangeError",
  "NetworkError",
  "ChunkLoadError",
];
const MOCK_ERROR_MESSAGES = [
  "Cannot read properties of undefined (reading 'id')",
  "x is not defined",
  "Unexpected token '<' in JSON",
  "Maximum call stack size exceeded",
  "Failed to fetch",
  "Loading chunk 42 failed",
];

function mockErrorGroupRow(i: number): RumErrorGroupRow {
  const count = Math.round(seeded(i + 60, 4, 400));
  return {
    fingerprint: `${(i * 2654435761).toString(16).slice(0, 8)}`,
    type: MOCK_ERROR_TYPES[i % MOCK_ERROR_TYPES.length],
    message: MOCK_ERROR_MESSAGES[i % MOCK_ERROR_MESSAGES.length],
    release: `web@2.${(i % 5) + 1}.0`,
    count,
    affectedSessions: Math.max(1, Math.round(count * seeded(i + 61, 0.3, 0.6))),
    firstSeen: new Date(Date.now() - (i + 5) * 3_600_000).toISOString(),
    lastSeen: new Date(Date.now() - i * 120_000).toISOString(),
  };
}

function mockErrorGroups(q: RumErrorsQuery): RumPaginated<RumErrorGroupRow> {
  const total = 42;
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  const items: RumErrorGroupRow[] = [];
  for (let i = start; i < Math.min(start + pageSize, total); i++) {
    items.push(mockErrorGroupRow(i));
  }
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

function mockResourceRow(i: number): RumResourceRow {
  return {
    resourceId: `res_${i}`,
    sessionId: `sess_${(i % 137) + 1}`,
    viewId: `view_${i % 5}`,
    method: i % 3 === 0 ? "POST" : "GET",
    urlHost: ["api.telemetryflow.id", "cdn.telemetryflow.id", "static.telemetryflow.id"][i % 3],
    urlPath: `${MOCK_PATHS[i % MOCK_PATHS.length]}/asset-${i % 9}.js`,
    statusCode: i % 11 === 0 ? 500 : i % 7 === 0 ? 404 : 200,
    durationMs: Math.round(seeded(i + 70, 40, 1400)),
    traceId: `${(i * 99991).toString(16)}`,
    timestamp: new Date(Date.now() - i * 45_000).toISOString(),
  };
}

function mockResources(q: RumResourcesQuery): RumPaginated<RumResourceRow> {
  const total = 96;
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  const items: RumResourceRow[] = [];
  for (let i = start; i < Math.min(start + pageSize, total); i++) {
    items.push(mockResourceRow(i));
  }
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

function mockViewRow(i: number): RumViewRow {
  return {
    viewId: `view_${i}`,
    sessionId: `sess_${(i % 137) + 1}`,
    urlPath: MOCK_PATHS[i % MOCK_PATHS.length],
    lcpMs: Math.round(seeded(i + 80, 1800, 1200)),
    inpMs: Math.round(seeded(i + 81, 120, 160)),
    cls: Number(seeded(i + 82, 0.04, 0.14).toFixed(3)),
    fcpMs: Math.round(seeded(i + 83, 900, 700)),
    ttfbMs: Math.round(seeded(i + 84, 220, 380)),
    loadMs: Math.round(seeded(i + 85, 2400, 1800)),
    interactionCount: Math.round(seeded(i + 86, 2, 24)),
    timestamp: new Date(Date.now() - i * 60_000).toISOString(),
  };
}

function mockViews(q: RumViewsQuery): RumPaginated<RumViewRow> {
  const total = 120;
  const page = q.page ?? 1;
  const pageSize = q.pageSize ?? 20;
  const start = (page - 1) * pageSize;
  const items: RumViewRow[] = [];
  for (let i = start; i < Math.min(start + pageSize, total); i++) {
    items.push(mockViewRow(i));
  }
  return { items, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

function emptyPage<T>(q: { page?: number; pageSize?: number }): RumPaginated<T> {
  return {
    items: [],
    total: 0,
    page: q.page ?? 1,
    pageSize: q.pageSize ?? 20,
    totalPages: 0,
  };
}

async function safeGet<T>(url: string, fallback: T): Promise<T> {
  try {
    const resp = await collectorClient.get<T>(url);
    return (resp?.data ?? fallback) as T;
  } catch {
    return fallback;
  }
}

const EMPTY_OVERVIEW: RumOverview = {
  activeUsers: 0,
  sessions: 0,
  viewsPerSession: 0,
  errorRate: 0,
  apdex: 0,
  p75LcpMs: 0,
  p75InpMs: 0,
  p75Cls: 0,
};

// ── Client ─────────────────────────────────────────────────────────────────────
export const rumApi = {
  async getOverview(w: RumQueryWindow, appId?: string): Promise<RumOverview> {
    if (config.useMock) return mockOverview();
    const params = windowParams(w);
    if (appId) params.append("appId", appId);
    return safeGet<RumOverview>(`${RUM_ENDPOINTS.OVERVIEW}?${params.toString()}`, EMPTY_OVERVIEW);
  },

  /** Real bucketed trends from GET /api/v2/rum/timeseries (mock in mock mode). */
  async getTimeseries(
    w: RumQueryWindow,
    opts?: { intervalSec?: number; appId?: string },
  ): Promise<RumTimeseriesBucket[]> {
    if (config.useMock) return mockTimeseries(w);
    return safeGet<RumTimeseriesBucket[]>(
      `${RUM_ENDPOINTS.TIMESERIES}${timeseriesParams({ ...w, ...opts })}`,
      [],
    );
  },

  async getViews(q: RumViewsQuery): Promise<RumPaginated<RumViewRow>> {
    if (config.useMock) return mockViews(q);
    const params = pageParams(q);
    if (q.sessionId) params.append("sessionId", q.sessionId);
    if (q.urlPath) params.append("urlPath", q.urlPath);
    return safeGet<RumPaginated<RumViewRow>>(
      `${RUM_ENDPOINTS.VIEWS}?${params.toString()}`,
      emptyPage<RumViewRow>(q),
    );
  },

  async getErrors(q: RumErrorsQuery): Promise<RumPaginated<RumErrorGroupRow>> {
    if (config.useMock) return mockErrorGroups(q);
    const params = pageParams(q);
    if (q.release) params.append("release", q.release);
    if (q.type) params.append("type", q.type);
    return safeGet<RumPaginated<RumErrorGroupRow>>(
      `${RUM_ENDPOINTS.ERRORS}?${params.toString()}`,
      emptyPage<RumErrorGroupRow>(q),
    );
  },

  async getResources(q: RumResourcesQuery): Promise<RumPaginated<RumResourceRow>> {
    if (config.useMock) return mockResources(q);
    const params = pageParams(q);
    if (q.sessionId) params.append("sessionId", q.sessionId);
    if (q.viewId) params.append("viewId", q.viewId);
    if (q.statusCode !== undefined) params.append("statusCode", String(q.statusCode));
    return safeGet<RumPaginated<RumResourceRow>>(
      `${RUM_ENDPOINTS.RESOURCES}?${params.toString()}`,
      emptyPage<RumResourceRow>(q),
    );
  },

  async getSessions(q: RumSessionsQuery): Promise<RumPaginated<RumSessionRow>> {
    if (config.useMock) return mockSessions(q);
    const data = await safeGet<RumPaginated<RumSessionRow>>(
      `${RUM_ENDPOINTS.SESSIONS}${sessionsParams(q)}`,
      { items: [], total: 0, page: q.page ?? 1, pageSize: q.pageSize ?? 20, totalPages: 0 },
    );
    return data;
  },

  async getSession(sessionId: string): Promise<RumSessionDetail | null> {
    if (config.useMock) return mockSessionDetail(sessionId);
    return safeGet<RumSessionDetail | null>(
      `${RUM_ENDPOINTS.SESSIONS}/${encodeURIComponent(sessionId)}`,
      null,
    );
  },
};

export default rumApi;
