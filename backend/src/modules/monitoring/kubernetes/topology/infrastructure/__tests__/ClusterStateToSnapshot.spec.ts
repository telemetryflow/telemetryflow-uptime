import { clusterStateToSnapshotResources } from "../mappers/ClusterStateToSnapshot";
import { TopologyBuilder } from "../../domain/services/TopologyBuilder";
import type { SyncClusterStateDto } from "@/modules/monitoring/kubernetes/presentation/dto/SyncClusterState.dto";

describe("clusterStateToSnapshotResources", () => {
  const payload: SyncClusterStateDto = {
    namespaces: [{ name: "shop", phase: "Active" }],
    deployments: [
      {
        name: "web",
        namespace: "shop",
        replicas: 2,
        ready_replicas: 2,
        available_replicas: 2,
        unavailable_replicas: 0,
        updated_replicas: 2,
        labels: { app: "web" },
        selector: { app: "web" },
      },
    ],
    replicasets: [
      {
        kind: "ReplicaSet",
        name: "web-5d9f7c",
        namespace: "shop",
        desired: 2,
        current: 2,
        ready: 2,
      },
    ],
    pods: [
      {
        name: "web-5d9f7c-aaaaa",
        namespace: "shop",
        phase: "Running",
        restart_count: 0,
        containers: [{ name: "web", image: "web:1", ready: true, restart_count: 0, status: "running" }],
        labels: { app: "web" },
        owner_kind: "ReplicaSet",
        owner_name: "web-5d9f7c",
      },
    ],
    services: [
      {
        name: "web-svc",
        namespace: "shop",
        type: "ClusterIP",
        selector: { app: "web" },
        endpoint_count: 1,
      },
    ],
    ingresses: [
      {
        metadata: { name: "web-ing", namespace: "shop" },
        spec: { rules: [{ http: { paths: [{ backend: { service: { name: "web-svc" } } }] } }] },
      },
    ],
  };

  it("maps workloads, pods, services and ingresses to SnapshotResource[]", () => {
    const resources = clusterStateToSnapshotResources(payload);
    const kinds = resources.map((r) => r.kind).sort();
    expect(kinds).toEqual(["Deployment", "Ingress", "Pod", "ReplicaSet", "Service"]);

    const rs = resources.find((r) => r.kind === "ReplicaSet");
    // ReplicaSet name `web-5d9f7c` should recover its Deployment owner `web`.
    expect(rs?.metadata.ownerReferences).toEqual([{ kind: "Deployment", name: "web" }]);

    const pod = resources.find((r) => r.kind === "Pod");
    expect(pod?.metadata.ownerReferences).toEqual([{ kind: "ReplicaSet", name: "web-5d9f7c" }]);
    expect(pod?.status?.phase).toBe("Running");
  });

  it("produces a connected topology through the builder", () => {
    const resources = clusterStateToSnapshotResources(payload);
    const topology = new TopologyBuilder(resources, {
      clusterId: "c1",
      viewMode: "resources",
      showPolicyEffect: false,
    }).build();

    const edgeTypes = new Set(topology.edges.map((e) => e.type));
    // manages: Deployment->ReplicaSet, ReplicaSet->Pod; exposes: Service->Pod; routes-to: Ingress->Service
    expect(edgeTypes.has("manages")).toBe(true);
    expect(edgeTypes.has("exposes")).toBe(true);
    expect(edgeTypes.has("routes-to")).toBe(true);
    expect(topology.nodes.length).toBe(5);
  });

  it("returns an empty array for an empty payload", () => {
    expect(clusterStateToSnapshotResources({})).toEqual([]);
  });
});
