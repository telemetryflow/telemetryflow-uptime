/**
 * Deployment Tracking permission definitions.
 *
 * Deployment observability under the `deployments:` namespace, using the
 * platform `resource:action` convention:
 * - deployments:read    list/view deployments, timeline and markers (all tiers)
 * - deployments:ingest  record deployments via an ingestion key (key-scoped,
 *                       not assigned to user roles — the ingestion key IS the grant)
 */

import type { PermissionDef } from "./core-iam";

export const deploymentTrackingPermissions: PermissionDef[] = [
  {
    name: "deployments:read",
    description: "View deployments, status timeline and chart markers",
    resource: "deployments",
    action: "read",
  },
  {
    name: "deployments:ingest",
    description: "Record deployments via an ingestion key (API-key scoped)",
    resource: "deployments",
    action: "ingest",
  },
];
