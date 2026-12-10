import { SnapshotResource } from "../../domain/model/TopologyTypes";
import type { SyncClusterStateDto } from "@/modules/monitoring/kubernetes/presentation/dto/SyncClusterState.dto";

/**
 * Maps the TFO-Agent's flattened cluster-state sync payload (SyncClusterStateDto)
 * into the k8s-shaped SnapshotResource[] the TopologyBuilder consumes.
 *
 * This is what lets a REAL agent cluster-sync produce a REAL topology snapshot —
 * no seeds. The agent already sends workloads, pods (with labels + owner refs),
 * services (with selectors), ingresses, and PVCs/PVs; the builder derives nodes
 * and the manages / exposes / routes-to / uses edges from these fields.
 *
 * Faithful to what the builder actually reads (TopologyBuilder.ts):
 *   - node identity: kind + metadata.{name,namespace}
 *   - manages:   metadata.ownerReferences[{kind,name}]
 *   - exposes:   Service.spec.selector -> Pod.metadata.labels
 *   - routes-to: Ingress.spec.rules[].http.paths[].backend.service.name
 *   - uses:      Pod.spec.volumes / PVC.spec.{volumeName,storageClassName}
 *   - health:    workload status.{replicas,readyReplicas}, Pod status.phase/containerStatuses
 *
 * Only resources that participate in the workload graph are emitted (no bare
 * Namespace/Node nodes) so the graph stays connected instead of littered with
 * isolated dots.
 */

/** A ReplicaSet is named `<deployment>-<10charhash>`; recover the owning Deployment. */
function inferDeploymentOwner(
  rsName: string,
  deploymentNames: ReadonlySet<string>,
): string | undefined {
  const idx = rsName.lastIndexOf("-");
  if (idx <= 0) return undefined;
  const candidate = rsName.slice(0, idx);
  return deploymentNames.has(candidate) ? candidate : undefined;
}

export function clusterStateToSnapshotResources(
  payload: SyncClusterStateDto,
): SnapshotResource[] {
  const resources: SnapshotResource[] = [];

  const deploymentNames = new Set((payload.deployments ?? []).map((d) => d.name));

  // ── Deployments ──────────────────────────────────────────────────────────
  for (const dep of payload.deployments ?? []) {
    const selector = dep.selector ?? {};
    resources.push({
      kind: "Deployment",
      metadata: {
        name: dep.name,
        namespace: dep.namespace,
        labels: dep.labels ?? {},
      },
      spec: {
        replicas: dep.replicas,
        selector: { matchLabels: selector },
        // pod-template labels drive PDB/NetworkPolicy selector matching
        template: { metadata: { labels: selector } },
      },
      status: {
        replicas: dep.replicas,
        readyReplicas: dep.ready_replicas,
      },
    });
  }

  // ── Other workloads (StatefulSet, DaemonSet, ReplicaSet, Job, CronJob) ────
  const workloadGroups: Array<[string, typeof payload.statefulsets]> = [
    ["StatefulSet", payload.statefulsets],
    ["DaemonSet", payload.daemonsets],
    ["ReplicaSet", payload.replicasets],
    ["Job", payload.jobs],
    ["CronJob", payload.cronjobs],
  ];
  for (const [defaultKind, list] of workloadGroups) {
    for (const w of list ?? []) {
      const kind = w.kind || defaultKind;
      const ownerReferences =
        kind === "ReplicaSet"
          ? (() => {
              const owner = inferDeploymentOwner(w.name, deploymentNames);
              return owner
                ? [{ kind: "Deployment", name: owner }]
                : undefined;
            })()
          : undefined;
      resources.push({
        kind,
        metadata: {
          name: w.name,
          namespace: w.namespace,
          labels: {},
          ...(ownerReferences ? { ownerReferences } : {}),
        },
        spec: { replicas: w.desired },
        status: { replicas: w.desired, readyReplicas: w.ready },
      });
    }
  }

  // ── Pods ─────────────────────────────────────────────────────────────────
  for (const pod of payload.pods ?? []) {
    const ownerReferences =
      pod.owner_kind && pod.owner_name
        ? [{ kind: pod.owner_kind, name: pod.owner_name }]
        : undefined;
    resources.push({
      kind: "Pod",
      metadata: {
        name: pod.name,
        namespace: pod.namespace,
        labels: pod.labels ?? {},
        ...(ownerReferences ? { ownerReferences } : {}),
      },
      spec: {
        volumes: pod.volumes ?? [],
      },
      status: {
        phase: pod.phase,
        containerStatuses: (pod.containers ?? []).map((c) => ({
          name: c.name,
          ready: c.ready,
        })),
      },
    });
  }

  // ── Services ─────────────────────────────────────────────────────────────
  for (const svc of payload.services ?? []) {
    resources.push({
      kind: "Service",
      metadata: {
        name: svc.name,
        namespace: svc.namespace,
        labels: svc.labels ?? {},
      },
      spec: {
        selector: svc.selector ?? {},
        type: svc.type,
        ports: svc.ports ?? [],
      },
    });
  }

  // ── Ingresses (agent sends raw objects) ──────────────────────────────────
  for (const ing of payload.ingresses ?? []) {
    const meta = ing?.metadata ?? {};
    const name = meta.name ?? ing?.name;
    if (!name) continue;
    resources.push({
      kind: "Ingress",
      metadata: {
        name,
        namespace: meta.namespace ?? ing?.namespace ?? "",
        labels: meta.labels ?? {},
      },
      spec: ing?.spec ?? {},
    });
  }

  // ── PVCs / PVs (uses edges) ──────────────────────────────────────────────
  for (const pvc of payload.pvcs ?? []) {
    resources.push({
      kind: "PersistentVolumeClaim",
      metadata: { name: pvc.name, namespace: pvc.namespace, labels: {} },
      spec: {
        volumeName: pvc.volume_name,
        storageClassName: pvc.storage_class,
      },
    });
  }
  for (const pv of payload.pvs ?? []) {
    resources.push({
      kind: "PersistentVolume",
      metadata: { name: pv.name, namespace: "", labels: {} },
      spec: { storageClassName: pv.storage_class },
    });
  }

  return resources;
}
