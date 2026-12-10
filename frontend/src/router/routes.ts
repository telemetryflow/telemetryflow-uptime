import type { RouteRecordRaw } from "vue-router";

/**
 * Legacy prefix redirect — maps an old URL prefix to its new canonical prefix,
 * preserving any sub-path and query. Emits two records: the exact old path and
 * a wildcard for nested paths (`old/a/b` → `new/a/b`).
 */
function prefixRedirect(oldPrefix: string, newPrefix: string): RouteRecordRaw[] {
  return [
    { path: oldPrefix, redirect: newPrefix },
    {
      path: `${oldPrefix}/:legacyRest(.*)*`,
      redirect: (to) => {
        const rest = to.params.legacyRest
        const tail = Array.isArray(rest) ? rest.join("/") : String(rest ?? "")
        return { path: tail ? `${newPrefix}/${tail}` : newPrefix, query: to.query }
      },
    },
  ]
}

import { publicRoutes } from "./modules/public.routes";
import { authRoutes } from "./modules/auth.routes";
import { telemetryRoutes } from "./modules/telemetry.routes";
import { monitoringRoutes } from "./modules/monitoring.routes";
import { kubernetesRoutes } from "./modules/kubernetes.routes";
import { dbMonitoringRoutes } from "./modules/db-monitoring.routes";
import { cacheMonitoringRoutes } from "./modules/cache-monitoring.routes";
import { queueingMonitoringRoutes } from "./modules/queueing-monitoring.routes";
import { dashboardsRoutes } from "./modules/dashboards.routes";
import { alertsRoutes } from "./modules/alerts.routes";
import { operationsRoutes } from "./modules/operations.routes";
import { aiRoutes } from "./modules/ai.routes";
import { aiObservabilityRoutes } from "./modules/ai-observability.routes";
import { cardinalityRoutes } from "./modules/cardinality.routes";
import { rumRoutes } from "./modules/rum.routes";
import { reportsRoutes } from "./modules/reports.routes";
import { settingsRoutes } from "./modules/settings.routes";
import { accountRoutes } from "./modules/account.routes";
import { iamRoutes } from "./modules/iam.routes";
import { tenancyRoutes } from "./modules/tenancy.routes";
import { auditRoutes } from "./modules/audit.routes";
import { networkRoutes } from "./modules/network.routes";
import { comingSoonRoutes } from "./modules/coming-soon.routes";
import { errorRoutes } from "./modules/error.routes";

