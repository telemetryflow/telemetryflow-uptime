/**
 * Kubernetes Traffic (K8S) permission definitions.
 *
 * Wave 1: traffic flow reads (aggregated service pairs, top paths, DNS, drops,
 * overview) + source-detection reads + agent-facing flow/source ingestion.
 * Uses the platform `resource:action` convention under the `k8s:` namespace.
 */

import type { PermissionDef } from './core-iam';

export const kubernetesTrafficPermissions: PermissionDef[] = [
  {
    name: 'k8s:traffic:read',
    description: 'View Kubernetes traffic flows, top paths, DNS, drops, and overview',
    resource: 'k8s:traffic',
    action: 'read',
  },
  {
    name: 'k8s:traffic:ingest',
    description: 'Ingest Kubernetes traffic flows and source-detection reports (agent push)',
    resource: 'k8s:traffic',
    action: 'ingest',
  },
];
