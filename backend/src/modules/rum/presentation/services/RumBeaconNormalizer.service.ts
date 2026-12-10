import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

/** Row shapes mirror the ClickHouse rum_* tables (1726000000003-CreateRumTables). */
export interface RumSessionRowInsert {
  session_id: string;
  organization_id: string;
  app_id: string;
  user_ref: string;
  country: string;
  device_type: string;
  browser: string;
  os: string;
  is_bot: number;
  view_count: number;
  error_count: number;
  duration_ms: number;
  started_at: string;
}

export interface RumViewRowInsert {
  view_id: string;
  session_id: string;
  organization_id: string;
  app_id: string;
  url_path: string;
  lcp_ms: number;
  inp_ms: number;
  cls: number;
  fcp_ms: number;
  ttfb_ms: number;
  load_ms: number;
  interaction_count: number;
  timestamp: string;
}

export interface RumErrorRowInsert {
  error_id: string;
  session_id: string;
  view_id: string;
  organization_id: string;
  app_id: string;
  fingerprint: string;
  type: string;
  message: string;
  stack_preview: string;
  release: string;
  count: number;
  first_seen: string;
  last_seen: string;
  timestamp: string;
}

export interface RumResourceRowInsert {
  resource_id: string;
  session_id: string;
  view_id: string;
  organization_id: string;
  app_id: string;
  method: string;
  url_host: string;
  url_path: string;
  status_code: number;
  duration_ms: number;
  trace_id: string;
  timestamp: string;
}

export interface RumNormalizedRows {
  sessions: RumSessionRowInsert[];
  views: RumViewRowInsert[];
  errors: RumErrorRowInsert[];
  resources: RumResourceRowInsert[];
  dropped: number;
}

export interface RumNormalizeContext {
  organizationId: string;
  appId: string;
  samplingRate: number;
}

const MESSAGE_MAX = 2048;
const STACK_MAX = 8192;
const URL_PATH_MAX = 1024;
const DEFAULT_MAX_SPAN_BYTES = 262144; // 256 KB (RUM_MAX_SPAN_BYTES)
const SAMPLE_BUCKETS = 10000;

/**
 * RumBeaconNormalizer — turns UNTRUSTED browser-shipped OTLP/JSON into typed
 * rum_* rows. Never throws (best-effort; a malformed span is dropped, not fatal).
 *
 * Security posture (Audy):
 * - organization_id / app_id ALWAYS come from the resolved app context, never the
 *   payload — any client-supplied ids in the OTLP body are ignored.
 * - Per-span payload cap (RUM_MAX_SPAN_BYTES, default 256 KB); oversized spans dropped.
 * - URL query strings + fragments are scrubbed (PII in query params never stored).
 * - Free-text message / stack previews are truncated to bounded lengths.
 * - Head-sampling is deterministic per session so a kept session keeps all its events.
 */
@Injectable()
export class RumBeaconNormalizer {
  private readonly logger = new Logger(RumBeaconNormalizer.name);
  private readonly maxSpanBytes = this.resolveMaxSpanBytes();

  /** Normalize an OTLP/JSON trace export ({ resourceSpans: [...] }). */
  normalizeTraces(body: unknown, ctx: RumNormalizeContext): RumNormalizedRows {
    const out = this.emptyRows();
    const resourceSpans = this.asArray(
      (body as Record<string, unknown>)?.resourceSpans ??
        (body as Record<string, unknown>)?.resource_spans,
    );

    // Session accumulators keyed by session_id.
    const sessions = new Map<string, RumSessionRowInsert>();

    for (const rs of resourceSpans) {
      const resource = (rs as Record<string, unknown>)?.resource;
      const resAttrs = this.flattenAttributes(
        (resource as Record<string, unknown>)?.attributes,
      );
      const sessionId = this.pick(resAttrs, ['session.id', 'rum.session_id', 'session_id']);
      if (!sessionId) {
        continue; // no session → cannot attribute; drop
      }
      if (!this.keepSession(sessionId, ctx.samplingRate)) {
        continue; // head-sampled out
      }

      const scopeSpans = this.asArray(
        (rs as Record<string, unknown>)?.scopeSpans ??
          (rs as Record<string, unknown>)?.scope_spans,
      );

      for (const ss of scopeSpans) {
        const spans = this.asArray((ss as Record<string, unknown>)?.spans);
        for (const span of spans) {
          if (this.exceedsCap(span)) {
            out.dropped++;
            continue;
          }
          this.processSpan(span as Record<string, unknown>, resAttrs, sessionId, ctx, out, sessions);
        }
      }
    }

    out.sessions = [...sessions.values()];
    return out;
  }

