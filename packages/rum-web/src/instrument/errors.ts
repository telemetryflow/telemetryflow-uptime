import type { InstrumentContext, Teardown } from './context';

const MESSAGE_MAX = 2048;
const STACK_MAX = 8192;

function truncate(v: string, max: number): string {
  return v.length > max ? v.slice(0, max) : v;
}

function describe(err: unknown): { type: string; message: string; stack: string } {
  if (err instanceof Error) {
    return {
      type: err.name || 'Error',
      message: truncate(err.message || '', MESSAGE_MAX),
      stack: truncate(err.stack || '', STACK_MAX),
    };
  }
  if (typeof err === 'string') return { type: 'Error', message: truncate(err, MESSAGE_MAX), stack: '' };
  try {
    return { type: 'Error', message: truncate(JSON.stringify(err), MESSAGE_MAX), stack: '' };
  } catch {
    return { type: 'Error', message: 'Unknown error', stack: '' };
  }
}

/** Capture uncaught errors + unhandled promise rejections. */
export function installErrors(ctx: InstrumentContext): Teardown {
  const report = (err: unknown): void => {
    if (!ctx.active()) return;
    const d = describe(err);
    const masked = ctx.mask({ urlPath: '', message: d.message });
    ctx.emitError({ ...d, message: masked.message ?? d.message, atMs: Date.now() });
  };

  const onError = (event: ErrorEvent): void => {
    report(event.error ?? event.message);
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    report(event.reason);
  };

  window.addEventListener('error', onError, true);
  window.addEventListener('unhandledrejection', onRejection, true);

  // Expose manual reporting to the core via the returned closure is not needed;
  // core calls ctx.emitError directly for trackError().
  return () => {
    window.removeEventListener('error', onError, true);
    window.removeEventListener('unhandledrejection', onRejection, true);
  };
}

export { describe as describeError };
