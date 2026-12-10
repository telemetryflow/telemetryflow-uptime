/**
 * TopologyBuilder — the core Wave 1 graph builder (pure domain service).
 *
 * Adapted from the Apache-2.0 Radar topology builder (pkg/topology/builder.go +
 * relationships.go). Consumes an agent-pushed snapshot of Kubernetes resources
 * and produces typed nodes + edges. NO framework deps — fully unit-testable.
 *
 * Edge types produced (Wave 1 core six):
 *   manages    — ownerReferences (owner -> child)
 *   exposes    — Service.spec.selector -> matching Pods
 *   routes-to  — Ingress rule backend -> Service
 *   uses       — Pod -> ConfigMap/Secret/PVC, PVC -> PV, PVC -> StorageClass
 *   configures — HPA scaleTargetRef, PodDisruptionBudget selector -> workload
 *   protects   — NetworkPolicy podSelector -> workload
 *
 * Deferred (later waves): Gateway API / Istio / Traefik / Contour routing,
 * traffic flow weights, Karpenter / Flux / ArgoCD managedBy.
 */
import {
  BuildOptions,
  EdgeType,
  HealthStatus,
  PodSummary,
  SnapshotResource,
  Topology,
  TopologyEdge,
  TopologyNode,
  ViewMode,
  LARGE_CLUSTER_THRESHOLD,
  REQUIRES_NAMESPACE_FILTER_THRESHOLD,
  SUMMARY_MODE_THRESHOLD,
} from '../model/TopologyTypes';
import { plainSelectorMatches, selectorMatches } from './LabelSelector';
import {
  NetworkPolicyEvaluator,
  NetworkPolicyResource,
  WorkloadDescriptor,
} from './NetworkPolicyEvaluator';

const WORKLOAD_KINDS = new Set([
  'Deployment',
  'StatefulSet',
  'DaemonSet',
  'ReplicaSet',
  'Job',
  'CronJob',
]);

export class TopologyBuilder {
  private readonly clusterId: string;
  private readonly viewMode: ViewMode;
  private readonly showPolicyEffect: boolean;

  private readonly nodes = new Map<string, TopologyNode>();
  private readonly edges = new Map<string, TopologyEdge>();
  private readonly byKind = new Map<string, SnapshotResource[]>();

  constructor(private readonly resources: SnapshotResource[], opts: BuildOptions) {
    this.clusterId = opts.clusterId;
    this.viewMode = opts.viewMode;
    this.showPolicyEffect = opts.showPolicyEffect;
    for (const r of resources) {
      const list = this.byKind.get(r.kind) ?? [];
      list.push(r);
      this.byKind.set(r.kind, list);
    }
  }

  /** Deterministic node id: `${clusterId}:${namespace}:${kind}:${name}`. */
  nodeId(kind: string, namespace: string, name: string): string {
    return `${this.clusterId}:${namespace ?? ''}:${kind}:${name}`;
  }

  private of(kind: string): SnapshotResource[] {
    return this.byKind.get(kind) ?? [];
  }

  build(): Topology {
    const pods = this.of('Pod');
    const summaryMode = pods.length >= SUMMARY_MODE_THRESHOLD;

    this.createNodes(summaryMode);
    this.buildManagesEdges();
    this.buildExposesEdges(summaryMode);
    this.buildRoutesToEdges();
    this.buildUsesEdges(summaryMode);
    this.buildConfiguresEdges();
    this.buildProtectsEdges();
    this.rollUpHealth(summaryMode);

    if (this.showPolicyEffect) this.annotatePolicyEffect();

    let nodes = Array.from(this.nodes.values());
    let edges = Array.from(this.edges.values());

    if (this.viewMode === 'traffic') {
      ({ nodes, edges } = this.filterTrafficView(nodes, edges));
    }

    const total = nodes.length;
    return {
      nodes,
      edges,
      viewMode: this.viewMode,
      summaryMode,
      largeCluster: total >= LARGE_CLUSTER_THRESHOLD,
      requiresNamespaceFilter: total >= REQUIRES_NAMESPACE_FILTER_THRESHOLD,
    };
  }

  // ── Nodes ──────────────────────────────────────────────────────────────────
  private createNodes(summaryMode: boolean): void {
    for (const r of this.resources) {
      if (summaryMode && r.kind === 'Pod') continue; // pod tier collapsed
      const ns = r.metadata.namespace ?? '';
      const id = this.nodeId(r.kind, ns, r.metadata.name);
      if (this.nodes.has(id)) continue;
      this.nodes.set(id, {
        id,
        kind: r.kind,
        namespace: ns,
        name: r.metadata.name,
        status: this.computeStatus(r),
        data: {
          labels: r.metadata.labels ?? {},
          uid: r.metadata.uid,
          ...(r.kind === 'Pod' ? { phase: r.status?.phase } : {}),
        },
      });
    }
  }

