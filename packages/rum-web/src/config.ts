import type { TfoRumConfig } from './types';

/** Fully-defaulted internal config. */
export interface ResolvedConfig {
  key: string;
  tracesUrl: string;
  metricsUrl: string;
  sampleRate: number;
  app: string;
  release: string;
  userRef: string;
  batchSize: number;
  flushIntervalMs: number;
  consent: boolean;
  silent: boolean;
  debug: boolean;
  instrument: {
    pageViews: boolean;
    webVitals: boolean;
    errors: boolean;
    resources: boolean;
    traceContext: boolean;
  };
  mask?: TfoRumConfig['mask'];
}

const DEFAULT_BATCH = 64;
const DEFAULT_FLUSH_MS = 5000;

function trimTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

function clampRate(rate: number | undefined): number {
  if (typeof rate !== 'number' || Number.isNaN(rate)) return 1;
  return Math.min(1, Math.max(0, rate));
}

/**
 * Validate + default user config. Throws a descriptive error on missing required
 * fields (fail-fast at init, per the boundary-validation rule).
 */
export function resolveConfig(config: TfoRumConfig): ResolvedConfig {
  if (!config || typeof config !== 'object') {
    throw new Error('[tfo-rum] config object is required');
  }
  if (!config.key || typeof config.key !== 'string') {
    throw new Error('[tfo-rum] `key` (public RUM key) is required');
  }
  if (!config.endpoint || typeof config.endpoint !== 'string') {
    throw new Error('[tfo-rum] `endpoint` (ingestion base URL) is required');
  }

  const base = trimTrailingSlash(config.endpoint);
  const inst = config.instrument ?? {};

  return {
    key: config.key,
    tracesUrl: `${base}/v1/rum/traces`,
    metricsUrl: `${base}/v1/rum/metrics`,
    sampleRate: clampRate(config.sampleRate),
    app: config.app ?? 'web',
    release: config.release ?? '',
    userRef: config.userRef ?? '',
    batchSize: config.batchSize && config.batchSize > 0 ? config.batchSize : DEFAULT_BATCH,
    flushIntervalMs:
      config.flushIntervalMs && config.flushIntervalMs > 0
        ? config.flushIntervalMs
        : DEFAULT_FLUSH_MS,
    consent: config.consent !== false,
    silent: config.silent === true,
    debug: config.debug === true,
    instrument: {
      pageViews: inst.pageViews !== false,
      webVitals: inst.webVitals !== false,
      errors: inst.errors !== false,
      resources: inst.resources !== false,
      traceContext: inst.traceContext !== false,
    },
    mask: config.mask,
  };
}
