import type { VitalName } from './types';
import { msToNano, randomHex } from './env';

/** Minimal OTLP/JSON shapes the TFO RUM normalizer consumes. */
interface OtlpAttr {
  key: string;
  value: { stringValue?: string; doubleValue?: number; intValue?: string; boolValue?: boolean };
}
export interface OtlpSpan {
  traceId: string;
  spanId: string;
  name: string;
  kind: number;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  attributes: OtlpAttr[];
  events?: Array<{ name: string; timeUnixNano: string; attributes: OtlpAttr[] }>;
}
export interface OtlpMetric {
  name: string;
  unit?: string;
  gauge: { dataPoints: Array<{ timeUnixNano: string; asDouble: number; attributes: OtlpAttr[] }> };
}

export interface ResourceContext {
  sessionId: string;
  app: string;
  release: string;
  userRef: string;
  deviceType: string;
  browser: string;
  os: string;
}

function attr(key: string, value: string | number | boolean): OtlpAttr {
  if (typeof value === 'number') return { key, value: { doubleValue: value } };
  if (typeof value === 'boolean') return { key, value: { boolValue: value } };
  return { key, value: { stringValue: value } };
}

function resourceAttrs(ctx: ResourceContext): OtlpAttr[] {
  const out: OtlpAttr[] = [attr('session.id', ctx.sessionId), attr('service.name', ctx.app)];
  if (ctx.release) out.push(attr('service.version', ctx.release));
  if (ctx.userRef) out.push(attr('enduser.id', ctx.userRef));
  if (ctx.deviceType) out.push(attr('device.type', ctx.deviceType));
  if (ctx.browser) out.push(attr('browser.name', ctx.browser));
  if (ctx.os) out.push(attr('os.name', ctx.os));
  return out;
}

const SCOPE = { name: '@telemetryflow/rum-web', version: '0.1.0' };

// ── span builders ──────────────────────────────────────────────────────────

export function buildViewSpan(input: {
  urlPath: string;
  startMs: number;
  durationMs: number;
  viewId: string;
  interactionCount: number;
  release: string;
}): OtlpSpan {
  const start = msToNano(input.startMs);
  return {
    traceId: randomHex(16),
    spanId: randomHex(8),
    name: 'page.view',
    kind: 1,
    startTimeUnixNano: start,
    endTimeUnixNano: msToNano(input.startMs + Math.max(0, input.durationMs)),
    attributes: [
      attr('rum.event.type', 'view'),
      attr('url.path', input.urlPath),
      attr('rum.view_id', input.viewId),
      attr('rum.interaction_count', input.interactionCount),
      ...(input.release ? [attr('service.version', input.release)] : []),
    ],
  };
}

export function buildResourceSpan(input: {
  method: string;
  urlFull: string;
  statusCode: number;
  startMs: number;
  durationMs: number;
  traceId: string;
  spanId: string;
  viewId: string;
}): OtlpSpan {
  return {
    traceId: input.traceId || randomHex(16),
    spanId: input.spanId || randomHex(8),
    name: 'resource',
    kind: 3,
    startTimeUnixNano: msToNano(input.startMs),
    endTimeUnixNano: msToNano(input.startMs + Math.max(0, input.durationMs)),
    attributes: [
      attr('rum.event.type', 'resource'),
      attr('http.request.method', input.method || 'GET'),
      attr('url.full', input.urlFull),
      attr('http.response.status_code', input.statusCode || 0),
      ...(input.viewId ? [attr('rum.view_id', input.viewId)] : []),
    ],
  };
}

export function buildErrorSpan(input: {
  type: string;
  message: string;
  stack: string;
  atMs: number;
  viewId: string;
  release: string;
}): OtlpSpan {
  const ts = msToNano(input.atMs);
  return {
    traceId: randomHex(16),
    spanId: randomHex(8),
    name: 'error',
    kind: 1,
    startTimeUnixNano: ts,
    endTimeUnixNano: ts,
    attributes: [
      attr('rum.event.type', 'error'),
      ...(input.viewId ? [attr('rum.view_id', input.viewId)] : []),
      ...(input.release ? [attr('service.version', input.release)] : []),
    ],
    events: [
      {
        name: 'exception',
        timeUnixNano: ts,
        attributes: [
          attr('exception.type', input.type || 'Error'),
          attr('exception.message', input.message || ''),
          attr('exception.stacktrace', input.stack || ''),
        ],
      },
    ],
  };
}

export function buildVitalMetric(input: {
  vital: VitalName;
  value: number;
  urlPath: string;
  atMs: number;
}): OtlpMetric {
  return {
    name: `web.vital.${input.vital}`,
    unit: input.vital === 'cls' ? '1' : 'ms',
    gauge: {
      dataPoints: [
        {
          timeUnixNano: msToNano(input.atMs),
          asDouble: input.value,
          attributes: [attr('url.path', input.urlPath)],
        },
      ],
    },
  };
}

// ── envelope builders ────────────────────────────────────────────────────────

export function wrapTraces(spans: OtlpSpan[], ctx: ResourceContext): object {
  return {
    resourceSpans: [
      {
        resource: { attributes: resourceAttrs(ctx) },
        scopeSpans: [{ scope: SCOPE, spans }],
      },
    ],
  };
}

export function wrapMetrics(metrics: OtlpMetric[], ctx: ResourceContext): object {
  return {
    resourceMetrics: [
      {
        resource: { attributes: resourceAttrs(ctx) },
        scopeMetrics: [{ scope: SCOPE, metrics }],
      },
    ],
  };
}
