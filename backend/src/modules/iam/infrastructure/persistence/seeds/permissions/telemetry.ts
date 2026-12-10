/**
 * Telemetry permission definitions.
 *
 * Covers: Telemetry data access and Dashboard management.
 */

import type { PermissionDef } from "./core-iam";

export const telemetryPermissions: PermissionDef[] = [
  // Telemetry
  {
    name: "telemetry:read",
    description: "Read telemetry data",
    resource: "telemetry",
    action: "read",
  },
  {
    name: "telemetry:write",
    description: "Write telemetry data",
    resource: "telemetry",
    action: "write",
  },
  {
    name: "telemetry:manage",
    description: "Manage telemetry settings",
    resource: "telemetry",
    action: "manage",
  },

  // Dashboard
  {
    name: "dashboard:read",
    description: "View dashboards",
    resource: "dashboard",
    action: "read",
  },
  {
    name: "dashboard:write",
    description: "Create/edit dashboards",
    resource: "dashboard",
    action: "write",
  },
  {
    name: "dashboard:delete",
    description: "Delete dashboards",
    resource: "dashboard",
    action: "delete",
  },
];
