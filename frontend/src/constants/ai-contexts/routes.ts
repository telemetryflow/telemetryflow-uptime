/**
 * Route path → ContextType mapping.
 *
 * ORDER-SENSITIVE: exact matches win, then the FIRST prefix match wins, so more
 * specific paths MUST come before their general prefixes. Moved verbatim from
 * the old `useLLMContext.ts` — do not reorder without preserving prefix rules.
 */
import type { ContextType } from "./index";

export const ROUTE_CONTEXT_MAP: Record<string, ContextType> = {
  // ── Uptime & Status Page ──
  "/synthetic/uptime": "uptime",
  "/synthetic/status-page": "status-page",

  // ── Alerts (specific BEFORE general prefix) ──
  "/operations/alerts/rule-templates": "alert-rule-templates",
  "/operations/alerts/rules": "alert-rules",
  "/operations/alerts": "alerts",

  // ── AI ──
  "/ai/ai-agents": "ai-agents",
  "/ai/ai-assistant": "ai-assistant",

  // ── Platform › IAM (specific BEFORE general prefix) ──
  "/platform/iam/users": "iam-users",
  "/platform/iam/roles": "iam-roles",
  "/platform/iam/permissions": "iam-permissions",
  "/platform/iam/matrix": "iam-matrix",
  "/platform/iam/assignments": "iam-assignments",
  "/platform/iam/overview": "iam",
  "/platform/iam": "iam",

  // ── Platform › Tenancy (specific BEFORE general prefix) ──
  "/platform/tenancy/regions": "tenancy-regions",
  "/platform/tenancy/organizations": "tenancy-organizations",
  "/platform/tenancy/workspaces": "tenancy-workspaces",
  "/platform/tenancy/tenants": "tenancy-tenants",
  "/platform/tenancy": "tenancy",

  // ── Platform › Audit Logs ──
  "/platform/audit-logs": "audit",

  // ── Platform › Settings (specific BEFORE general /platform/settings prefix) ──
  "/platform/settings/notification-channels": "system-channels",
  "/platform/settings/notifications": "notifications",
  "/platform/settings": "system-setup",

  // ── Platform › Account (specific BEFORE general prefix) ──
  "/platform/account/profile": "account-profile",
  "/platform/account/security": "account-security",
  "/platform/account/sessions": "account-sessions",
  "/platform/account/active-sessions": "account-sessions",
  "/platform/account/devices": "account-sessions",
  "/platform/account/notifications": "account-notifications",
  "/platform/account/preferences": "account-preferences",
  "/platform/account/organization": "account-organization",
  "/platform/account": "account-profile",
};

/**
 * Resolve a route path to its ContextType, or `undefined` when the path maps
 * to no real context. Exact matches win over prefix matches.
 */
export function resolveContextFromPath(path: string): ContextType | undefined {
  // Check exact matches first
  if (ROUTE_CONTEXT_MAP[path]) {
    return ROUTE_CONTEXT_MAP[path];
  }

  // Check prefix matches
  for (const [prefix, context] of Object.entries(ROUTE_CONTEXT_MAP)) {
    if (path.startsWith(prefix)) {
      return context;
    }
  }

  return undefined;
}