  /**
   * Normalize an OTLP/JSON metrics export ({ resourceMetrics: [...] }). Web-vitals
   * metrics (lcp/inp/cls/fcp/ttfb) are folded into rum_views rows keyed by
   * (session, url_path). Sessions are synthesized so the view rows are queryable.
   */
  normalizeMetrics(body: unknown, ctx: RumNormalizeContext): RumNormalizedRows {
    const out = this.emptyRows();
    const resourceMetrics = this.asArray(
      (body as Record<string, unknown>)?.resourceMetrics ??
        (body as Record<string, unknown>)?.resource_metrics,
    );

    const sessions = new Map<string, RumSessionRowInsert>();
    const viewsByKey = new Map<string, RumViewRowInsert>();

    for (const rm of resourceMetrics) {
      const resource = (rm as Record<string, unknown>)?.resource;
      const resAttrs = this.flattenAttributes(
        (resource as Record<string, unknown>)?.attributes,
      );
      const sessionId = this.pick(resAttrs, ['session.id', 'rum.session_id', 'session_id']);
      if (!sessionId || !this.keepSession(sessionId, ctx.samplingRate)) {
        continue;
      }

      const scopeMetrics = this.asArray(
        (rm as Record<string, unknown>)?.scopeMetrics ??
          (rm as Record<string, unknown>)?.scope_metrics,
      );
      for (const sm of scopeMetrics) {
        const metrics = this.asArray((sm as Record<string, unknown>)?.metrics);
        for (const metric of metrics) {
          if (this.exceedsCap(metric)) {
            out.dropped++;
            continue;
          }
          this.processVitalMetric(
            metric as Record<string, unknown>,
            resAttrs,
            sessionId,
            ctx,
            viewsByKey,
            sessions,
          );
        }
      }
    }

    out.views = [...viewsByKey.values()];
    out.sessions = [...sessions.values()];
    return out;
  }

  // ── span processing ──────────────────────────────────────────────────────

  private processSpan(
    span: Record<string, unknown>,
    resAttrs: Record<string, string>,
    sessionId: string,
    ctx: RumNormalizeContext,
    out: RumNormalizedRows,
    sessions: Map<string, RumSessionRowInsert>,
  ): void {
    const spanAttrs = this.flattenAttributes(span.attributes);
    const startNano = span.startTimeUnixNano ?? span.start_time_unix_nano;
    const endNano = span.endTimeUnixNano ?? span.end_time_unix_nano;
    const ts = this.nanoToCh(startNano);
    const durationMs = this.durationMs(startNano, endNano);
    const session = this.ensureSession(sessions, sessionId, ctx, resAttrs, ts);

    const events = this.asArray(span.events);
    const exceptionEvents = events.filter(
      (e) => this.strOf((e as Record<string, unknown>)?.name) === 'exception',
    );

    const eventType =
      this.pick(spanAttrs, ['rum.event.type', 'rum.type']) ||
      (exceptionEvents.length > 0 ? 'error' : '');

    if (exceptionEvents.length > 0 && eventType !== 'view' && eventType !== 'resource') {
      for (const ev of exceptionEvents) {
        const evAttrs = this.flattenAttributes(
          (ev as Record<string, unknown>)?.attributes,
        );
        out.errors.push(this.buildError(evAttrs, spanAttrs, sessionId, ctx, ts));
        session.error_count += 1;
      }
      return;
    }

    const isResource =
      eventType === 'resource' ||
      this.hasAny(spanAttrs, [
        'http.request.method',
        'http.method',
        'url.full',
        'http.url',
      ]);

    if (isResource) {
      out.resources.push(
        this.buildResource(span, spanAttrs, sessionId, ctx, ts, durationMs),
      );
      return;
    }

    // Default: a page view / route change.
    out.views.push(this.buildView(spanAttrs, sessionId, ctx, ts, durationMs));
    session.view_count += 1;
  }

