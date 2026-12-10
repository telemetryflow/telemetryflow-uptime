/**
 * Viewer (Tier 4) permissions.
 *
 * Organization scope (~28%): read-only across all resources.
 */

export const viewerPermissions: string[] = [
  // Read-only across all resources
  "users:read",
  "roles:read",
  "permissions:read",
  "organizations:read",
  "workspaces:read",
  "tenants:read",
  "groups:read",
  "regions:read",
  // Tenancy aliases — read only
  "region:read",
  "organization:read",
  "workspace:read",
  "tenant:read",
  // Monitoring - read only
  "monitoring:uptime:read",
  "monitoring:status-page:read",
  // Alerts - read only
  "alert:read",
  // Notifications - read only
  "notifications:read",
  // AI Assistant - read only
  "ai-assistant:read",
  // LLM - read + chat only
  "llm:read",
  "llm:chat",
];
