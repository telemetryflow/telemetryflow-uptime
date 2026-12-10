/**
 * Uptime & Status Page permission definitions.
 */

import type { PermissionDef } from "./core-iam";

export const monitoringUptimePermissions: PermissionDef[] = [
  {
    name: "monitoring:uptime:read",
    description: "View uptime monitors",
    resource: "monitoring:uptime",
    action: "read",
  },
  {
    name: "monitoring:uptime:write",
    description: "Create and update uptime monitors",
    resource: "monitoring:uptime",
    action: "write",
  },
  {
    name: "monitoring:uptime:delete",
    description: "Delete uptime monitors",
    resource: "monitoring:uptime",
    action: "delete",
  },
  {
    name: "monitoring:uptime:manage",
    description: "Manage uptime monitors (pause, resume, publish)",
    resource: "monitoring:uptime",
    action: "manage",
  },
  {
    name: "monitoring:status-page:read",
    description: "View status pages",
    resource: "monitoring:status-page",
    action: "read",
  },
  {
    name: "monitoring:status-page:write",
    description: "Create and update status pages",
    resource: "monitoring:status-page",
    action: "write",
  },
  {
    name: "monitoring:status-page:delete",
    description: "Delete status pages",
    resource: "monitoring:status-page",
    action: "delete",
  },
  {
    name: "monitoring:status-page:manage",
    description: "Manage status pages (pause, resume, publish)",
    resource: "monitoring:status-page",
    action: "manage",
  },
];
