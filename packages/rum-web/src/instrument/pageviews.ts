import type { InstrumentContext, Teardown } from './context';
import { currentPath } from '../scrub';

/**
 * Page-view instrumentation: the initial load (with navigation load time) plus
 * SPA route changes via History API (`pushState`/`replaceState`/`popstate`). A
 * lightweight interaction counter (click/keydown) rides along on each view.
 */
export function installPageViews(ctx: InstrumentContext): Teardown {
  let interactions = 0;
  let lastPath = '';

  const loadMs = (): number => {
    try {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      return nav ? Math.max(0, Math.round(nav.duration)) : 0;
    } catch {
      return 0;
    }
  };

  const emit = (durationMs: number): void => {
    if (!ctx.active()) return;
    const urlPath = ctx.mask({ urlPath: currentPath() }).urlPath;
    if (urlPath === lastPath && durationMs === 0) return; // dedupe identical route re-fires
    lastPath = urlPath;
    ctx.emitView({ urlPath, startMs: Date.now(), durationMs, interactionCount: interactions });
    interactions = 0;
  };

  const onRoute = (): void => {
    ctx.rotateView();
    emit(0);
  };

  const origPush = history.pushState;
  const origReplace = history.replaceState;
  history.pushState = function (this: History, ...args: Parameters<History['pushState']>) {
    const r = origPush.apply(this, args);
    onRoute();
    return r;
  };
  history.replaceState = function (this: History, ...args: Parameters<History['replaceState']>) {
    const r = origReplace.apply(this, args);
    onRoute();
    return r;
  };

  const onPop = (): void => onRoute();
  const onInteract = (): void => {
    interactions += 1;
  };

  window.addEventListener('popstate', onPop, true);
  window.addEventListener('click', onInteract, true);
  window.addEventListener('keydown', onInteract, true);

  // Initial view — after load so navigation timing is populated.
  if (document.readyState === 'complete') {
    emit(loadMs());
  } else {
    window.addEventListener('load', () => emit(loadMs()), { once: true });
  }

  return () => {
    history.pushState = origPush;
    history.replaceState = origReplace;
    window.removeEventListener('popstate', onPop, true);
    window.removeEventListener('click', onInteract, true);
    window.removeEventListener('keydown', onInteract, true);
  };
}
