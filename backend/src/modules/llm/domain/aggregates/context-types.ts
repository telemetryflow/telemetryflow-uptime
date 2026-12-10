/**
 * Context Type Registry (domain layer — no framework dependencies)
 *
 * Single source of truth for every AI-chat context TFO-Uptime understands.
 * The `ContextType` union, the ContextCollector dispatch map, the PromptBuilder
 * system-prompt map, and the presentation-layer `@IsEnum` whitelists all derive
 * from this array so they cannot drift out of sync.
 *
 * To add / remove a context, edit THIS array — the union and the DTO whitelists
 * update automatically, and tsc's exhaustive `Record<ContextType, …>` checks in
 * ContextCollector / PromptBuilder will flag any missing collector or prompt.
 */
export const CONTEXT_TYPES = [
  // Uptime & Status Page
  "uptime",
  "status-page",
  "dashboard",
  // Alerts (alerts, alert rules, rule templates)
  "alerts",
  "alert-rules",
  "alert-rule-templates",
  // Core: IAM, Tenancy, Audit
  "iam",
  "iam-users",
  "iam-roles",
  "iam-permissions",
  "iam-matrix",
  "iam-assignments",
  "tenancy",
  "tenancy-regions",
  "tenancy-organizations",
  "tenancy-workspaces",
  "tenancy-tenants",
  "audit",
  // Notifications
  "notifications",
  "system-channels",
  // Setup
  "system-setup",
  // AI Assistant / AI Agents (BYOLLM)
  "ai-assistant",
  "ai-agents",
  // Account
  "account-profile",
  "account-security",
  "account-sessions",
  "account-notifications",
  "account-preferences",
  "account-organization",
] as const;

export type ContextType = (typeof CONTEXT_TYPES)[number];
