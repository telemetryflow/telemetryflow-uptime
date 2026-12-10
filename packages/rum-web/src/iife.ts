import { tfoRum, getTfoRum, resetTfoRum } from './index';
import type { TfoRumConfig } from './types';

/**
 * IIFE snippet entry. Exposes `window.TfoRum.init(...)` and auto-initializes from
 * the `<script>` tag's `data-*` attributes:
 *
 * ```html
 * <script src="https://cdn.example.com/tfo-rum.iife.js"
 *         data-tfo-rum-key="tfo_rum_pk_…"
 *         data-tfo-rum-endpoint="https://ingest.telemetryflow.id"
 *         data-tfo-rum-sample-rate="1"></script>
 * ```
 */
function autoInit(): void {
  try {
    const el =
      (document.currentScript as HTMLScriptElement | null) ??
      document.querySelector('script[data-tfo-rum-key]');
    if (!el) return;
    const key = el.getAttribute('data-tfo-rum-key');
    const endpoint = el.getAttribute('data-tfo-rum-endpoint');
    if (!key || !endpoint) return;
    const cfg: TfoRumConfig = { key, endpoint };
    const rate = el.getAttribute('data-tfo-rum-sample-rate');
    if (rate) cfg.sampleRate = Number(rate);
    const app = el.getAttribute('data-tfo-rum-app');
    if (app) cfg.app = app;
    const release = el.getAttribute('data-tfo-rum-release');
    if (release) cfg.release = release;
    if (el.getAttribute('data-tfo-rum-debug') === 'true') cfg.debug = true;
    tfoRum(cfg);
  } catch {
    /* never let the snippet break the host page */
  }
}

autoInit();

export { tfoRum as init, tfoRum, getTfoRum, resetTfoRum };
