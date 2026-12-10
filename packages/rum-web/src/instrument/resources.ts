import type { InstrumentContext, Teardown } from './context';
import { randomHex } from '../env';

/**
 * Resource + outbound-request instrumentation. Wraps `fetch` and `XMLHttpRequest`
 * to time each call, capture method/status, and — when `traceContext` is on —
 * inject a W3C `traceparent` header so the resulting `rum_resources.trace_id`
 * deep-links to the backend APM trace. traceparent is injected on SAME-ORIGIN
 * requests only (avoids breaking third-party CORS preflights).
 */
export function installResources(ctx: InstrumentContext, injectTraceparent: boolean): Teardown {
  const origFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const XHR = window.XMLHttpRequest;
  const origOpen = XHR?.prototype.open;
  const origSend = XHR?.prototype.send;

  const sameOrigin = (url: string): boolean => {
    try {
      return new URL(url, location.href).origin === location.origin;
    } catch {
      return false;
    }
  };

  const resolveUrl = (u: string): string => {
    try {
      return new URL(u, location.href).toString();
    } catch {
      return u;
    }
  };

  // ── fetch ──
  if (origFetch) {
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = resolveUrl(
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url,
      );
      const method = (init?.method || (typeof input !== 'string' && !(input instanceof URL) ? input.method : '') || 'GET').toUpperCase();
      const traceId = randomHex(16);
      const spanId = randomHex(8);
      const startMs = Date.now();

      let nextInit = init;
      if (injectTraceparent && ctx.active() && sameOrigin(url)) {
        const headers = new Headers(init?.headers || (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined));
        headers.set('traceparent', `00-${traceId}-${spanId}-01`);
        nextInit = { ...(init || {}), headers };
      }

      return origFetch(input, nextInit)
        .then((res) => {
          record(method, url, res.status, startMs, traceId, spanId);
          return res;
        })
        .catch((err: unknown) => {
          record(method, url, 0, startMs, traceId, spanId);
          throw err;
        });
    }) as typeof window.fetch;
  }

  // ── XHR ──
  if (XHR && origOpen && origSend) {
    interface Tracked extends XMLHttpRequest {
      __tfo?: { method: string; url: string; start: number; traceId: string; spanId: string };
    }
    XHR.prototype.open = function (this: Tracked, method: string, url: string, ...rest: unknown[]) {
      this.__tfo = {
        method: (method || 'GET').toUpperCase(),
        url: resolveUrl(url),
        start: 0,
        traceId: randomHex(16),
        spanId: randomHex(8),
      };
      return (origOpen as (...a: unknown[]) => void).apply(this, [method, url, ...rest]);
    } as typeof XHR.prototype.open;

    XHR.prototype.send = function (this: Tracked, ...args: unknown[]) {
      const meta = this.__tfo;
      if (meta) {
        meta.start = Date.now();
        if (injectTraceparent && ctx.active() && sameOrigin(meta.url)) {
          try {
            this.setRequestHeader('traceparent', `00-${meta.traceId}-${meta.spanId}-01`);
          } catch {
            /* header already sent — ignore */
          }
        }
        this.addEventListener('loadend', () => {
          record(meta.method, meta.url, this.status || 0, meta.start, meta.traceId, meta.spanId);
        });
      }
      return (origSend as (...a: unknown[]) => void).apply(this, args);
    } as typeof XHR.prototype.send;
  }

  function record(
    method: string,
    urlFull: string,
    statusCode: number,
    startMs: number,
    traceId: string,
    spanId: string,
  ): void {
    if (!ctx.active()) return;
    ctx.emitResource({
      method,
      urlFull,
      statusCode,
      startMs,
      durationMs: Math.max(0, Date.now() - startMs),
      traceId,
      spanId,
    });
  }

  return () => {
    if (origFetch) window.fetch = origFetch;
    if (XHR && origOpen) XHR.prototype.open = origOpen;
    if (XHR && origSend) XHR.prototype.send = origSend;
  };
}