  private processVitalMetric(
    metric: Record<string, unknown>,
    resAttrs: Record<string, string>,
    sessionId: string,
    ctx: RumNormalizeContext,
    viewsByKey: Map<string, RumViewRowInsert>,
    sessions: Map<string, RumSessionRowInsert>,
  ): void {
    const name = this.strOf(metric.name).toLowerCase();
    const vital = this.vitalKey(name);
    if (!vital) return;

    const dataPoints = this.asArray(
      (metric.gauge as Record<string, unknown>)?.dataPoints ??
        (metric.gauge as Record<string, unknown>)?.data_points ??
        (metric.sum as Record<string, unknown>)?.dataPoints ??
        (metric.sum as Record<string, unknown>)?.data_points,
    );

    for (const dp of dataPoints) {
      const dpAttrs = this.flattenAttributes((dp as Record<string, unknown>)?.attributes);
      const urlPath = this.scrubPath(
        this.pick({ ...resAttrs, ...dpAttrs }, ['url.path', 'http.url', 'url.full', 'page.url']),
      );
      const tsNano =
        (dp as Record<string, unknown>)?.timeUnixNano ??
        (dp as Record<string, unknown>)?.time_unix_nano;
      const ts = this.nanoToCh(tsNano);
      const value = this.numOf(
        (dp as Record<string, unknown>)?.asDouble ??
          (dp as Record<string, unknown>)?.as_double ??
          (dp as Record<string, unknown>)?.asInt ??
          (dp as Record<string, unknown>)?.as_int,
      );

      const key = `${sessionId}::${urlPath}`;
      let view = viewsByKey.get(key);
      if (!view) {
        view = this.buildView({ 'url.path': urlPath }, sessionId, ctx, ts, 0);
        viewsByKey.set(key, view);
      }
      (view as unknown as Record<string, number>)[vital] = value;
      this.ensureSession(sessions, sessionId, ctx, resAttrs, ts);
    }
  }

  // ── row builders ─────────────────────────────────────────────────────────

  private ensureSession(
    sessions: Map<string, RumSessionRowInsert>,
    sessionId: string,
    ctx: RumNormalizeContext,
    resAttrs: Record<string, string>,
    ts: string,
  ): RumSessionRowInsert {
    let session = sessions.get(sessionId);
    if (!session) {
      session = {
        session_id: sessionId,
        organization_id: ctx.organizationId,
        app_id: ctx.appId,
        user_ref: this.pick(resAttrs, ['enduser.id', 'user.id', 'rum.user_ref']) || '',
        country: this.pick(resAttrs, ['geo.country', 'geo.country_name', 'client.country']) || '',
        device_type: this.pick(resAttrs, ['device.type', 'rum.device_type']) || '',
        browser: this.pick(resAttrs, ['browser.name', 'user_agent.name']) || '',
        os: this.pick(resAttrs, ['os.name', 'os.type']) || '',
        is_bot: 0,
        view_count: 0,
        error_count: 0,
        duration_ms: 0,
        started_at: ts,
      };
      sessions.set(sessionId, session);
    }
    // started_at = earliest timestamp seen.
    if (ts && ts < session.started_at) {
      session.started_at = ts;
    }
    return session;
  }

  private buildView(
    attrs: Record<string, string>,
    sessionId: string,
    ctx: RumNormalizeContext,
    ts: string,
    durationMs: number,
  ): RumViewRowInsert {
    return {
      view_id: this.pick(attrs, ['rum.view_id', 'view.id']) || this.randomId(),
      session_id: sessionId,
      organization_id: ctx.organizationId,
      app_id: ctx.appId,
      url_path: this.scrubPath(this.pick(attrs, ['url.path', 'http.url', 'url.full', 'page.url'])),
      lcp_ms: this.numOf(this.pick(attrs, ['web.vital.lcp', 'rum.lcp', 'lcp'])),
      inp_ms: this.numOf(this.pick(attrs, ['web.vital.inp', 'rum.inp', 'inp'])),
      cls: this.numOf(this.pick(attrs, ['web.vital.cls', 'rum.cls', 'cls'])),
      fcp_ms: this.numOf(this.pick(attrs, ['web.vital.fcp', 'rum.fcp', 'fcp'])),
      ttfb_ms: this.numOf(this.pick(attrs, ['web.vital.ttfb', 'rum.ttfb', 'ttfb'])),
      load_ms: durationMs,
      interaction_count: this.numOf(this.pick(attrs, ['rum.interaction_count'])),
      timestamp: ts,
    };
  }

