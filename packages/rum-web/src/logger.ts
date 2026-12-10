/**
 * Debug-gated logger. The default code path emits NOTHING to the console; output
 * only occurs when `debug: true` and `silent` is not set. This keeps the SDK quiet
 * in production while allowing opt-in diagnostics (no bare `console.log`).
 */
export interface Logger {
  debug(...args: unknown[]): void;
  warn(...args: unknown[]): void;
}

export function createLogger(opts: { debug: boolean; silent: boolean }): Logger {
  const enabled = opts.debug && !opts.silent;
  const prefix = '[tfo-rum]';
  return {
    debug: enabled
      ? (...args: unknown[]) => console.debug(prefix, ...args)
      : () => undefined,
    warn:
      opts.silent === true
        ? () => undefined
        : (...args: unknown[]) => console.warn(prefix, ...args),
  };
}
