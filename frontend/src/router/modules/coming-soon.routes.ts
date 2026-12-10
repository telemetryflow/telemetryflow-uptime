import type { RouteRecordRaw } from 'vue-router';

/**
 * Coming Soon routes — catch-all for W4 capabilities not yet implemented.
 * Each /coming-soon/:feature path renders the ComingSoon view with a
 * feature-specific label, icon, and description.
 *
 * W4 features covered:
 *   notebook, incidents, events, rum, ux-monitoring,
 *   ai-observability, ai-agents,
 *   firewall, vpn, dns, traffic-analysis
 */
export const comingSoonRoutes: RouteRecordRaw[] = [
  // APM is now implemented — send any /coming-soon/apm(/**) to the real
  // Traces page. Must precede the generic coming-soon/:feature catch-all.
  { path: 'coming-soon/apm', redirect: '/signals/apm/traces' },
  { path: 'coming-soon/apm/:pathMatch(.*)*', redirect: '/signals/apm/traces' },
  {
    path: 'coming-soon/:feature',
    name: 'ComingSoon',
    component: () => import('@/views/public/ComingSoon.vue'),
    meta: { title: 'Coming Soon', requiresAuth: true },
  },
];