  private buildResource(
    span: Record<string, unknown>,
    attrs: Record<string, string>,
    sessionId: string,
    ctx: RumNormalizeContext,
    ts: string,
    durationMs: number,
  ): RumResourceRowInsert {
    const rawUrl = this.pick(attrs, ['url.full', 'http.url', 'url.path']);
    const { host, path } = this.splitUrl(rawUrl);
    return {
      resource_id: this.randomId(),
      session_id: sessionId,
      view_id: this.pick(attrs, ['rum.view_id', 'view.id']) || '',
      organization_id: ctx.organizationId,
      app_id: ctx.appId,
      method: (this.pick(attrs, ['http.request.method', 'http.method']) || '').toUpperCase().slice(0, 16),
      url_host: host,
      url_path: path,
      status_code: this.numOf(
        this.pick(attrs, ['http.response.status_code', 'http.status_code']),
      ),
      duration_ms: durationMs,
      // W3C traceparent passthrough → backend-trace correlation.
      trace_id: this.hex(span.traceId ?? span.trace_id ?? attrs['trace_id']),
      timestamp: ts,
    };
  }

  private buildError(
    evAttrs: Record<string, string>,
    spanAttrs: Record<string, string>,
    sessionId: string,
    ctx: RumNormalizeContext,
    ts: string,
  ): RumErrorRowInsert {
    // SECURITY (H16): exception.* fields are UNTRUSTED browser input stored
    // verbatim and later rendered in the dashboard — strip active markup at
    // ingest so a stored value cannot carry executable HTML (stored XSS).
    const type = this.sanitizeText(this.pick(evAttrs, ['exception.type']) || 'Error').slice(0, 256);
    const message = this.truncate(this.sanitizeText(this.pick(evAttrs, ['exception.message'])), MESSAGE_MAX);
    const stack = this.truncate(this.sanitizeText(this.pick(evAttrs, ['exception.stacktrace'])), STACK_MAX);
    return {
      error_id: this.randomId(),
      session_id: sessionId,
      view_id: this.pick(spanAttrs, ['rum.view_id', 'view.id']) || '',
      organization_id: ctx.organizationId,
      app_id: ctx.appId,
      fingerprint: this.fingerprint(type, message, stack),
      type,
      message,
      stack_preview: stack,
      release: this.pick(spanAttrs, ['service.version', 'rum.release', 'release']) || '',
      count: 1,
      first_seen: ts,
      last_seen: ts,
      timestamp: ts,
    };
  }

  // ── helpers ──────────────────────────────────────────────────────────────

  private emptyRows(): RumNormalizedRows {
    return { sessions: [], views: [], errors: [], resources: [], dropped: 0 };
  }

  private keepSession(sessionId: string, rate: number): boolean {
    if (rate >= 1) return true;
    if (rate <= 0) return false;
    const h = crypto.createHash('md5').update(sessionId).digest();
    const bucket = h.readUInt32BE(0) % SAMPLE_BUCKETS;
    return bucket < Math.floor(rate * SAMPLE_BUCKETS);
  }

  private exceedsCap(obj: unknown): boolean {
    try {
      return Buffer.byteLength(JSON.stringify(obj) || '', 'utf8') > this.maxSpanBytes;
    } catch {
      return true; // unserializable → drop
    }
  }

  private fingerprint(type: string, message: string, stack: string): string {
    const firstFrame = (stack.split('\n').find((l) => l.trim().length > 0) || '').trim();
    const norm = `${type}|${message}|${firstFrame}`.replace(/\d+/g, '#');
    return crypto.createHash('sha1').update(norm).digest('hex').slice(0, 16);
  }

  private vitalKey(name: string): string | null {
    if (name.includes('lcp')) return 'lcp_ms';
    if (name.includes('inp')) return 'inp_ms';
    if (name.includes('cls')) return 'cls';
    if (name.includes('fcp')) return 'fcp_ms';
    if (name.includes('ttfb')) return 'ttfb_ms';
    return null;
  }

