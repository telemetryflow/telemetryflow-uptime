import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import type {
  IRumQueryRepository,
  RumTimeRangeFilter,
  RumTimeseriesFilter,
  RumTimeseriesBucket,
  RumSessionFilter,
  RumViewFilter,
  RumErrorFilter,
  RumResourceFilter,
  RumOverview,
  RumSessionRow,
  RumSessionDetail,
  RumViewRow,
  RumErrorRow,
  RumErrorGroupRow,
  RumErrorGroupDetail,
  RumResourceRow,
  RumPaginated,
} from '../../domain';

// APDEX thresholds on LCP (ms): satisfied <= T, tolerating <= 4T.
const APDEX_LCP_SATISFIED_MS = 2500;
const APDEX_LCP_TOLERATING_MS = 4000;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 200;
// Timeseries bucket-width bounds (seconds): 30s .. 1 day. Default 1 hour.
const MIN_INTERVAL_SEC = 30;
const MAX_INTERVAL_SEC = 86_400;
const DEFAULT_INTERVAL_SEC = 3_600;

interface TimeBounds {
  fromExpr: string;
  toExpr: string;
  params: Record<string, unknown>;
}

/**
 * ClickHouse read-side implementation of IRumQueryRepository.
 *
 * Discipline (backend/CLAUDE.md):
 * - Every table reference is `${db}.` prefixed.
 * - Datetime boundaries use parseDateTime64BestEffort({p:String}, 3) — the columns are
 *   DateTime64(3) and the frontend sends ISO-8601 strings.
 * - Default windows use now64(3) (never now(), which prunes all parts to 0 rows).
 * - All filter values are bound via query_params (no string interpolation of inputs).
 * - Org scoping is mandatory on every query (organization_id from the JWT-resolved caller).
 */
@Injectable()
export class RumQueryRepository implements IRumQueryRepository {
  private readonly logger = new Logger(RumQueryRepository.name);
  private readonly db = process.env.CLICKHOUSE_DB || 'telemetryflow_db';

  constructor(private readonly clickhouse: ClickHouseService) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  /** Build the datetime bound expressions + params for a time column. */
  private timeBounds(
    column: string,
    filter: RumTimeRangeFilter,
  ): TimeBounds {
    const params: Record<string, unknown> = {};
    let fromExpr: string;
    let toExpr: string;

    if (filter.from) {
      params.fromTime = filter.from;
      fromExpr = `${column} >= parseDateTime64BestEffort({fromTime:String}, 3)`;
    } else {
      fromExpr = `${column} >= now64(3) - INTERVAL 24 HOUR`;
    }

    if (filter.to) {
      params.toTime = filter.to;
      toExpr = `${column} <= parseDateTime64BestEffort({toTime:String}, 3)`;
    } else {
      toExpr = `${column} <= now64(3)`;
    }

    return { fromExpr, toExpr, params };
  }

  private clampPage(page?: number, pageSize?: number): { page: number; size: number; offset: number } {
    const p = page && page > 0 ? Math.floor(page) : 1;
    const s = Math.min(
      pageSize && pageSize > 0 ? Math.floor(pageSize) : DEFAULT_PAGE_SIZE,
      MAX_PAGE_SIZE,
    );
    return { page: p, size: s, offset: (p - 1) * s };
  }

  private async queryRows<T>(
    query: string,
    query_params: Record<string, unknown>,
  ): Promise<T[]> {
    const result = await this.client.query({
      query,
      query_params,
      format: 'JSONEachRow',
    });
    return result.json<T>();
  }

