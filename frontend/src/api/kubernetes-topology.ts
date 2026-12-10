// =============================================================================
// API — Kubernetes Topology Explorer (Wave 1)
// Radar-inspired resource/traffic topology graph.
// Real backend via iamClient; mock behind config.useMock.
// =============================================================================
import { iamClient } from "./iam";
import { config } from "@/config";
import {
  buildMockTopology,
  buildMockNeighborhood,
  buildMockRelationships,
  type TopologyResponse,
  type TopologyNode,
  type TopologyEdge,
  type TopologyRelationships,
  type TopologyViewMode,
  type TopologyNodeHealth,
  type TopologyEdgeType,
  type TopologyPolicyEffect,
} from "@/mocks/kubernetes-topology-data";

export type {
  TopologyResponse,
  TopologyNode,
  TopologyEdge,
  TopologyRelationships,
  TopologyViewMode,
  TopologyNodeHealth,
  TopologyEdgeType,
  TopologyPolicyEffect,
};

const BASE = "/kubernetes";

export const ENDPOINTS = {
  TOPOLOGY: `${BASE}/topology`,
  NEIGHBORHOOD: `${BASE}/topology/neighborhood`,
  RELATIONSHIPS: `${BASE}/relationships`,
} as const;

export interface TopologyQuery {
  clusterId: string;
  namespace?: string[]; // multi-select
  view?: TopologyViewMode;
  policyEffect?: boolean;
  asOf?: string; // ISO 8601
}

export interface NeighborhoodQuery {
  nodeId: string;
  depth?: number;
}

export interface RelationshipsQuery {
  clusterId: string;
  namespace: string;
  kind: string;
  name: string;
}

// GET /api/v2/kubernetes/topology
export async function getTopology(q: TopologyQuery): Promise<TopologyResponse> {
  if (config.useMock) {
    return buildMockTopology(q);
  }
  const params: Record<string, string> = { clusterId: q.clusterId };
  if (q.namespace && q.namespace.length) params.namespace = q.namespace.join(",");
  if (q.view) params.view = q.view;
  if (q.policyEffect != null) params.policyEffect = String(q.policyEffect);
  if (q.asOf) params.asOf = q.asOf;
  return iamClient.get<TopologyResponse>(ENDPOINTS.TOPOLOGY, { params });
}

// GET /api/v2/kubernetes/topology/neighborhood
export async function getNeighborhood(
  q: NeighborhoodQuery,
): Promise<Pick<TopologyResponse, "nodes" | "edges">> {
  if (config.useMock) {
    return buildMockNeighborhood(q.nodeId, q.depth ?? 1);
  }
  return iamClient.get<Pick<TopologyResponse, "nodes" | "edges">>(
    ENDPOINTS.NEIGHBORHOOD,
    { params: { nodeId: q.nodeId, depth: String(q.depth ?? 1) } },
  );
}

// GET /api/v2/kubernetes/relationships
export async function getRelationships(
  q: RelationshipsQuery,
): Promise<TopologyRelationships> {
  if (config.useMock) {
    return buildMockRelationships(q);
  }
  return iamClient.get<TopologyRelationships>(ENDPOINTS.RELATIONSHIPS, {
    params: q,
  });
}
