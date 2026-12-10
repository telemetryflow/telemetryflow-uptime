import { tfoRum } from './index';
import type { TfoRumConfig, TfoRumInstance } from './types';

/**
 * Optional Vue 3 integration. Kept in a separate entry so the core stays
 * framework-agnostic and `vue`/`vue-router` remain peer/externalized (never
 * bundled). Import from `@telemetryflow/rum-web/vue`.
 *
 * ```ts
 * import { createTfoRum } from '@telemetryflow/rum-web/vue';
 * app.use(createTfoRum({ key, endpoint }, router));
 * ```
 */

/** Minimal structural type for a Vue app (avoids a hard `vue` dependency). */
interface VueAppLike {
  config?: { globalProperties?: Record<string, unknown> };
  provide?: (key: unknown, value: unknown) => void;
}

/** Minimal structural type for a vue-router instance. */
interface RouterLike {
  afterEach: (guard: (to: { fullPath?: string; path?: string }) => void) => void;
}

/** Injection key for `inject(TFO_RUM_KEY)` inside components. */
export const TFO_RUM_KEY = Symbol('tfo-rum');

export interface TfoRumVuePlugin {
  install(app: VueAppLike): void;
  instance: TfoRumInstance;
}

export function createTfoRum(config: TfoRumConfig, router?: RouterLike): TfoRumVuePlugin {
  const instance = tfoRum(config);

  if (router && typeof router.afterEach === 'function') {
    router.afterEach((to) => {
      const path = to?.path || to?.fullPath || '';
      instance.trackView(path);
    });
  }

  return {
    instance,
    install(app: VueAppLike) {
      if (app.config?.globalProperties) app.config.globalProperties.$tfoRum = instance;
      if (typeof app.provide === 'function') app.provide(TFO_RUM_KEY, instance);
    },
  };
}