  private addEdge(
    type: EdgeType,
    sourceId: string,
    targetId: string,
    label?: string,
  ): void {
    if (!this.nodes.has(sourceId) || !this.nodes.has(targetId)) return;
    const id = `${type}:${sourceId}->${targetId}`;
    if (this.edges.has(id)) return;
    this.edges.set(id, { id, source: sourceId, target: targetId, type, label });
  }

  // ── manages (ownerReferences) ────────────────────────────────────────────────
  private buildManagesEdges(): void {
    for (const r of this.resources) {
      const ns = r.metadata.namespace ?? '';
      const childId = this.nodeId(r.kind, ns, r.metadata.name);
      for (const owner of r.metadata.ownerReferences ?? []) {
        const ownerId = this.nodeId(owner.kind, ns, owner.name);
        this.addEdge('manages', ownerId, childId);
      }
    }
  }

  // ── exposes (Service selector -> Pods) ───────────────────────────────────────
  private buildExposesEdges(summaryMode: boolean): void {
    for (const svc of this.of('Service')) {
      const selector: Record<string, string> | undefined = svc.spec?.selector;
      if (!selector) continue;
      const ns = svc.metadata.namespace ?? '';
      const svcId = this.nodeId('Service', ns, svc.metadata.name);
      for (const pod of this.of('Pod')) {
        if ((pod.metadata.namespace ?? '') !== ns) continue;
        if (!plainSelectorMatches(selector, pod.metadata.labels)) continue;
        if (summaryMode) continue; // no pod nodes; membership rolled into summary
        const podId = this.nodeId('Pod', ns, pod.metadata.name);
        this.addEdge('exposes', svcId, podId);
      }
    }
  }

  // ── routes-to (Ingress -> Service) ───────────────────────────────────────────
  private buildRoutesToEdges(): void {
    for (const ing of this.of('Ingress')) {
      const ns = ing.metadata.namespace ?? '';
      const ingId = this.nodeId('Ingress', ns, ing.metadata.name);
      const backends = this.ingressServiceNames(ing);
      for (const svcName of backends) {
        const svcId = this.nodeId('Service', ns, svcName);
        this.addEdge('routes-to', ingId, svcId);
      }
    }
  }

  private ingressServiceNames(ing: SnapshotResource): Set<string> {
    const names = new Set<string>();
    const spec = ing.spec ?? {};
    const defBackend = spec.defaultBackend?.service?.name;
    if (defBackend) names.add(defBackend);
    for (const rule of spec.rules ?? []) {
      for (const path of rule?.http?.paths ?? []) {
        const svc = path?.backend?.service?.name;
        if (svc) names.add(svc);
      }
    }
    return names;
  }

  // ── uses (Pod -> ConfigMap/Secret/PVC, PVC -> PV/StorageClass) ────────────────
  private buildUsesEdges(summaryMode: boolean): void {
    if (!summaryMode) {
      for (const pod of this.of('Pod')) {
        const ns = pod.metadata.namespace ?? '';
        const podId = this.nodeId('Pod', ns, pod.metadata.name);
        for (const ref of this.podConfigRefs(pod)) {
          this.addEdge('uses', podId, this.nodeId(ref.kind, ns, ref.name));
        }
      }
    }
    // PVC -> PV, PVC -> StorageClass (independent of pods)
    for (const pvc of this.of('PersistentVolumeClaim')) {
      const ns = pvc.metadata.namespace ?? '';
      const pvcId = this.nodeId('PersistentVolumeClaim', ns, pvc.metadata.name);
      const pvName = pvc.spec?.volumeName;
      if (pvName) this.addEdge('uses', pvcId, this.nodeId('PersistentVolume', '', pvName));
      const sc = pvc.spec?.storageClassName;
      if (sc) this.addEdge('uses', pvcId, this.nodeId('StorageClass', '', sc));
    }
  }

