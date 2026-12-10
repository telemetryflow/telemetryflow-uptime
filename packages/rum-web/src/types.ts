/** Public type surface for @telemetryflow/rum-web. */

/** One of the five Core Web Vitals the SDK collects. */
export type VitalName = 'lcp' | 'inp' | 'cls' | 'fcp' | 'ttfb';

/** A scrubbable context the `mask` hook may rewrite before shipping. */
export interface MaskContext {
  /** The URL path (already stripped of query + fragment by the SDK). */
  urlPath: string;
  /** An outbound resource host, when masking a resource event. */
  urlHost?: string;
  /** An error message, when masking an error event. */
  message?: string;
}

/** User-facing configuration passed to `tfoRum()`. */
export interface TfoRumConfig {
  /**
   * The per-app PUBLIC key (`tfo_rum_pk_…`) minted from `rum_apps`. This is a
   * NON-SECRET origin-bound key — safe to embed in client bundles. Required.
   */
  key: string;
  /**
   * Ingestion base URL, e.g. `https://ingest.telemetryflow.id`. The SDK POSTs to
   * `<endpoint>/v1/rum/traces` and `<endpoint>/v1/rum/metrics`. Required.
   */
  endpoint: string;
  /** Head-sampling rate 0..1 (default 1 = keep all sessions). */
  sampleRate?: number;
  /** Optional app/service name recorded as `service.name`. */
  app?: string;
  /** Optional release/version recorded as `service.version` (error attribution). */
  release?: string;
  /** Optional stable user reference (already anonymized by the caller). */
  userRef?: string;
  /** Max events per batch before an eager flush (default 64). */
  batchSize?: number;
  /** Batch flush interval in ms (default 5000). */
  flushIntervalMs?: number;
  /**
   * Consent gate. When `false` the SDK collects nothing, drops any queue, and
   * clears its stored session id. Toggle later via `instance.setConsent(true)`.
   * Default `true`.
   */
  consent?: boolean;
  /** Silence all SDK console output even in debug builds. Default `false`. */
  silent?: boolean;
  /** Emit verbose SDK diagnostics to the console. Default `false`. */
  debug?: boolean;
  /** Which auto-instruments to enable. All default `true`. */
  instrument?: {
    pageViews?: boolean;
    webVitals?: boolean;
    errors?: boolean;
    resources?: boolean;
    /** Wrap fetch/XHR to inject W3C `traceparent` for backend-trace correlation. */
    traceContext?: boolean;
  };
  /**
   * Client-side scrub hook. Runs on every event's URL/message BEFORE it is
   * queued. Return a rewritten context to redact PII the SDK cannot know about.
   */
  mask?: (ctx: MaskContext) => MaskContext;
}

/** The public handle returned by `tfoRum()`. */
export interface TfoRumInstance {
  /** Manually record a page/route view (auto-called by SPA integrations). */
  trackView(urlPath?: string): void;
  /** Manually record an error. */
  trackError(error: unknown): void;
  /** Flush the queue now (also called automatically on page hide/unload). */
  flush(): void;
  /** Grant/revoke consent at runtime. `false` clears the queue + stored session. */
  setConsent(granted: boolean): void;
  /** Set/replace the anonymized user reference. */
  setUser(userRef: string): void;
  /** Current session id, or `null` when sampled out / consent withheld. */
  getSessionId(): string | null;
  /** Tear down all listeners and observers. */
  shutdown(): void;
}
