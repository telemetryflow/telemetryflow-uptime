/**
 * Error Tracking permission definitions (spec §12.2).
 *
 * Sentry-class error tracking under the `errors:` namespace, using the platform
 * `resource:action` convention:
 * - errors:read      list/view issues, events, activity (all tiers)
 * - errors:write     change state, assign, comment, merge/unmerge
 * - errors:artifacts upload source maps / mappings
 * - errors:admin     project settings, DSN, grouping rules, Sentry integration
 * - errors:ingest    DSN API keys only (scoped to envelope ingestion)
 */

import type { PermissionDef } from "./core-iam";

export const errorTrackingPermissions: PermissionDef[] = [
  {
    name: "errors:read",
    description: "View error issues, events and activity",
    resource: "errors",
    action: "read",
  },
  {
    name: "errors:write",
    description: "Change issue state, assign, comment, merge and unmerge",
    resource: "errors",
    action: "write",
  },
  {
    name: "errors:artifacts",
    description: "Upload source maps / ProGuard / dSYM artifacts",
    resource: "errors",
    action: "artifacts",
  },
  {
    name: "errors:admin",
    description:
      "Manage project settings, DSN, grouping rules and Sentry integration",
    resource: "errors",
    action: "admin",
  },
  {
    name: "errors:ingest",
    description: "Ingest error events via a DSN (API-key scoped)",
    resource: "errors",
    action: "ingest",
  },
];
