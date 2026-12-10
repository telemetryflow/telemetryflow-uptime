/**
 * Kubernetes Topology (K8S) permission definitions.
 *
 * Wave 1: bi-temporal topology graph reads + policy-effect matrix + snapshot
 * diff + agent-facing snapshot ingestion. Uses the platform `resource:action`
 * convention under the `k8s:` namespace.
 */

import type { PermissionDef } from './core-iam';

export const kubernetesTopologyPermissions: PermissionDef[] = [
  {
    name: 'k8s:topology:read',
    description: 'View the Kubernetes topology graph, neighborhood, and relationships',
    resource: 'k8s:topology',
    action: 'read',
  },
  {
    name: 'k8s:topology:diff:read',
    description: 'View a diff between two Kubernetes topology snapshots',
    resource: 'k8s:topology:diff',
    action: 'read',
  },
  {
    name: 'k8s:policy-effect:read',
    description: 'View the NetworkPolicy effect matrix for a workload',
    resource: 'k8s:policy-effect',
    action: 'read',
  },
  {
    name: 'k8s:topology:ingest',
    description: 'Ingest Kubernetes topology snapshots (agent push)',
    resource: 'k8s:topology',
    action: 'ingest',
  },
];
