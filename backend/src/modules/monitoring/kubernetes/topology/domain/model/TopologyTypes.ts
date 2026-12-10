/**
 * Kubernetes Topology domain model.
 *
 * Adapted (TypeScript) from the Apache-2.0 Radar topology model
 * (github.com/skyhook-io/radar, pkg/topology/types.go). Wave 1 keeps the six
 * core edge types and the resources|traffic view modes; the exotic CRD kinds
 * (Istio / Gateway API / Knative / Karpenter / Flux / ArgoCD) are deferred.
 *
 * Pure domain types — NO framework dependencies.
 */

/** Health roll-up status for a topology node. */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/** The six core relationship edge types produced by the Wave 1 builder. */
export type EdgeType =
  | 'manages' // ownerReferences  (parent -> child)
  | 'exposes' // Service.spec.selector -> pods
  | 'routes-to' // Ingress rule backend -> Service
  | 'uses' // Pod -> ConfigMap/Secret/PVC, PVC -> PV, PVC -> StorageClass
  | 'configures' // HPA scaleTargetRef, PDB selector -> workload
  | 'protects'; // NetworkPolicy selector -> workload

/** NetworkPolicy verdict stamped onto a (source -> dest) edge. */
export type PolicyEffect = 'allowed' | 'blocked' | 'unprotected' | '';

export const POLICY_EFFECT_ALLOWED = 'allowed';
export const POLICY_EFFECT_BLOCKED = 'blocked';
export const POLICY_EFFECT_UNPROTECTED = 'unprotected';

/** How the topology graph is assembled. */
export type ViewMode = 'resources' | 'traffic';

/**
 * Large-cluster tiers (mirrors Radar):
 *  - >= LARGE_CLUSTER_THRESHOLD  -> largeCluster flag (UI tunes render mode)
 *  - >= REQUIRES_NAMESPACE_FILTER_THRESHOLD -> requiresNamespaceFilter
 *  - >= SUMMARY_MODE_THRESHOLD   -> collapse pod tier into PodSummary counts
 */
export const LARGE_CLUSTER_THRESHOLD = 1000;
export const REQUIRES_NAMESPACE_FILTER_THRESHOLD = 2000;
export const SUMMARY_MODE_THRESHOLD = 2000;
/** Pods above this per owner collapse into a PodGroup / PodSummary. */
export const MAX_INDIVIDUAL_PODS = 2000;

/** Aggregated pod health for a workload/service (summary mode). */
export interface PodSummary {
  total: number;
  healthy: number;
  degraded: number;
  unhealthy: number;
}

/** A node in the topology graph. */
export interface TopologyNode {
  id: string; // `${clusterId}:${namespace}:${kind}:${name}`
  kind: string;
  namespace: string;
  name: string;
  status: HealthStatus;
  /** Free-form node payload (labels, replicas, podSummary, refs, …). */
  data: Record<string, unknown>;
  /** Computed relationship refs for this node (owner/services/…). */
  relationships?: NodeRelationships;
}

/** A directed edge between two topology nodes. */
export interface TopologyEdge {
  id: string; // `${type}:${sourceId}->${targetId}`
  source: string;
  target: string;
  type: EdgeType;
  label?: string;
  policyEffect?: PolicyEffect;
}

/** Reference to a related Kubernetes resource. */
export interface ResourceRef {
  kind: string;
  namespace: string;
  name: string;
  group?: string;
}

/** Computed relationships for a single resource (relationships API). */
export interface NodeRelationships {
  owner?: ResourceRef;
  managedBy?: ResourceRef[];
  services?: ResourceRef[];
  ingresses?: ResourceRef[];
  configRefs?: ResourceRef[];
  consumers?: ResourceRef[];
  scalers?: ResourceRef[];
  scaleTarget?: ResourceRef;
  pdbs?: ResourceRef[];
  networkPolicies?: ResourceRef[];
  pods?: ResourceRef[];
}

/** The complete built graph plus large-cluster signals. */
export interface Topology {
  nodes: TopologyNode[];
  edges: TopologyEdge[];
  viewMode: ViewMode;
  summaryMode: boolean;
  largeCluster: boolean;
  requiresNamespaceFilter: boolean;
  warnings?: string[];
}

/**
 * A single Kubernetes resource in the agent-pushed snapshot payload.
 * Loosely-typed on purpose: the agent forwards the object graph verbatim, so
 * the builder reads well-known fields defensively.
 */
export interface SnapshotResource {
  kind: string;
  apiVersion?: string;
  metadata: {
    name: string;
    namespace?: string;
    uid?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    ownerReferences?: Array<{
      kind: string;
      name: string;
      apiVersion?: string;
      uid?: string;
      controller?: boolean;
    }>;
  };
  spec?: Record<string, any>;
  status?: Record<string, any>;
  /** Optional agent-side hints (e.g. resolved pod->service membership). */
  relationshipsHints?: Record<string, any>;
}

/** The full snapshot the agent posts for one cluster. */
export interface SnapshotPayload {
  clusterId: string;
  viewMode?: ViewMode;
  resources: SnapshotResource[];
}

/** Options controlling a build. */
export interface BuildOptions {
  clusterId: string;
  viewMode: ViewMode;
  /** Evaluate NetworkPolicies and annotate exposes/routes edges. */
  showPolicyEffect: boolean;
}