  async getOverview(
    organizationId: string,
    filter: RumTimeRangeFilter,
  ): Promise<RumOverview> {
    const appFilter = filter.appId ? 'AND app_id = {appId:String}' : '';

    // Session-level aggregates.
    const sessBounds = this.timeBounds('started_at', filter);
    const sessionQuery = `
      SELECT
        uniqExact(session_id) AS sessions,
        uniqExactIf(user_ref, user_ref != '') AS active_users,
        sum(view_count) AS total_views,
        countIf(error_count > 0) AS sessions_with_error
      FROM ${this.db}.rum_sessions
      WHERE organization_id = {organizationId:String}
        ${appFilter}
        AND ${sessBounds.fromExpr}
        AND ${sessBounds.toExpr}
    `;

    // View-level vitals + APDEX (on LCP).
    const viewBounds = this.timeBounds('timestamp', filter);
    const viewQuery = `
      SELECT
        quantile(0.75)(lcp_ms) AS p75_lcp,
        quantile(0.75)(inp_ms) AS p75_inp,
        quantile(0.75)(cls) AS p75_cls,
        count() AS total_views,
        countIf(lcp_ms > 0 AND lcp_ms <= {satisfied:UInt32}) AS satisfied,
        countIf(lcp_ms > {satisfied:UInt32} AND lcp_ms <= {tolerating:UInt32}) AS tolerating
      FROM ${this.db}.rum_views
      WHERE organization_id = {organizationId:String}
        ${appFilter}
        AND ${viewBounds.fromExpr}
        AND ${viewBounds.toExpr}
    `;

    const appParam = filter.appId ? { appId: filter.appId } : {};
    const sessParams = { organizationId, ...appParam, ...sessBounds.params };
    const viewParams = {
      organizationId,
      ...appParam,
      satisfied: APDEX_LCP_SATISFIED_MS,
      tolerating: APDEX_LCP_TOLERATING_MS,
      ...viewBounds.params,
    };

    const [sessRows, viewRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(sessionQuery, sessParams),
      this.queryRows<Record<string, unknown>>(viewQuery, viewParams),
    ]);

    const s = sessRows[0] ?? {};
    const v = viewRows[0] ?? {};

    const sessions = Number(s.sessions ?? 0);
    const totalViews = Number(s.total_views ?? 0);
    const sessionsWithError = Number(s.sessions_with_error ?? 0);
    const apdexViews = Number(v.total_views ?? 0);
    const satisfied = Number(v.satisfied ?? 0);
    const tolerating = Number(v.tolerating ?? 0);