  private podConfigRefs(pod: SnapshotResource): Array<{ kind: string; name: string }> {
    const refs: Array<{ kind: string; name: string }> = [];
    const spec = pod.spec ?? {};
    const push = (kind: string, name?: string) => {
      if (name) refs.push({ kind, name });
    };
    // volumes
    for (const vol of spec.volumes ?? []) {
      push('ConfigMap', vol?.configMap?.name);
      push('Secret', vol?.secret?.secretName);
      push('PersistentVolumeClaim', vol?.persistentVolumeClaim?.claimName);
      for (const proj of vol?.projected?.sources ?? []) {
        push('ConfigMap', proj?.configMap?.name);
        push('Secret', proj?.secret?.name);
      }
    }
    const containers = [
      ...(spec.containers ?? []),
      ...(spec.initContainers ?? []),
    ];
    for (const c of containers) {
      for (const ef of c?.envFrom ?? []) {
        push('ConfigMap', ef?.configMapRef?.name);
        push('Secret', ef?.secretRef?.name);
      }
      for (const e of c?.env ?? []) {
        push('ConfigMap', e?.valueFrom?.configMapKeyRef?.name);
        push('Secret', e?.valueFrom?.secretKeyRef?.name);
      }
    }
    return refs;
  }

  // ── configures (HPA scaleTargetRef, PDB selector) ────────────────────────────
  private buildConfiguresEdges(): void {
    for (const hpa of this.of('HorizontalPodAutoscaler')) {
      const ns = hpa.metadata.namespace ?? '';
      const tgt = hpa.spec?.scaleTargetRef;
      if (!tgt?.kind || !tgt?.name) continue;
      const hpaId = this.nodeId('HorizontalPodAutoscaler', ns, hpa.metadata.name);
      this.addEdge('configures', hpaId, this.nodeId(tgt.kind, ns, tgt.name));
    }
    for (const pdb of this.of('PodDisruptionBudget')) {
      const ns = pdb.metadata.namespace ?? '';
      const sel = pdb.spec?.selector;
      if (!sel) continue;
      const pdbId = this.nodeId('PodDisruptionBudget', ns, pdb.metadata.name);
      for (const w of this.workloadsInNamespace(ns)) {
        if (selectorMatches(sel, this.workloadLabels(w))) {
          this.addEdge('configures', pdbId, this.nodeId(w.kind, ns, w.metadata.name));
        }
      }
    }
  }

  // ── protects (NetworkPolicy podSelector -> workloads) ────────────────────────
  private buildProtectsEdges(): void {
    for (const np of this.of('NetworkPolicy')) {
      const ns = np.metadata.namespace ?? '';
      const sel = np.spec?.podSelector;
      const npId = this.nodeId('NetworkPolicy', ns, np.metadata.name);
      for (const w of this.workloadsInNamespace(ns)) {
        const selectsAll = !sel || Object.keys(sel).length === 0;
        if (selectsAll || selectorMatches(sel, this.workloadLabels(w))) {
          this.addEdge('protects', npId, this.nodeId(w.kind, ns, w.metadata.name));
        }
      }
    }
  }

  private workloadsInNamespace(ns: string): SnapshotResource[] {
    return this.resources.filter(
      (r) => WORKLOAD_KINDS.has(r.kind) && (r.metadata.namespace ?? '') === ns,
    );
  }

  /** Workload pod-template labels (spec.template.metadata.labels) fall back to metadata.labels. */
  private workloadLabels(w: SnapshotResource): Record<string, string> {
    return (
      w.spec?.template?.metadata?.labels ??
      w.spec?.selector?.matchLabels ??
      w.metadata.labels ??
      {}
    );
  }

  // ── health roll-up ───────────────────────────────────────────────────────────
  private computeStatus(r: SnapshotResource): HealthStatus {
    if (r.kind === 'Pod') return this.podStatus(r);
    // Workloads: compare ready vs desired when available.
    const status = r.status ?? {};
    if (WORKLOAD_KINDS.has(r.kind)) {
      const desired = status.replicas ?? r.spec?.replicas;
      const ready = status.readyReplicas ?? status.numberReady;
      if (typeof desired === 'number' && typeof ready === 'number') {
        if (ready === 0 && desired > 0) return 'unhealthy';
        if (ready < desired) return 'degraded';
        return 'healthy';
      }
    }
    return 'unknown';
  }

  private podStatus(pod: SnapshotResource): HealthStatus {
    const phase = pod.status?.phase;
    switch (phase) {
      case 'Running': {
        const cs = pod.status?.containerStatuses ?? [];
        const allReady = cs.length > 0 && cs.every((c: any) => c.ready);
        return allReady ? 'healthy' : 'degraded';
      }
      case 'Succeeded':
        return 'healthy';
      case 'Pending':
        return 'degraded';
      case 'Failed':
      case 'Unknown':
        return 'unhealthy';
      default:
        return 'unknown';
    }
  }

