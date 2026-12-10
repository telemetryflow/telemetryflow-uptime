/**
 * Administrator (Tier 2) permissions.
 *
 * Organization scope (~92%): full CRUD within organization.
 * No platform:manage, no regions create/update/delete, no subscription:manage.
 */

export const administratorPermissions: string[] = [
  // Full CRUD within organization (no platform:manage, no regions CUD, no subscription:manage)
  "users:create",
  "users:read",
  "users:update",
  "users:delete",
  "users:write",
  "roles:read",
  "roles:update",
  "roles:write",
  "permissions:read",
  // Administrator cannot hand out permissions it lacks; dropped here. Keep read.
  "organizations:read",
  "organizations:update",
  "workspaces:create",
  "workspaces:read",
  "workspaces:update",
  "workspaces:delete",
  "tenants:create",
  "tenants:read",
  "tenants:update",
  "tenants:delete",
  "groups:create",
  "groups:read",
  "groups:update",
  "groups:delete",
  "groups:write",
  "regions:read",
  "platform:audit",
  "audit:read",
  // Tenancy aliases — read + limited write for admin
  "region:read",
  "organization:read",
  "organization:write",
  "workspace:read",
  "workspace:write",
  "workspace:delete",
  "tenant:read",
  "tenant:write",
  "tenant:delete",
  // Monitoring - full access
  "monitoring:uptime:read",
  "monitoring:uptime:manage",
  "monitoring:uptime:write",
  "monitoring:status-page:read",
  "monitoring:status-page:manage",
  "monitoring:status-page:write",
  // Alerts - full access
  "alert:read",
  "alert:write",
  "alert:delete",
  "alert:manage",
  // Notifications - full access
  "notifications:read",
  "notifications:write",
  "notifications:delete",
  // AI Assistant
  "ai-assistant:read",
  "ai-assistant:manage",
  // LLM
  "llm:read",
  "llm:chat",
  "llm:write",
  "llm:delete",
  "llm:insights",
  // Uptime, Status Page, Alerts, Notifications, AI Assistant, LLM
  "monitoring:status-page:delete",
  "monitoring:uptime:delete",
  "notifications:create",
  "notifications:send",
  "notifications:update",
];