  private scrubPath(url: string): string {
    if (!url) return '';
    try {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const u = new URL(url);
        return u.pathname.slice(0, URL_PATH_MAX);
      }
    } catch {
      /* fall through */
    }
    // Strip query + fragment from a bare path.
    return url.split('?')[0].split('#')[0].slice(0, URL_PATH_MAX);
  }

  private splitUrl(url: string): { host: string; path: string } {
    if (!url) return { host: '', path: '' };
    try {
      if (url.startsWith('http://') || url.startsWith('https://')) {
        const u = new URL(url);
        return { host: u.host.slice(0, 256), path: u.pathname.slice(0, URL_PATH_MAX) };
      }
    } catch {
      /* fall through */
    }
    return { host: '', path: url.split('?')[0].split('#')[0].slice(0, URL_PATH_MAX) };
  }

  private truncate(v: string, max: number): string {
    if (!v) return '';
    return v.length > max ? v.slice(0, max) : v;
  }

  /**
   * Strip active markup from untrusted browser-supplied free text before
   * persistence (stored-XSS defense). Removes HTML tag-like sequences and
   * control characters while preserving tabs/newlines so stack traces stay
   * legible and line-based fingerprinting still works.
   */
  private sanitizeText(v: string): string {
    if (!v) return '';
    return v
      .replace(/<[^>]*>/g, '') // remove tag-like sequences (e.g. <script>…)
      .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ''); // strip control chars (keep \t, \n)
  }

  private randomId(): string {
    return crypto.randomBytes(12).toString('hex');
  }

  private hex(value: unknown): string {
    if (!value) return '';
    if (typeof value === 'string') return value;
    const bytes = (value as { data?: number[] })?.data ?? value;
    if (bytes && typeof (bytes as Iterable<number>)[Symbol.iterator] === 'function') {
      return Array.from(bytes as Iterable<number>)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return '';
  }

  private durationMs(startNano: unknown, endNano: unknown): number {
    try {
      if (startNano && endNano) {
        const d = BigInt(String(endNano)) - BigInt(String(startNano));
        return Number(d / 1000000n);
      }
    } catch {
      /* ignore */
    }
    return 0;
  }

  private nanoToCh(nano: unknown): string {
    let ms: number;
    if (nano) {
      try {
        ms = Number(BigInt(String(nano)) / 1000000n);
      } catch {
        ms = Date.now();
      }
    } else {
      ms = Date.now();
    }
    const d = new Date(ms);
    const p = (n: number, len = 2) => String(n).padStart(len, '0');
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.` +
      `${p(d.getUTCMilliseconds(), 3)}`
    );
  }

  private asArray(v: unknown): unknown[] {
    return Array.isArray(v) ? v : [];
  }

  private strOf(v: unknown): string {
    return typeof v === 'string' ? v : v == null ? '' : String(v);
  }

  private numOf(v: unknown): number {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  private pick(attrs: Record<string, string>, keys: string[]): string {
    for (const k of keys) {
      const v = attrs[k];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return '';
  }

  private hasAny(attrs: Record<string, string>, keys: string[]): boolean {
    return keys.some((k) => attrs[k] !== undefined && attrs[k] !== '');
  }

  /** Flatten OTLP attributes (array or map form) → string map. */
  private flattenAttributes(attributes: unknown): Record<string, string> {
    const result: Record<string, string> = {};
    if (!attributes) return result;

    if (Array.isArray(attributes)) {
      for (const attr of attributes) {
        const a = attr as Record<string, unknown>;
        const key = this.strOf(a.key ?? a.Key);
        if (!key) continue;
        result[key] = this.unwrapValue(a.value ?? a.Value);
      }
      return result;
    }
    if (typeof attributes === 'object') {
      for (const [key, value] of Object.entries(attributes as Record<string, unknown>)) {
        result[key] = this.unwrapValue(value);
      }
    }
    return result;
  }

  private unwrapValue(value: unknown): string {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    const v = value as Record<string, unknown>;
    if (v.stringValue !== undefined) return this.strOf(v.stringValue);
    if (v.string_value !== undefined) return this.strOf(v.string_value);
    if (v.intValue !== undefined) return this.strOf(v.intValue);
    if (v.int_value !== undefined) return this.strOf(v.int_value);
    if (v.doubleValue !== undefined) return this.strOf(v.doubleValue);
    if (v.double_value !== undefined) return this.strOf(v.double_value);
    if (v.boolValue !== undefined) return this.strOf(v.boolValue);
    if (v.bool_value !== undefined) return this.strOf(v.bool_value);
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }

  private resolveMaxSpanBytes(): number {
    const configured = parseInt(process.env.RUM_MAX_SPAN_BYTES || '', 10);
    return Number.isFinite(configured) && configured > 0
      ? configured
      : DEFAULT_MAX_SPAN_BYTES;
  }
}
