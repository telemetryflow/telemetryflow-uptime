import type { InstrumentContext, Teardown } from './context';
import { currentPath } from '../scrub';

/**
 * Native Core Web Vitals collection (no external dependency) via
 * PerformanceObserver. LCP, CLS and INP accumulate over the page's lifetime and
 * are flushed once on the first `hidden`/`pagehide`. FCP + TTFB are read from the
 * paint / navigation timeline. Values approximate the `web-vitals` library; the
 * SDK stays dependency-light per the Wave-5 size budget.
 */
export function installVitals(ctx: InstrumentContext): Teardown {
  let lcp = 0;
  let cls = 0;
  let inp = 0;
  let fcp = 0;
  let reported = false;
  const observers: PerformanceObserver[] = [];

  const observe = (type: string, cb: (entries: PerformanceEntryList) => void): void => {
    try {
      const po = new PerformanceObserver((list) => cb(list.getEntries()));
      // buffered:true replays entries that fired before we subscribed.
      po.observe({ type, buffered: true } as PerformanceObserverInit);
      observers.push(po);
    } catch {
      /* unsupported entry type in this browser — skip that vital */
    }
  };

  observe('largest-contentful-paint', (entries) => {
    const last = entries[entries.length - 1] as PerformanceEntry & { startTime: number };
    if (last) lcp = Math.max(lcp, last.startTime);
  });

  observe('paint', (entries) => {
    for (const e of entries) {
      if (e.name === 'first-contentful-paint') fcp = e.startTime;
    }
  });

  observe('layout-shift', (entries) => {
    for (const e of entries as unknown as Array<{ value: number; hadRecentInput: boolean }>) {
      if (!e.hadRecentInput) cls += e.value;
    }
  });

  observe('event', (entries) => {
    for (const e of entries as unknown as Array<{ duration: number; interactionId?: number }>) {
      if (e.interactionId && e.duration > inp) inp = e.duration;
    }
  });

  const ttfb = (): number => {
    try {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      return nav ? Math.max(0, nav.responseStart) : 0;
    } catch {
      return 0;
    }
  };

  const report = (): void => {
    if (reported || !ctx.active()) return;
    reported = true;
    const urlPath = ctx.mask({ urlPath: currentPath() }).urlPath;
    const atMs = Date.now();
    const emit = (vital: 'lcp' | 'inp' | 'cls' | 'fcp' | 'ttfb', value: number): void => {
      if (value > 0 || vital === 'cls') ctx.emitVital({ vital, value, urlPath, atMs });
    };
    emit('lcp', Math.round(lcp));
    emit('fcp', Math.round(fcp));
    emit('inp', Math.round(inp));
    emit('ttfb', Math.round(ttfb()));
    emit('cls', Number(cls.toFixed(4)));
  };

  const onHidden = (): void => {
    if (document.visibilityState === 'hidden') report();
  };
  document.addEventListener('visibilitychange', onHidden, true);
  window.addEventListener('pagehide', report, true);

  return () => {
    for (const po of observers) {
      try {
        po.disconnect();
      } catch {
        /* ignore */
      }
    }
    document.removeEventListener('visibilitychange', onHidden, true);
    window.removeEventListener('pagehide', report, true);
  };
}
