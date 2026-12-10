import type { Logger } from '../logger';
import type { MaskContext, VitalName } from '../types';

/**
 * The narrow surface each auto-instrument is handed. Keeps instruments decoupled
 * from the core class and trivially unit-testable.
 */
export interface InstrumentContext {
  log: Logger;
  release: string;
  /** True only when the current session is sampled-in + consent is granted. */
  active(): boolean;
  /** Current rotating view id. */
  viewId(): string;
  /** Apply the user's mask hook. */
  mask(ctx: MaskContext): MaskContext;
  emitView(input: { urlPath: string; startMs: number; durationMs: number; interactionCount: number }): void;
  emitResource(input: {
    method: string;
    urlFull: string;
    statusCode: number;
    startMs: number;
    durationMs: number;
    traceId: string;
    spanId: string;
  }): void;
  emitError(input: { type: string; message: string; stack: string; atMs: number }): void;
  emitVital(input: { vital: VitalName; value: number; urlPath: string; atMs: number }): void;
  /** Rotate the view id (route change). Returns the new id. */
  rotateView(): string;
}

/** Cleanup handle returned by every instrument installer. */
export type Teardown = () => void;
