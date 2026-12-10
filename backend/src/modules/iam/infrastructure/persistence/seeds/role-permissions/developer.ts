/**
 * Developer (Tier 3) permissions.
 *
 * Organization scope (~67%): Create/Read/Update, no delete, no manage for most.
 */

export const developerPermissions: string[] = [
  // Create/Read/Update (no delete, no manage for most)
  "users:create",
  "users:read",
  "users:update",
  "users:write",
  "roles:read",
  "permissions:read",
  "organizations:read",
  "workspaces:create",
  "workspaces:read",
  "workspaces:update",
  "tenants:read",
  "tenants:update",
  "groups:read",
  "groups:update",
  "groups:write",
  "regions:read",
  // Tenancy aliases — read only
  "region:read",
  "organization:read",
  "workspace:read",
  "workspace:write",
  "tenant:read",
  // Monitoring - read + write (no delete/manage)
  "monitoring:uptime:read",
  "monitoring:uptime:write",
  "monitoring:status-page:read",
  "monitoring:status-page:write",
  // Alerts - read + write
  "alert:read",
  "alert:write",
  // Notifications - read only
  "notifications:read",
  // AI Assistant - read only
  "ai-assistant:read",
  // LLM - chat + read + insights (no provider write/delete)
  "llm:read",
  "llm:chat",
  "llm:insights",
  // Uptime, Status Page, Alerts, Notifications, AI Assistant, LLM
  "llm:write",
  "notifications:create",
  "notifications:send",
  "notifications:update",
  "notifications:write",
];