export const routes: RouteRecordRaw[] = [
  ...publicRoutes,
  ...authRoutes,
  {
    path: "/",
    name: "Layout",
    component: () => import("@/app/layouts/DefaultLayout.vue"),
    redirect: "/home",
    meta: { requiresAuth: true },
    children: [
      {
        path: "home",
        name: "Home",
        component: () => import("@/views/home/index.vue"),
        meta: { title: "Overview", icon: "carbon:home" },
      },
      {
        // Ask TFO-Assistant — standalone chat page at /ai/ai-assistant. Reuses
        // the shared <ChatSurface> (same store/api/picker as the floating overlay).
        path: "ai/ai-assistant",
        name: "AskTfoAssistant",
        component: () => import("@/views/ai/ask-assistant/index.vue"),
        meta: {
          title: "Ask TFO-Assistant",
          icon: "carbon:chat",
          requiresAuth: true,
          requiredPermissions: ["llm:chat"],
        },
      },
      ...telemetryRoutes,
      ...monitoringRoutes,
      ...kubernetesRoutes,
      ...dbMonitoringRoutes,
      ...cacheMonitoringRoutes,
      ...queueingMonitoringRoutes,
      ...dashboardsRoutes,
      ...alertsRoutes,
      ...operationsRoutes,
      ...aiRoutes,
      ...aiObservabilityRoutes,
      ...cardinalityRoutes,
      ...rumRoutes,
      ...reportsRoutes,
      ...settingsRoutes,
      ...accountRoutes,
      ...iamRoutes,
      ...tenancyRoutes,
      ...auditRoutes,
      ...networkRoutes,
      ...comingSoonRoutes,

      // ── Legacy → grouped-IA redirects ─────────────────────────────────────
      // v2.x flat paths → v2.5 grouped paths (Signals / Data Platform /
      // Synthetic / Operations / Platform / Visualize / AI). Old bookmarks and
      // in-app router.push() calls keep working; sub-paths are preserved.
      //
      // Signals
      ...prefixRedirect('metrics', '/signals/metrics'),
      ...prefixRedirect('logs', '/signals/logs'),
      ...prefixRedirect('traces', '/signals/apm/traces'),
      ...prefixRedirect('exemplars', '/signals/apm/exemplars'),
      ...prefixRedirect('correlations', '/signals/apm/correlations'),
      ...prefixRedirect('monitoring/overview', '/signals/infra/overview'),
      { path: 'monitoring/infra', redirect: '/signals/infra/overview' },
      ...prefixRedirect('monitoring/infra', '/signals/infra'),
      ...prefixRedirect('monitoring/agent', '/signals/agent'),
      ...prefixRedirect('monitoring/service-map', '/signals/apm/service-map'),
      ...prefixRedirect('kubernetes', '/signals/kubernetes'),
      ...prefixRedirect('cache-monitoring', '/signals/cache'),
      ...prefixRedirect('queueing-monitoring', '/signals/queue'),
      // Synthetic
      ...prefixRedirect('monitoring/uptime', '/synthetic/uptime'),
      ...prefixRedirect('monitoring/status-page', '/synthetic/status-page'),
      // Data Platform
      { path: 'db-monitoring/query-analytics', redirect: '/data-platform/qan' },
      ...prefixRedirect('db-monitoring', '/data-platform/database'),
      { path: 'settings/retention', redirect: '/data-platform/retention' },
      { path: 'settings/data-masking', redirect: '/data-platform/pii-masking' },
      { path: 'pii-masking', redirect: '/data-platform/pii-masking' },
      // Operations
      ...prefixRedirect('alerts', '/operations/alerts'),
      ...prefixRedirect('reports', '/operations/report'),
      ...prefixRedirect('ai/cost-optimization', '/operations/cloud-cost'),
      { path: 'cloud-cost', redirect: '/operations/cloud-cost' },
      // Platform
      ...prefixRedirect('iam', '/platform/iam'),
      ...prefixRedirect('tenancy', '/platform/tenancy'),
      { path: 'audit', redirect: '/platform/audit-logs' },
      ...prefixRedirect('account', '/platform/account'),
      ...prefixRedirect('settings', '/platform/settings'),
      // Visualization
      ...prefixRedirect('dashboards', '/visualize/dashboard'),
      // AI
      ...prefixRedirect('ai/ai-agent', '/ai/ai-agents'),
      ...prefixRedirect('ai/anomaly-detection', '/ai/ai-watchdog/anomaly-detection'),
      ...prefixRedirect('ai/corrective', '/ai/ai-watchdog/corrective'),
      ...prefixRedirect('ai/predictive', '/ai/ai-watchdog/predictive'),

      // ── v1.x → v2.x redirects ─────────────────────────────────────────────
      // APM → Traces (v1.x /apm and any /apm/** land on the real Traces page)
      { path: 'apm', redirect: '/signals/apm/traces' },
      { path: 'apm/:pathMatch(.*)*', redirect: '/signals/apm/traces' },
      // Monitors (no dedicated route yet)
      { path: 'monitors', redirect: '/coming-soon/monitors' },
      { path: 'monitors/:pathMatch(.*)*', redirect: '/coming-soon/monitors' },
      // Watchdog → AI Watchdog family
      { path: 'watchdog', redirect: '/ai/ai-watchdog/anomaly-detection' },
      { path: 'watchdog/:pathMatch(.*)*', redirect: '/ai/ai-watchdog/anomaly-detection' },
      // Network — handled by networkRoutes above
      // Infrastructure → infra overview
      { path: 'infrastructure', redirect: '/signals/infra/overview' },
      { path: 'infrastructure/:pathMatch(.*)*', redirect: '/signals/infra/overview' },
      // v1.x /cache/* → /signals/cache/*
      { path: 'cache', redirect: '/signals/cache/inventory' },
      ...prefixRedirect('cache/redis', '/signals/cache/redis'),
      ...prefixRedirect('cache/valkey', '/signals/cache/valkey'),
      ...prefixRedirect('cache/memcache', '/signals/cache/memcache'),
      // v1.x /queue/* → /signals/queue/*
      { path: 'queue', redirect: '/signals/queue/inventory' },
      ...prefixRedirect('queue/kafka', '/signals/queue/kafka'),
      ...prefixRedirect('queue/confluent-kafka', '/signals/queue/confluent-kafka'),
      ...prefixRedirect('queue/rabbitmq', '/signals/queue/rabbitmq'),
      ...prefixRedirect('queue/nats-core', '/signals/queue/nats-core'),
      ...prefixRedirect('queue/nats-jetstream', '/signals/queue/nats-jetstream'),
      { path: 'queue/nats-jetstrem', redirect: '/signals/queue/nats-jetstream' },
      ...prefixRedirect('queue/pub-sub', '/signals/queue/pub-sub'),
      ...prefixRedirect('queue/mqtt', '/signals/queue/mqtt'),
      // v1.x /database-monitoring → /data-platform/database/inventory
      { path: 'database-monitoring', redirect: '/data-platform/database/inventory' },
      { path: 'database-monitoring/:pathMatch(.*)*', redirect: '/data-platform/database/inventory' },
      // v1.x /monitoring/nats → /data-platform/database/inventory (legacy typo in spec)
      { path: 'monitoring/nats', redirect: '/data-platform/database/inventory' },
      // v1.x /qan → /data-platform/qan
      { path: 'qan', redirect: '/data-platform/qan' },
      // v1.x /service-map → /signals/apm/service-map
      { path: 'service-map', redirect: '/signals/apm/service-map' },
      // v1.x /network-map → /monitoring/network-map
      { path: 'network-map', redirect: '/monitoring/network-map' },
      // v1.x /synthetics → coming-soon
      { path: 'synthetics', redirect: '/coming-soon/synthetics' },
      // v1.x AI route family → /ai/ (chained: /ai/* legacy paths redirect again
      // to their /ai/ai-watchdog/* or /operations/cloud-cost targets above)
      {
        path: 'ai-intelligence/:pathMatch(.*)*',
        redirect: (to) => `/ai/${(to.params.pathMatch as string[]).join('/')}`,
      },
      { path: 'settings/ai-assistant', redirect: '/ai/ai-agents' },
      // Old chatbox path → new standalone chat route.
      { path: 'ask-tfo-assistant', redirect: '/ai/ai-assistant' },

      // Generic fallback: keep layout mounted so the sidebar stays visible.
      // Any unmatched child path redirects to /coming-soon/<sanitized-name>.
      {
        path: ':pathMatch(.*)*',
        redirect: (to) => {
          const feature = String(to.path).replace(/^\//, '').replace(/\//g, '-') || 'not-found'
          return `/coming-soon/${feature}`
        },
      },
    ],
  },
  ...errorRoutes,
];

export default routes;
