import { Injectable } from '@nestjs/common';

import {
  NodeRelationships,
  ResourceRef,
  TopologyEdge,
  TopologyNode,
} from '../../domain/model/TopologyTypes';
import {
  SnapshotHeader,
  TopologyRepository,
} from '../../infrastructure/persistence/repositories/TopologyRepository';

export interface TopologyView {
  snapshot: SnapshotHeader | null;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

export interface NeighborhoodView {
  root: string;
  depth: number;
  snapshotId: string | null;
  nodes: TopologyNode[];
  edges: TopologyEdge[];
}

export interface TopologyDiff {
  from: string | null;
  to: string | null;
  addedNodes: TopologyNode[];
  removedNodes: TopologyNode[];
  changedNodes: Array<{ before: TopologyNode; after: TopologyNode }>;
  addedEdges: TopologyEdge[];
  removedEdges: TopologyEdge[];
}

export interface PolicyEffectMatrix {
  namespace: string;
  workload: string;
  protected: boolean;
  sources: Array<{ node: string; kind: string; name: string; verdict: string }>;
}

const MANAGES = 'manages';

/**
 * Read-side orchestration over the persisted bi-temporal topology graph.
 * Derives sub-graphs, per-resource relationships, a policy-effect matrix, and
 * snapshot diffs from persisted nodes + edges (no live cluster access).
 */
@Injectable()
export class TopologyQueryService {
  constructor(private readonly repository: TopologyRepository) {}

  private clusterOf(nodeId: string): string {
    return nodeId.split(':')[0] ?? '';
  }

  // ── Full topology (latest-or-asOf) ───────────────────────────────────────────
  async getTopology(params: {
    organizationId: string;
    clusterId: string;
    namespaces?: string[];
    policyEffect?: string;
    asOf?: string;
  }): Promise<TopologyView> {
    const snapshot = await this.repository.findSnapshot(
      params.organizationId,
      params.clusterId,
      params.asOf,
    );
    if (!snapshot) return { snapshot: null, nodes: [], edges: [] };

    const nodes = await this.repository.getNodes(
      params.organizationId,
      snapshot.snapshotId,
      params.namespaces,
    );
    let edges = await this.repository.getEdges(
      params.organizationId,
      snapshot.snapshotId,
      params.policyEffect,
    );

    // When namespaces are filtered, drop edges whose endpoints are not present.
    if (params.namespaces && params.namespaces.length) {
      const ids = new Set(nodes.map((n) => n.id));
      edges = edges.filter((e) => ids.has(e.source) && ids.has(e.target));
    }
    return { snapshot, nodes, edges };
  }

  // ── Neighborhood (N-hop sub-graph) ───────────────────────────────────────────
  async getNeighborhood(params: {
    organizationId: string;
    nodeId: string;
    depth: number;
  }): Promise<NeighborhoodView> {
    const clusterId = this.clusterOf(params.nodeId);
    const snapshot = await this.repository.findSnapshot(
      params.organizationId,
      clusterId,
    );
    if (!snapshot) {
      return {
        root: params.nodeId,
        depth: params.depth,
        snapshotId: null,
        nodes: [],
        edges: [],
      };
    }
    const [allNodes, allEdges] = await Promise.all([
      this.repository.getNodes(params.organizationId, snapshot.snapshotId),
      this.repository.getEdges(params.organizationId, snapshot.snapshotId),
    ]);

    const adjacency = new Map<string, TopologyEdge[]>();
    for (const e of allEdges) {
      (adjacency.get(e.source) ?? adjacency.set(e.source, []).get(e.source)!).push(e);
      (adjacency.get(e.target) ?? adjacency.set(e.target, []).get(e.target)!).push(e);
    }

    const visited = new Set<string>([params.nodeId]);
    const keptEdges = new Set<string>();
    let frontier = [params.nodeId];
    for (let hop = 0; hop < Math.max(0, params.depth); hop++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const e of adjacency.get(id) ?? []) {
          keptEdges.add(e.id);
          const other = e.source === id ? e.target : e.source;
          if (!visited.has(other)) {
            visited.add(other);
            next.push(other);
          }
        }
      }
      frontier = next;
      if (!frontier.length) break;
    }

