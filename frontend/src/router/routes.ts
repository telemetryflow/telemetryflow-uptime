import type { RouteRecordRaw } from "vue-router";

import { publicRoutes } from "./modules/public.routes";
import { authRoutes } from "./modules/auth.routes";
import { monitoringRoutes } from "./modules/monitoring.routes";
import { alertsRoutes } from "./modules/alerts.routes";
import { aiRoutes } from "./modules/ai.routes";
import { settingsRoutes } from "./modules/settings.routes";
import { accountRoutes } from "./modules/account.routes";
import { iamRoutes } from "./modules/iam.routes";
import { tenancyRoutes } from "./modules/tenancy.routes";
import { auditRoutes } from "./modules/audit.routes";
import { errorRoutes } from "./modules/error.routes";

/** Default landing page of TFO-Uptime — the Uptime monitors overview. */
export const DEFAULT_HOME_PATH = "/synthetic/uptime";

export const routes: RouteRecordRaw[] = [
  ...publicRoutes,
  ...authRoutes,
  {
    path: "/",
    name: "Layout",
    component: () => import("@/app/layouts/DefaultLayout.vue"),
    redirect: DEFAULT_HOME_PATH,
    meta: { requiresAuth: true },
    children: [
      {
        // "Home" is kept as a named route so router.push({ name: 'Home' })
        // (post-login, logout flows) lands on the Uptime page.
        path: "home",
        name: "Home",
        redirect: DEFAULT_HOME_PATH,
        meta: { title: "Uptime", icon: "carbon:activity" },
      },
      ...monitoringRoutes,
      ...alertsRoutes,
      ...aiRoutes,
      ...settingsRoutes,
      ...accountRoutes,
      ...iamRoutes,
      ...tenancyRoutes,
      ...auditRoutes,

      // ── Legacy → current paths (old bookmarks keep working) ───────────────
      { path: "monitoring/uptime", redirect: "/synthetic/uptime" },
      { path: "monitoring/status-page", redirect: "/synthetic/status-page" },
      { path: "alerts", redirect: "/operations/alerts" },
      { path: "iam", redirect: "/platform/iam" },
      { path: "tenancy", redirect: "/platform/tenancy" },
      { path: "audit", redirect: "/platform/audit-logs" },
      { path: "account", redirect: "/platform/account" },
      { path: "settings", redirect: "/platform/settings" },
      { path: "ai/ai-agent", redirect: "/ai/ai-agents" },
      { path: "settings/ai-assistant", redirect: "/ai/ai-agents" },
      { path: "ask-tfo-assistant", redirect: "/ai/ai-assistant" },
    ],
  },
  ...errorRoutes,
];

export default routes;
