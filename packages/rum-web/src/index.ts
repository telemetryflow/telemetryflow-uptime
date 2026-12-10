import { RumCore } from './core';
import type { TfoRumConfig, TfoRumInstance } from './types';

export type {
  TfoRumConfig,
  TfoRumInstance,
  VitalName,
  MaskContext,
} from './types';

let singleton: TfoRumInstance | null = null;

/**
 * Initialize the TelemetryFlow browser RUM SDK.
 *
 * ```ts
 * import { tfoRum } from '@telemetryflow/rum-web';
 * tfoRum({ key: 'tfo_rum_pk_…', endpoint: 'https://ingest.telemetryflow.id' });
 * ```
 *
 * Idempotent: repeated calls return the first instance (a warning is logged in
 * debug mode). Returns the instance handle for manual `trackView`/`flush`/consent.
 */
export function tfoRum(config: TfoRumConfig): TfoRumInstance {
  if (singleton) return singleton;
  singleton = new RumCore(config);
  return singleton;
}

/** The active instance, or `null` if `tfoRum()` has not been called. */
export function getTfoRum(): TfoRumInstance | null {
  return singleton;
}

/** Testing/teardown helper — resets the module singleton. */
export function resetTfoRum(): void {
  if (singleton) singleton.shutdown();
  singleton = null;
}
