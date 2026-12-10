import type { ResolvedConfig } from './config';
import type { Logger } from './logger';
import type { OtlpMetric, OtlpSpan, ResourceContext } from './otlp';
import { wrapMetrics, wrapTraces } from './otlp';

const MAX_RETRIES = 2;
const TFO_RUM_KEY_HEADER = 'X-TFO-RUM-Key';

/**
 * Batches spans + vital metrics and beacons them to the RUM edge as OTLP/JSON.
 *
 * Transport: `navigator.sendBeacon` on page-hide (survives unload); `fetch` with
 * `keepalive` for interval flushes, with jittered retry. The public key travels as
 * the `?tfo_rum=` query param (the only channel sendBeacon supports) AND, for fetch,
 * as the `X-TFO-RUM-Key` header — matching RumIngestionAuthGuard.
 */
export class Shipper {
  private spans: OtlpSpan[] = [];
  private metrics: OtlpMetric[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly cfg: ResolvedConfig,
    private readonly log: Logger,
    private readonly resourceCtx: () => ResourceContext | null,
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => this.flush(false), this.cfg.flushIntervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  addSpan(span: OtlpSpan): void {
    this.spans.push(span);
    if (this.spans.length + this.metrics.length >= this.cfg.batchSize) this.flush(false);
  }

  addMetric(metric: OtlpMetric): void {
    this.metrics.push(metric);
    if (this.spans.length + this.metrics.length >= this.cfg.batchSize) this.flush(false);
  }

  /** Drop everything without sending (consent withdrawal). */
  discard(): void {
    this.spans = [];
    this.metrics = [];
  }

  /** Flush both queues. `useBeacon` forces sendBeacon (page-hide path). */
  flush(useBeacon: boolean): void {
    const ctx = this.resourceCtx();
    if (!ctx) {
      this.discard();
      return;
    }
    if (this.spans.length > 0) {
      const spans = this.spans;
      this.spans = [];
      this.send(this.cfg.tracesUrl, wrapTraces(spans, ctx), useBeacon);
    }
    if (this.metrics.length > 0) {
      const metrics = this.metrics;
      this.metrics = [];
      this.send(this.cfg.metricsUrl, wrapMetrics(metrics, ctx), useBeacon);
    }
  }

  private urlWithKey(url: string): string {
    const sep = url.includes('?') ? '&' : '?';
    return `${url}${sep}tfo_rum=${encodeURIComponent(this.cfg.key)}`;
  }

  private send(url: string, payload: object, useBeacon: boolean, attempt = 0): void {
    const body = JSON.stringify(payload);
    const target = this.urlWithKey(url);

    if (useBeacon && this.trySendBeacon(target, body)) return;

    try {
      void fetch(target, {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', [TFO_RUM_KEY_HEADER]: this.cfg.key },
        body,
      })
        .then((res) => {
          if (!res.ok && res.status >= 500 && attempt < MAX_RETRIES) {
            this.retry(url, payload, attempt);
          } else if (!res.ok) {
            this.log.debug('ship non-ok', res.status);
          }
        })
        .catch(() => {
          if (attempt < MAX_RETRIES) this.retry(url, payload, attempt);
          else this.trySendBeacon(target, body);
        });
    } catch {
      this.trySendBeacon(target, body);
    }
  }

  private retry(url: string, payload: object, attempt: number): void {
    const backoff = 500 * Math.pow(2, attempt) + Math.random() * 500;
    setTimeout(() => this.send(url, payload, false, attempt + 1), backoff);
  }

  private trySendBeacon(target: string, body: string): boolean {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([body], { type: 'application/json' });
        return navigator.sendBeacon(target, blob);
      }
    } catch {
      /* fall through */
    }
    return false;
  }
}
