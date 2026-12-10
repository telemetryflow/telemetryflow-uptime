/**
 * Read-side port for RUM analytics (ClickHouse). All queries are org-scoped by the
 * caller (organization id resolved from the JWT). Implementations must follow the
 * ClickHouse discipline: `${database}.` prefix, `parseDateTime64BestEffort` for datetime
 * boundaries, `now64(3)` (never `now()`), and `simpleJSONExtract*` where applicable.
 *
 * Pure domain contract — returns plain read models, not aggregates.
 */

export interface RumTimeRangeFilter {
  /** ISO-8601 string (inclusive lower bound). */
  from?: string;
  /** ISO-8601 string (inclusive upper bound). */
  to?: string;
  appId?: string;
}

export interface RumPageFilter extends RumTimeRangeFilter {
  page?: number;
  pageSize?: number;
}

export interface RumSessionFilter extends RumPageFilter {
  country?: string;
  deviceType?: string;
  browser?: string;
  hasError?: boolean;
  minDurationMs?: number;
}

export interface RumViewFilter extends RumPageFilter {
  sessionId?: string;
  urlPath?: string;
}

export interface RumErrorFilter extends RumPageFilter {
  release?: string;
  type?: string;
}

export interface RumResourceFilter extends RumPageFilter {
  sessionId?: string;
  viewId?: string;
  statusCode?: number;
}

export interface RumOverview {
  activeUsers: number;
  sessions: number;
  viewsPerSession: number;
  errorRate: number;
  apdex: number;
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

export interface RumSessionDetail extends RumSessionRow {
  views: RumViewRow[];
  errors: RumErrorRow[];
  resources: RumResourceRow[];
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

export interface RumErrorGroupDetail extends RumErrorGroupRow {
  stackPreview: string;
  occurrences: RumErrorRow[];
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

export interface RumPaginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface RumTimeseriesFilter extends RumTimeRangeFilter {
  /** Bucket width in seconds (clamped by the implementation). */
  intervalSec?: number;
}

/**
 * A single time bucket of RUM trends. Timestamps are UTC epoch **milliseconds**
 * (bucket start), the format the frontend charts consume directly. Vitals are
 * percentile aggregates over rum_views; sessions/views/errors are counts over
 * rum_sessions/rum_views/rum_errors merged onto the same bucket grid.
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

export interface IRumQueryRepository {
  getOverview(organizationId: string, filter: RumTimeRangeFilter): Promise<RumOverview>;

  getTimeseries(
    organizationId: string,
    filter: RumTimeseriesFilter,
  ): Promise<RumTimeseriesBucket[]>;

  listSessions(
    organizationId: string,
    filter: RumSessionFilter,
  ): Promise<RumPaginated<RumSessionRow>>;

  getSession(
    organizationId: string,
    sessionId: string,
  ): Promise<RumSessionDetail | null>;

  listViews(
    organizationId: string,
    filter: RumViewFilter,
  ): Promise<RumPaginated<RumViewRow>>;

  listErrors(
    organizationId: string,
    filter: RumErrorFilter,
  ): Promise<RumPaginated<RumErrorGroupRow>>;

  getErrorGroup(
    organizationId: string,
    fingerprint: string,
    filter: RumTimeRangeFilter,
  ): Promise<RumErrorGroupDetail | null>;

  listResources(
    organizationId: string,
    filter: RumResourceFilter,
  ): Promise<RumPaginated<RumResourceRow>>;
}

export const RUM_QUERY_REPOSITORY = Symbol('RUM_QUERY_REPOSITORY');