  /**
   * Roll pod health up: Deployment/workload <- its Pods (via manages chain),
   * Service <- exposed pods, Ingress <- routed Services. In summary mode the
   * pod tier is collapsed, so a PodSummary is stamped on the owning node.
   */
  private rollUpHealth(summaryMode: boolean): void {
    const pods = this.of('Pod');

    // Map pod -> owning workload node id via ownerReferences (ReplicaSet->Deployment collapsed).
    const summaryByNode = new Map<string, PodSummary>();
    const bump = (nodeId: string, status: HealthStatus) => {
      const s = summaryByNode.get(nodeId) ?? {
        total: 0,
        healthy: 0,
        degraded: 0,
        unhealthy: 0,
      };
      s.total++;
      if (status === 'healthy') s.healthy++;
      else if (status === 'degraded') s.degraded++;
      else s.unhealthy++;
      summaryByNode.set(nodeId, s);
    };

    for (const pod of pods) {
      const ns = pod.metadata.namespace ?? '';
      const st = this.podStatus(pod);
      for (const ownerId of this.topWorkloadIds(pod, ns)) bump(ownerId, st);
      // Services exposing this pod
      for (const svc of this.of('Service')) {
        if ((svc.metadata.namespace ?? '') !== ns) continue;
        if (svc.spec?.selector && plainSelectorMatches(svc.spec.selector, pod.metadata.labels)) {
          bump(this.nodeId('Service', ns, svc.metadata.name), st);
        }
      }
    }

    for (const [nodeId, summary] of summaryByNode) {
      const node = this.nodes.get(nodeId);
      if (!node) continue;
      node.data.podSummary = summary;
      if (summaryMode || node.status === 'unknown') {
        node.status =
          summary.unhealthy > 0
            ? 'unhealthy'
            : summary.degraded > 0
              ? 'degraded'
              : 'healthy';
      }
    }
  }

  /** Resolve the top workload node ids that own a pod (ReplicaSet -> Deployment). */
  private topWorkloadIds(pod: SnapshotResource, ns: string): string[] {
    const ids = new Set<string>();
    for (const owner of pod.metadata.ownerReferences ?? []) {
      if (owner.kind === 'ReplicaSet') {
        const rs = this.of('ReplicaSet').find(
          (r) => r.metadata.name === owner.name && (r.metadata.namespace ?? '') === ns,
        );
        const dep = rs?.metadata.ownerReferences?.find((o) => o.kind === 'Deployment');
        if (dep) {
          ids.add(this.nodeId('Deployment', ns, dep.name));
          continue;
        }
      }
      ids.add(this.nodeId(owner.kind, ns, owner.name));
    }
    return Array.from(ids);
  }

  // ── policy-effect annotation ─────────────────────────────────────────────────
  private annotatePolicyEffect(): void {
    const nps: NetworkPolicyResource[] = this.of('NetworkPolicy').map((np) => ({
      namespace: np.metadata.namespace ?? '',
      name: np.metadata.name,
      spec: np.spec ?? {},
    }));
    const evaluator = new NetworkPolicyEvaluator(nps);

    for (const edge of this.edges.values()) {
      if (edge.type !== 'exposes') continue;
      const dest = this.nodes.get(edge.target);
      if (!dest) continue;
      const destDesc: WorkloadDescriptor = {
        namespace: dest.namespace,
        labels: (dest.data.labels as Record<string, string>) ?? {},
      };
      const src = this.nodes.get(edge.source);
      const srcDesc = src
        ? { namespace: src.namespace, labels: (src.data.labels as Record<string, string>) ?? {} }
        : undefined;
      edge.policyEffect = evaluator.evaluate(srcDesc, destDesc);
    }
  }

  // ── traffic view filter ──────────────────────────────────────────────────────
  private filterTrafficView(
    nodes: TopologyNode[],
    edges: TopologyEdge[],
  ): { nodes: TopologyNode[]; edges: TopologyEdge[] } {
    const keepKinds = new Set(['Ingress', 'Service', 'Pod', 'PodGroup']);
    const keptNodes = nodes.filter((n) => keepKinds.has(n.kind));
    const keptIds = new Set(keptNodes.map((n) => n.id));
    const keptEdges = edges.filter(
      (e) =>
        (e.type === 'exposes' || e.type === 'routes-to') &&
        keptIds.has(e.source) &&
        keptIds.has(e.target),
    );
    return { nodes: keptNodes, edges: keptEdges };
  }
}