    return {
      activeUsers: Number(s.active_users ?? 0),
      sessions,
      viewsPerSession: sessions > 0 ? totalViews / sessions : 0,
      errorRate: sessions > 0 ? sessionsWithError / sessions : 0,
      apdex: apdexViews > 0 ? (satisfied + tolerating / 2) / apdexViews : 0,
      p75LcpMs: Number(v.p75_lcp ?? 0),
      p75InpMs: Number(v.p75_inp ?? 0),
      p75Cls: Number(v.p75_cls ?? 0),
    };
  }

  async getTimeseries(
    organizationId: string,
    filter: RumTimeseriesFilter,
  ): Promise<RumTimeseriesBucket[]> {
    const intervalSec = Math.min(
      MAX_INTERVAL_SEC,
      Math.max(
        MIN_INTERVAL_SEC,
        filter.intervalSec && filter.intervalSec > 0
          ? Math.floor(filter.intervalSec)
          : DEFAULT_INTERVAL_SEC,
      ),
    );
    const appFilter = filter.appId ? 'AND app_id = {appId:String}' : '';
    const appParam = filter.appId ? { appId: filter.appId } : {};

    // Sessions bucketed on started_at.
    const sessBounds = this.timeBounds('started_at', filter);
    const sessionsQuery = `
      SELECT
        toUnixTimestamp(toStartOfInterval(started_at, INTERVAL {intervalSec:UInt32} SECOND)) * 1000 AS ts,
        uniqExact(session_id) AS sessions
      FROM ${this.db}.rum_sessions
      WHERE organization_id = {organizationId:String}
        ${appFilter}
        AND ${sessBounds.fromExpr}
        AND ${sessBounds.toExpr}
      GROUP BY ts
      ORDER BY ts ASC
    `;

    // Views + Web Vitals percentiles bucketed on timestamp.
    const viewBounds = this.timeBounds('timestamp', filter);
    const viewsQuery = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL {intervalSec:UInt32} SECOND)) * 1000 AS ts,
        count() AS views,
        quantile(0.50)(lcp_ms) AS p50_lcp,
        quantile(0.75)(lcp_ms) AS p75_lcp,
        quantile(0.95)(lcp_ms) AS p95_lcp,
        quantile(0.50)(inp_ms) AS p50_inp,
        quantile(0.75)(inp_ms) AS p75_inp,
        quantile(0.95)(inp_ms) AS p95_inp,
        quantile(0.50)(cls) AS p50_cls,
        quantile(0.75)(cls) AS p75_cls,
        quantile(0.95)(cls) AS p95_cls,
        quantile(0.50)(fcp_ms) AS p50_fcp,
        quantile(0.75)(fcp_ms) AS p75_fcp,
        quantile(0.95)(fcp_ms) AS p95_fcp,
        quantile(0.50)(ttfb_ms) AS p50_ttfb,
        quantile(0.75)(ttfb_ms) AS p75_ttfb,
        quantile(0.95)(ttfb_ms) AS p95_ttfb
      FROM ${this.db}.rum_views
      WHERE organization_id = {organizationId:String}
        ${appFilter}
        AND ${viewBounds.fromExpr}
        AND ${viewBounds.toExpr}
      GROUP BY ts
      ORDER BY ts ASC
    `;

    // JS errors bucketed on timestamp.
    const errBounds = this.timeBounds('timestamp', filter);
    const errorsQuery = `
      SELECT
        toUnixTimestamp(toStartOfInterval(timestamp, INTERVAL {intervalSec:UInt32} SECOND)) * 1000 AS ts,
        sum(count) AS errors
      FROM ${this.db}.rum_errors
      WHERE organization_id = {organizationId:String}
        ${appFilter}
        AND ${errBounds.fromExpr}
        AND ${errBounds.toExpr}
      GROUP BY ts
      ORDER BY ts ASC
    `;

    const base = { organizationId, ...appParam, intervalSec };
    const [sessRows, viewRows, errRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(sessionsQuery, { ...base, ...sessBounds.params }),
      this.queryRows<Record<string, unknown>>(viewsQuery, { ...base, ...viewBounds.params }),
      this.queryRows<Record<string, unknown>>(errorsQuery, { ...base, ...errBounds.params }),
    ]);

    // Merge the three grids by bucket ts.
    const buckets = new Map<number, RumTimeseriesBucket>();
    const ensure = (tsRaw: unknown): RumTimeseriesBucket => {
      const ts = Number(tsRaw ?? 0);
      let b = buckets.get(ts);
      if (!b) {
        b = {
          ts,
          sessions: 0,
          views: 0,
          errorCount: 0,
          errorRate: 0,
          p50LcpMs: 0,
          p75LcpMs: 0,
          p95LcpMs: 0,
          p50InpMs: 0,
          p75InpMs: 0,
          p95InpMs: 0,
          p50Cls: 0,
          p75Cls: 0,
          p95Cls: 0,
          p50FcpMs: 0,
          p75FcpMs: 0,
          p95FcpMs: 0,
          p50TtfbMs: 0,
          p75TtfbMs: 0,
          p95TtfbMs: 0,
        };
        buckets.set(ts, b);
      }
      return b;
    };

    for (const r of sessRows) {
      ensure(r.ts).sessions = Number(r.sessions ?? 0);
    }
    for (const r of viewRows) {
      const b = ensure(r.ts);
      b.views = Number(r.views ?? 0);
      b.p50LcpMs = Number(r.p50_lcp ?? 0);
      b.p75LcpMs = Number(r.p75_lcp ?? 0);
      b.p95LcpMs = Number(r.p95_lcp ?? 0);
      b.p50InpMs = Number(r.p50_inp ?? 0);
      b.p75InpMs = Number(r.p75_inp ?? 0);
      b.p95InpMs = Number(r.p95_inp ?? 0);
      b.p50Cls = Number(r.p50_cls ?? 0);
      b.p75Cls = Number(r.p75_cls ?? 0);
      b.p95Cls = Number(r.p95_cls ?? 0);
      b.p50FcpMs = Number(r.p50_fcp ?? 0);
      b.p75FcpMs = Number(r.p75_fcp ?? 0);
      b.p95FcpMs = Number(r.p95_fcp ?? 0);
      b.p50TtfbMs = Number(r.p50_ttfb ?? 0);
      b.p75TtfbMs = Number(r.p75_ttfb ?? 0);
      b.p95TtfbMs = Number(r.p95_ttfb ?? 0);
    }
    for (const r of errRows) {
      ensure(r.ts).errorCount = Number(r.errors ?? 0);
    }

    return Array.from(buckets.values())
      .sort((a, b) => a.ts - b.ts)
      .map((b) => ({
        ...b,
        errorRate: b.views > 0 ? b.errorCount / b.views : 0,
      }));
  }

  async listSessions(
    organizationId: string,
    filter: RumSessionFilter,
  ): Promise<RumPaginated<RumSessionRow>> {
    const { page, size, offset } = this.clampPage(filter.page, filter.pageSize);
    const bounds = this.timeBounds('started_at', filter);

    const clauses: string[] = [
      'organization_id = {organizationId:String}',
      bounds.fromExpr,
      bounds.toExpr,
    ];
    const params: Record<string, unknown> = { organizationId, ...bounds.params };

    if (filter.appId) {
      clauses.push('app_id = {appId:String}');
      params.appId = filter.appId;
    }
    if (filter.country) {
      clauses.push('country = {country:String}');
      params.country = filter.country;
    }
    if (filter.deviceType) {
      clauses.push('device_type = {deviceType:String}');
      params.deviceType = filter.deviceType;
    }
    if (filter.browser) {
      clauses.push('browser = {browser:String}');
      params.browser = filter.browser;
    }
    if (filter.hasError !== undefined) {
      clauses.push(filter.hasError ? 'error_count > 0' : 'error_count = 0');
    }
    if (filter.minDurationMs !== undefined) {
      clauses.push('duration_ms >= {minDurationMs:UInt32}');
      params.minDurationMs = filter.minDurationMs;
    }

    const where = clauses.join(' AND ');

    const dataQuery = `
      SELECT session_id, user_ref, country, device_type, browser, os, is_bot,
             view_count, error_count, duration_ms, started_at
      FROM ${this.db}.rum_sessions
      WHERE ${where}
      ORDER BY started_at DESC
      LIMIT {limit:UInt32} OFFSET {offset:UInt32}
    `;
    const countQuery = `
      SELECT count() AS total FROM ${this.db}.rum_sessions WHERE ${where}
    `;

    const [rows, countRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(dataQuery, {
        ...params,
        limit: size,
        offset,
      }),
      this.queryRows<{ total: number }>(countQuery, params),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    return {
      items: rows.map((r) => this.toSessionRow(r)),
      total,
      page,
      pageSize: size,
      totalPages: Math.ceil(total / size),
    };
  }

  async getSession(
    organizationId: string,
    sessionId: string,
  ): Promise<RumSessionDetail | null> {
    const baseParams = { organizationId, sessionId };

    const sessionRows = await this.queryRows<Record<string, unknown>>(
      `
      SELECT session_id, user_ref, country, device_type, browser, os, is_bot,
             view_count, error_count, duration_ms, started_at
      FROM ${this.db}.rum_sessions
      WHERE organization_id = {organizationId:String}
        AND session_id = {sessionId:String}
      LIMIT 1
      `,
      baseParams,
    );

    if (!sessionRows[0]) {
      return null;
    }

    const [viewRows, errorRows, resourceRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(
        `
        SELECT view_id, session_id, url_path, lcp_ms, inp_ms, cls, fcp_ms, ttfb_ms,
               load_ms, interaction_count, timestamp
        FROM ${this.db}.rum_views
        WHERE organization_id = {organizationId:String} AND session_id = {sessionId:String}
        ORDER BY timestamp ASC
        LIMIT 500
        `,
        baseParams,
      ),
      this.queryRows<Record<string, unknown>>(
        `
        SELECT error_id, session_id, view_id, fingerprint, type, message, stack_preview,
               release, count, toString(first_seen) AS first_seen,
               toString(last_seen) AS last_seen, timestamp
        FROM ${this.db}.rum_errors
        WHERE organization_id = {organizationId:String} AND session_id = {sessionId:String}
        ORDER BY timestamp ASC
        LIMIT 500
        `,
        baseParams,
      ),
      this.queryRows<Record<string, unknown>>(
        `
        SELECT resource_id, session_id, view_id, method, url_host, url_path, status_code,
               duration_ms, trace_id, timestamp
        FROM ${this.db}.rum_resources
        WHERE organization_id = {organizationId:String} AND session_id = {sessionId:String}
        ORDER BY timestamp ASC
        LIMIT 500
        `,
        baseParams,
      ),
    ]);

    return {
      ...this.toSessionRow(sessionRows[0]),
      views: viewRows.map((r) => this.toViewRow(r)),
      errors: errorRows.map((r) => this.toErrorRow(r)),
      resources: resourceRows.map((r) => this.toResourceRow(r)),
    };
  }

  async listViews(
    organizationId: string,
    filter: RumViewFilter,
  ): Promise<RumPaginated<RumViewRow>> {
    const { page, size, offset } = this.clampPage(filter.page, filter.pageSize);
    const bounds = this.timeBounds('timestamp', filter);

    const clauses: string[] = [
      'organization_id = {organizationId:String}',
      bounds.fromExpr,
      bounds.toExpr,
    ];
    const params: Record<string, unknown> = { organizationId, ...bounds.params };

    if (filter.appId) {
      clauses.push('app_id = {appId:String}');
      params.appId = filter.appId;
    }
    if (filter.sessionId) {
      clauses.push('session_id = {sessionId:String}');
      params.sessionId = filter.sessionId;
    }
    if (filter.urlPath) {
      clauses.push('url_path = {urlPath:String}');
      params.urlPath = filter.urlPath;
    }

    const where = clauses.join(' AND ');

    const [rows, countRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(
        `
        SELECT view_id, session_id, url_path, lcp_ms, inp_ms, cls, fcp_ms, ttfb_ms,
               load_ms, interaction_count, timestamp
        FROM ${this.db}.rum_views
        WHERE ${where}
        ORDER BY timestamp DESC
        LIMIT {limit:UInt32} OFFSET {offset:UInt32}
        `,
        { ...params, limit: size, offset },
      ),
      this.queryRows<{ total: number }>(
        `SELECT count() AS total FROM ${this.db}.rum_views WHERE ${where}`,
        params,
      ),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    return {
      items: rows.map((r) => this.toViewRow(r)),
      total,
      page,
      pageSize: size,
      totalPages: Math.ceil(total / size),
    };
  }

  async listErrors(
    organizationId: string,
    filter: RumErrorFilter,
  ): Promise<RumPaginated<RumErrorGroupRow>> {
    const { page, size, offset } = this.clampPage(filter.page, filter.pageSize);
    const bounds = this.timeBounds('timestamp', filter);

    const clauses: string[] = [
      'organization_id = {organizationId:String}',
      bounds.fromExpr,
      bounds.toExpr,
    ];
    const params: Record<string, unknown> = { organizationId, ...bounds.params };

    if (filter.appId) {
      clauses.push('app_id = {appId:String}');
      params.appId = filter.appId;
    }
    if (filter.release) {
      clauses.push('release = {release:String}');
      params.release = filter.release;
    }
    if (filter.type) {
      clauses.push('type = {type:String}');
      params.type = filter.type;
    }

    const where = clauses.join(' AND ');

    const [rows, countRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(
        `
        SELECT
          fingerprint,
          argMax(type, timestamp) AS type,
          argMax(message, timestamp) AS message,
          argMax(release, timestamp) AS release,
          sum(count) AS total_count,
          uniqExact(session_id) AS affected_sessions,
          toString(min(first_seen)) AS first_seen,
          toString(max(last_seen)) AS last_seen
        FROM ${this.db}.rum_errors
        WHERE ${where}
        GROUP BY fingerprint
        ORDER BY total_count DESC
        LIMIT {limit:UInt32} OFFSET {offset:UInt32}
        `,
        { ...params, limit: size, offset },
      ),
      this.queryRows<{ total: number }>(
        `
        SELECT uniqExact(fingerprint) AS total
        FROM ${this.db}.rum_errors
        WHERE ${where}
        `,
        params,
      ),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    return {
      items: rows.map((r) => this.toErrorGroupRow(r)),
      total,
      page,
      pageSize: size,
      totalPages: Math.ceil(total / size),
    };
  }

  async getErrorGroup(
    organizationId: string,
    fingerprint: string,
    filter: RumTimeRangeFilter,
  ): Promise<RumErrorGroupDetail | null> {
    const bounds = this.timeBounds('timestamp', filter);
    const appFilter = filter.appId ? 'AND app_id = {appId:String}' : '';
    const params: Record<string, unknown> = {
      organizationId,
      fingerprint,
      ...(filter.appId ? { appId: filter.appId } : {}),
      ...bounds.params,
    };

    const groupRows = await this.queryRows<Record<string, unknown>>(
      `
      SELECT
        fingerprint,
        argMax(type, timestamp) AS type,
        argMax(message, timestamp) AS message,
        argMax(release, timestamp) AS release,
        argMax(stack_preview, timestamp) AS stack_preview,
        sum(count) AS total_count,
        uniqExact(session_id) AS affected_sessions,
        toString(min(first_seen)) AS first_seen,
        toString(max(last_seen)) AS last_seen
      FROM ${this.db}.rum_errors
      WHERE organization_id = {organizationId:String}
        AND fingerprint = {fingerprint:String}
        ${appFilter}
        AND ${bounds.fromExpr}
        AND ${bounds.toExpr}
      GROUP BY fingerprint
      LIMIT 1
      `,
      params,
    );

    if (!groupRows[0]) {
      return null;
    }

    const occurrences = await this.queryRows<Record<string, unknown>>(
      `
      SELECT error_id, session_id, view_id, fingerprint, type, message, stack_preview,
             release, count, toString(first_seen) AS first_seen,
             toString(last_seen) AS last_seen, timestamp
      FROM ${this.db}.rum_errors
      WHERE organization_id = {organizationId:String}
        AND fingerprint = {fingerprint:String}
        ${appFilter}
        AND ${bounds.fromExpr}
        AND ${bounds.toExpr}
      ORDER BY timestamp DESC
      LIMIT 100
      `,
      params,
    );

    const g = groupRows[0];
    return {
      ...this.toErrorGroupRow(g),
      stackPreview: String(g.stack_preview ?? ''),
      occurrences: occurrences.map((r) => this.toErrorRow(r)),
    };
  }

  async listResources(
    organizationId: string,
    filter: RumResourceFilter,
  ): Promise<RumPaginated<RumResourceRow>> {
    const { page, size, offset } = this.clampPage(filter.page, filter.pageSize);
    const bounds = this.timeBounds('timestamp', filter);

    const clauses: string[] = [
      'organization_id = {organizationId:String}',
      bounds.fromExpr,
      bounds.toExpr,
    ];
    const params: Record<string, unknown> = { organizationId, ...bounds.params };

    if (filter.appId) {
      clauses.push('app_id = {appId:String}');
      params.appId = filter.appId;
    }
    if (filter.sessionId) {
      clauses.push('session_id = {sessionId:String}');
      params.sessionId = filter.sessionId;
    }
    if (filter.viewId) {
      clauses.push('view_id = {viewId:String}');
      params.viewId = filter.viewId;
    }
    if (filter.statusCode !== undefined) {
      clauses.push('status_code = {statusCode:UInt16}');
      params.statusCode = filter.statusCode;
    }

    const where = clauses.join(' AND ');

    const [rows, countRows] = await Promise.all([
      this.queryRows<Record<string, unknown>>(
        `
        SELECT resource_id, session_id, view_id, method, url_host, url_path, status_code,
               duration_ms, trace_id, timestamp
        FROM ${this.db}.rum_resources
        WHERE ${where}
        ORDER BY timestamp DESC
        LIMIT {limit:UInt32} OFFSET {offset:UInt32}
        `,
        { ...params, limit: size, offset },
      ),
      this.queryRows<{ total: number }>(
        `SELECT count() AS total FROM ${this.db}.rum_resources WHERE ${where}`,
        params,
      ),
    ]);

    const total = Number(countRows[0]?.total ?? 0);
    return {
      items: rows.map((r) => this.toResourceRow(r)),
      total,
      page,
      pageSize: size,
      totalPages: Math.ceil(total / size),
    };
  }

  // ---- row mappers ----

  private toSessionRow(r: Record<string, unknown>): RumSessionRow {
    return {
      sessionId: String(r.session_id ?? ''),
      userRef: String(r.user_ref ?? ''),
      country: String(r.country ?? ''),
      deviceType: String(r.device_type ?? ''),
      browser: String(r.browser ?? ''),
      os: String(r.os ?? ''),
      isBot: Number(r.is_bot ?? 0) === 1,
      viewCount: Number(r.view_count ?? 0),
      errorCount: Number(r.error_count ?? 0),
      durationMs: Number(r.duration_ms ?? 0),
      startedAt: String(r.started_at ?? ''),
    };
  }

  private toViewRow(r: Record<string, unknown>): RumViewRow {
    return {
      viewId: String(r.view_id ?? ''),
      sessionId: String(r.session_id ?? ''),
      urlPath: String(r.url_path ?? ''),
      lcpMs: Number(r.lcp_ms ?? 0),
      inpMs: Number(r.inp_ms ?? 0),
      cls: Number(r.cls ?? 0),
      fcpMs: Number(r.fcp_ms ?? 0),
      ttfbMs: Number(r.ttfb_ms ?? 0),
      loadMs: Number(r.load_ms ?? 0),
      interactionCount: Number(r.interaction_count ?? 0),
      timestamp: String(r.timestamp ?? ''),
    };
  }

  private toErrorRow(r: Record<string, unknown>): RumErrorRow {
    return {
      errorId: String(r.error_id ?? ''),
      sessionId: String(r.session_id ?? ''),
      viewId: String(r.view_id ?? ''),
      fingerprint: String(r.fingerprint ?? ''),
      type: String(r.type ?? ''),
      message: String(r.message ?? ''),
      stackPreview: String(r.stack_preview ?? ''),
      release: String(r.release ?? ''),
      count: Number(r.count ?? 0),
      firstSeen: String(r.first_seen ?? ''),
      lastSeen: String(r.last_seen ?? ''),
      timestamp: String(r.timestamp ?? ''),
    };
  }

  private toErrorGroupRow(r: Record<string, unknown>): RumErrorGroupRow {
    return {
      fingerprint: String(r.fingerprint ?? ''),
      type: String(r.type ?? ''),
      message: String(r.message ?? ''),
      release: String(r.release ?? ''),
      count: Number(r.total_count ?? 0),
      affectedSessions: Number(r.affected_sessions ?? 0),
      firstSeen: String(r.first_seen ?? ''),
      lastSeen: String(r.last_seen ?? ''),
    };
  }

  private toResourceRow(r: Record<string, unknown>): RumResourceRow {
    return {
      resourceId: String(r.resource_id ?? ''),
      sessionId: String(r.session_id ?? ''),
      viewId: String(r.view_id ?? ''),
      method: String(r.method ?? ''),
      urlHost: String(r.url_host ?? ''),
      urlPath: String(r.url_path ?? ''),
      statusCode: Number(r.status_code ?? 0),
      durationMs: Number(r.duration_ms ?? 0),
      traceId: String(r.trace_id ?? ''),
      timestamp: String(r.timestamp ?? ''),
    };
  }
}