    return {
      root: params.nodeId,
      depth: params.depth,
      snapshotId: snapshot.snapshotId,
      nodes: allNodes.filter((n) => visited.has(n.id)),
      edges: allEdges.filter((e) => keptEdges.has(e.id) && visited.has(e.source) && visited.has(e.target)),
    };
  }

  // ── Per-resource relationships ────────────────────────────────────────────────
  async getRelationships(params: {
    organizationId: string;
    clusterId: string;
    namespace: string;
    kind: string;
    name: string;
  }): Promise<{ resource: ResourceRef; relationships: NodeRelationships } | null> {
    const snapshot = await this.repository.findSnapshot(
      params.organizationId,
      params.clusterId,
    );
    if (!snapshot) return null;
    const [nodes, edges] = await Promise.all([
      this.repository.getNodes(params.organizationId, snapshot.snapshotId),
      this.repository.getEdges(params.organizationId, snapshot.snapshotId),
    ]);
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const targetId = `${params.clusterId}:${params.namespace}:${params.kind}:${params.name}`;
    if (!byId.has(targetId)) return null;

    const ref = (id: string): ResourceRef | undefined => {
      const n = byId.get(id);
      return n ? { kind: n.kind, namespace: n.namespace, name: n.name } : undefined;
    };
    const refs = (ids: string[]): ResourceRef[] =>
      ids.map(ref).filter((r): r is ResourceRef => !!r);

    const inbound = (type: string, target: string) =>
      edges.filter((e) => e.type === type && e.target === target).map((e) => e.source);
    const outbound = (type: string, source: string) =>
      edges.filter((e) => e.type === type && e.source === source).map((e) => e.target);

    const rel: NodeRelationships = {};

    // owner + managedBy chain (walk up manages edges)
    const ownerIds = inbound(MANAGES, targetId);
    if (ownerIds.length) rel.owner = ref(ownerIds[0]);
    const managedBy: string[] = [];
    let cursor = ownerIds[0];
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      managedBy.push(cursor);
      cursor = inbound(MANAGES, cursor)[0];
    }
    if (managedBy.length) rel.managedBy = refs(managedBy);

    // pods this node manages (direct children that are Pods)
    const childIds = outbound(MANAGES, targetId);
    const podIds = childIds.filter((id) => byId.get(id)?.kind === 'Pod');
    if (podIds.length) rel.pods = refs(podIds);

    // services exposing this node (Service -> node) or exposing the node's pods
    const serviceIds = new Set<string>(inbound('exposes', targetId));
    for (const pid of podIds) inbound('exposes', pid).forEach((s) => serviceIds.add(s));
    if (serviceIds.size) rel.services = refs([...serviceIds]);

    // ingresses routing to those services
    const ingressIds = new Set<string>();
    for (const sid of serviceIds) inbound('routes-to', sid).forEach((i) => ingressIds.add(i));
    if (byId.get(targetId)?.kind === 'Service') {
      inbound('routes-to', targetId).forEach((i) => ingressIds.add(i));
    }
    if (ingressIds.size) rel.ingresses = refs([...ingressIds]);

    // configRefs (node -> ConfigMap/Secret/PVC via uses)
    const usesOut = outbound('uses', targetId);
    if (usesOut.length) rel.configRefs = refs(usesOut);

    // consumers (for ConfigMap/Secret/PVC: workloads/pods using it)
    const consumers = inbound('uses', targetId);
    if (consumers.length) rel.consumers = refs(consumers);

    // scalers (HPA -> node) + scaleTarget (node is HPA -> target)
    const scalerIds = inbound('configures', targetId).filter(
      (id) => byId.get(id)?.kind === 'HorizontalPodAutoscaler',
    );
    if (scalerIds.length) rel.scalers = refs(scalerIds);
    if (byId.get(targetId)?.kind === 'HorizontalPodAutoscaler') {
      const tgt = outbound('configures', targetId)[0];
      if (tgt) rel.scaleTarget = ref(tgt);
    }

    // pdbs (PDB -> node via configures)
    const pdbIds = inbound('configures', targetId).filter(
      (id) => byId.get(id)?.kind === 'PodDisruptionBudget',
    );
    if (pdbIds.length) rel.pdbs = refs(pdbIds);

    // networkPolicies (NetworkPolicy -> node via protects)
    const npIds = inbound('protects', targetId);
    if (npIds.length) rel.networkPolicies = refs(npIds);

    return {
      resource: { kind: params.kind, namespace: params.namespace, name: params.name },
      relationships: rel,
    };
  }

  // ── Policy-effect matrix ──────────────────────────────────────────────────────
  async getPolicyEffect(params: {
    organizationId: string;
    clusterId: string;
    namespace: string;
    workload: string;
  }): Promise<PolicyEffectMatrix | null> {
    const snapshot = await this.repository.findSnapshot(
      params.organizationId,
      params.clusterId,
    );
    if (!snapshot) return null;
    const [nodes, edges] = await Promise.all([
      this.repository.getNodes(params.organizationId, snapshot.snapshotId, [params.namespace]),
      this.repository.getEdges(params.organizationId, snapshot.snapshotId),
    ]);
    const byId = new Map(nodes.map((n) => [n.id, n]));

    // resolve the target workload node in the namespace by name (any workload kind)
    const target = nodes.find(
      (n) => n.namespace === params.namespace && n.name === params.workload,
    );
    if (!target) return null;

    const protectedBy = edges.filter(
      (e) => e.type === 'protects' && e.target === target.id,
    );
    const isProtected = protectedBy.length > 0;

    // candidate sources: other workloads/pods in the namespace
    const candidates = nodes.filter(
      (n) =>
        n.id !== target.id &&
        ['Deployment', 'StatefulSet', 'DaemonSet', 'Pod'].includes(n.kind),
    );

    // allowed evidence: a persisted edge into the target annotated 'allowed'
    const allowedSources = new Set(
      edges
        .filter((e) => e.target === target.id && e.policyEffect === 'allowed')
        .map((e) => e.source),
    );

    const sources = candidates.map((c) => {
      let verdict = 'unprotected';
      if (isProtected) verdict = allowedSources.has(c.id) ? 'allowed' : 'blocked';
      return { node: c.id, kind: c.kind, name: c.name, verdict };
    });

    // keep byId referenced (namespace-scoped resolution already used it)
    void byId;

    return {
      namespace: params.namespace,
      workload: params.workload,
      protected: isProtected,
      sources,
    };
  }

  // ── Snapshot diff ─────────────────────────────────────────────────────────────
  async getDiff(params: {
    organizationId: string;
    clusterId: string;
    from: string;
    to: string;
  }): Promise<TopologyDiff> {
    const [fromSnap, toSnap] = await Promise.all([
      this.repository.findSnapshot(params.organizationId, params.clusterId, params.from),
      this.repository.findSnapshot(params.organizationId, params.clusterId, params.to),
    ]);

    const empty = { nodes: [] as TopologyNode[], edges: [] as TopologyEdge[] };
    const from = fromSnap
      ? {
          nodes: await this.repository.getNodes(params.organizationId, fromSnap.snapshotId),
          edges: await this.repository.getEdges(params.organizationId, fromSnap.snapshotId),
        }
      : empty;
    const to = toSnap
      ? {
          nodes: await this.repository.getNodes(params.organizationId, toSnap.snapshotId),
          edges: await this.repository.getEdges(params.organizationId, toSnap.snapshotId),
        }
      : empty;

    const fromNodes = new Map(from.nodes.map((n) => [n.id, n]));
    const toNodes = new Map(to.nodes.map((n) => [n.id, n]));
    const fromEdges = new Map(from.edges.map((e) => [e.id, e]));
    const toEdges = new Map(to.edges.map((e) => [e.id, e]));

    const addedNodes = to.nodes.filter((n) => !fromNodes.has(n.id));
    const removedNodes = from.nodes.filter((n) => !toNodes.has(n.id));
    const changedNodes: TopologyDiff['changedNodes'] = [];
    for (const [id, after] of toNodes) {
      const before = fromNodes.get(id);
      if (before && before.status !== after.status) changedNodes.push({ before, after });
    }
    const addedEdges = to.edges.filter((e) => !fromEdges.has(e.id));
    const removedEdges = from.edges.filter((e) => !toEdges.has(e.id));

    return {
      from: fromSnap?.snapshotId ?? null,
      to: toSnap?.snapshotId ?? null,
      addedNodes,
      removedNodes,
      changedNodes,
      addedEdges,
      removedEdges,
    };
  }
}
