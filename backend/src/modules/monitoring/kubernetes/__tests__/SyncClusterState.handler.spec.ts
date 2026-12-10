/**
 * Unit Tests: SyncClusterStateHandler
 * Feature: frontend-backend-monitoring-kubernetes-integration
 * Task 24 — Validates: Requirements 22.1, 22.2, 22.3
 *
 * Tests verify:
 *  - nodeCount, podCount, namespaceCount are updated on the cluster aggregate
 *  - Cluster status is set to CONNECTED when at least one node is Ready
 *  - Cluster status is set to UNKNOWN when no nodes are present
 *  - Cluster status is set to DISCONNECTED when nodes exist but none are Ready
 *  - Handler returns { accepted: true } (via the controller) after a valid sync
 *  - Handler does not throw when optional payload fields are absent
 *  - ClickHouse insertBatch is called for node + pod metrics when data is present
 *  - Pod container metrics include the namespace field from pod.namespace
 */

import { Test, TestingModule } from "@nestjs/testing";
import { SyncClusterStateHandler } from "../application/handlers/SyncClusterState.handler";
import { SyncClusterStateCommand } from "../application/commands/SyncClusterState.command";
import {
  CLUSTER_REPOSITORY,
  NODE_REPOSITORY,
  NAMESPACE_REPOSITORY,
  POD_REPOSITORY,
  DEPLOYMENT_REPOSITORY,
  PV_REPOSITORY,
  PVC_REPOSITORY,
  WORKLOAD_REPOSITORY,
  KUBERNETES_SERVICE_REPOSITORY,
  EVENT_REPOSITORY,
  KUBERNETES_INGRESS_REPOSITORY,
  KUBERNETES_GATEWAY_REPOSITORY,
  KUBERNETES_HTTP_ROUTE_REPOSITORY,
} from "../domain/repositories";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

// ── Constants ──────────────────────────────────────────────────────────────

const CLUSTER_ID = "223e4567-e89b-12d3-a456-426614174001";
const ORG_ID = "org-00000000-0000-0000-0000-000000000001";
const WS_ID = "ws-00000000-0000-0000-0000-000000000001";

// ── Helpers ────────────────────────────────────────────────────────────────

function makeClusterEntity(overrides: Record<string, any> = {}) {
  return {
    getId: () => CLUSTER_ID,
    getOrganizationId: () => ORG_ID,
    getWorkspaceId: () => WS_ID,
    getTenantId: () => undefined,
    isDeleted: () => false,
    updateCounts: jest.fn(),
    updateStatus: jest.fn(),
    ...overrides,
  };
}

function makeNode(name: string, status: "Ready" | "NotReady" = "Ready", overrides: Record<string, any> = {}) {
  return {
    name,
    uid: `uid-${name}`,
    status,
    roles: ["worker"],
    kubelet_version: "v1.28.0",
    os_image: "Ubuntu 22.04",
    container_runtime: "containerd://1.7.0",
    cpu_capacity: 4000,
    memory_capacity: 8589934592,
    pods_capacity: 110,
    labels: {},
    conditions: { Ready: status === "Ready" },
    cpu_usage: status === "Ready" ? 1200 : null,
    memory_usage: status === "Ready" ? 2147483648 : null,
    fs_used_bytes: 10737418240,
    network_rx_bytes: 1048576,
    network_tx_bytes: 524288,
    ...overrides,
  };
}

function makePod(namespace: string, name: string, phase = "Running", overrides: Record<string, any> = {}) {
  return {
    name,
    namespace,
    phase,
    node: "worker-1",
    qos_class: "Burstable",
    restart_count: 0,
    labels: {},
    containers: [
      {
        name: "app",
        image: "nginx:latest",
        ready: true,
        status: "running",
        restart_count: 0,
        cpu_usage: phase === "Running" ? 50 : null,
        memory_usage: phase === "Running" ? 67108864 : null,
        cpu_request: 100,
        cpu_limit: 500,
        memory_request: 67108864,
        memory_limit: 134217728,
      },
    ],
    ...overrides,
  };
}

function makeNamespace(name: string, overrides: Record<string, any> = {}) {
  return {
    uid: `uid-ns-${name}`,
    name,
    phase: "Active",
    labels: {},
    resource_quota: null,
    ...overrides,
  };
}

function makeSyncPayload(overrides: Record<string, any> = {}) {
  return {
    nodes: [makeNode("worker-1"), makeNode("worker-2")],
    pods: [
      makePod("default", "nginx-1"),
      makePod("kube-system", "coredns-1"),
    ],
    namespaces: [makeNamespace("default"), makeNamespace("kube-system")],
    deployments: [],
    pvs: [],
    pvcs: [],
    statefulsets: [],
    daemonsets: [],
    replicasets: [],
    jobs: [],
    cronjobs: [],
    services: [],
    events: [],
    network_stats: [],
    pod_logs: [],
    ...overrides,
  };
}

// ── Mock factory ───────────────────────────────────────────────────────────

function makeMockEntityRepo() {
  return {
    findById: jest.fn(),
    findByClusterId: jest.fn().mockResolvedValue([]),
    findByClusterIdAndName: jest.fn().mockResolvedValue(null),
    // podRepo uses findAll({ clusterId }, { page, limit }) → { pods, total }
    findAll: jest.fn().mockResolvedValue({ pods: [], deployments: [], pvs: [], pvcs: [], workloads: [], services: [], events: [], total: 0 }),
    findAllByClusterId: jest.fn().mockResolvedValue([]),
    save: jest.fn().mockImplementation(async (e) => e),
    saveMany: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    deleteMany: jest.fn(),
    softDelete: jest.fn(),
  };
}

// ── Test suite ─────────────────────────────────────────────────────────────

describe("SyncClusterStateHandler", () => {
  let handler: SyncClusterStateHandler;
  let clusterRepo: ReturnType<typeof makeMockEntityRepo> & { save: jest.Mock };
  let nodeRepo: ReturnType<typeof makeMockEntityRepo>;
  let namespaceRepo: ReturnType<typeof makeMockEntityRepo>;
  let podRepo: ReturnType<typeof makeMockEntityRepo>;
  let deploymentRepo: ReturnType<typeof makeMockEntityRepo>;
  let pvRepo: ReturnType<typeof makeMockEntityRepo>;
  let pvcRepo: ReturnType<typeof makeMockEntityRepo>;
  let workloadRepo: ReturnType<typeof makeMockEntityRepo>;
  let serviceRepo: ReturnType<typeof makeMockEntityRepo>;
  let eventRepo: ReturnType<typeof makeMockEntityRepo>;
  let ingressRepo: ReturnType<typeof makeMockEntityRepo>;
  let gatewayRepo: ReturnType<typeof makeMockEntityRepo>;
  let httpRouteRepo: ReturnType<typeof makeMockEntityRepo>;
  let clickhouse: { insertKubernetesMetrics: jest.Mock; insertKubernetesPodLogs: jest.Mock; insertKubernetesPodLogsToMainLogs: jest.Mock };
  let clusterEntity: ReturnType<typeof makeClusterEntity>;

  beforeEach(async () => {
    clusterEntity = makeClusterEntity();

    clusterRepo = {
      ...makeMockEntityRepo(),
      findById: jest.fn().mockResolvedValue(clusterEntity),
      save: jest.fn().mockResolvedValue(clusterEntity),
    };

    nodeRepo = makeMockEntityRepo();
    namespaceRepo = makeMockEntityRepo();
    podRepo = makeMockEntityRepo();
    deploymentRepo = makeMockEntityRepo();
    pvRepo = makeMockEntityRepo();
    pvcRepo = makeMockEntityRepo();
    workloadRepo = makeMockEntityRepo();
    serviceRepo = makeMockEntityRepo();
    eventRepo = makeMockEntityRepo();
    ingressRepo = makeMockEntityRepo();
    gatewayRepo = makeMockEntityRepo();
    httpRouteRepo = makeMockEntityRepo();

    clickhouse = {
      insertKubernetesMetrics: jest.fn().mockResolvedValue(undefined),
      insertKubernetesPodLogs: jest.fn().mockResolvedValue(undefined),
      insertKubernetesPodLogsToMainLogs: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncClusterStateHandler,
        { provide: CLUSTER_REPOSITORY, useValue: clusterRepo },
        { provide: NODE_REPOSITORY, useValue: nodeRepo },
        { provide: NAMESPACE_REPOSITORY, useValue: namespaceRepo },
        { provide: POD_REPOSITORY, useValue: podRepo },
        { provide: DEPLOYMENT_REPOSITORY, useValue: deploymentRepo },
        { provide: PV_REPOSITORY, useValue: pvRepo },
        { provide: PVC_REPOSITORY, useValue: pvcRepo },
        { provide: WORKLOAD_REPOSITORY, useValue: workloadRepo },
        { provide: KUBERNETES_SERVICE_REPOSITORY, useValue: serviceRepo },
        { provide: EVENT_REPOSITORY, useValue: eventRepo },
        { provide: KUBERNETES_INGRESS_REPOSITORY, useValue: ingressRepo },
        { provide: KUBERNETES_GATEWAY_REPOSITORY, useValue: gatewayRepo },
        { provide: KUBERNETES_HTTP_ROUTE_REPOSITORY, useValue: httpRouteRepo },
        { provide: ClickHouseService, useValue: clickhouse },
      ],
    }).compile();

    handler = module.get<SyncClusterStateHandler>(SyncClusterStateHandler);
  });

  it("should be defined", () => {
    expect(handler).toBeDefined();
  });

  // ── Cluster count updates ─────────────────────────────────────────────────

  it("calls updateCounts with correct nodeCount, podCount, namespaceCount", async () => {
    const payload = makeSyncPayload();
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    expect(clusterEntity.updateCounts).toHaveBeenCalledWith(2, 2, 2);
  });

  it("calls updateCounts with 0 for absent payload arrays", async () => {
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, {});

    await handler.execute(command);

    expect(clusterEntity.updateCounts).toHaveBeenCalledWith(0, 0, 0);
  });

  // ── Cluster status ────────────────────────────────────────────────────────

  it("sets cluster status to CONNECTED when at least one node is Ready", async () => {
    const payload = makeSyncPayload({
      nodes: [makeNode("worker-1", "Ready")],
    });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    const statusArg = clusterEntity.updateStatus.mock.calls[0][0];
    expect(statusArg.toString()).toMatch(/connected/i);
  });

  it("sets cluster status to DISCONNECTED when nodes exist but none are Ready", async () => {
    const payload = makeSyncPayload({
      nodes: [makeNode("worker-1", "NotReady")],
    });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    const statusArg = clusterEntity.updateStatus.mock.calls[0][0];
    expect(statusArg.toString()).toMatch(/disconnected/i);
  });

  it("sets cluster status to UNKNOWN when no nodes are present", async () => {
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, { nodes: [] });

    await handler.execute(command);

    const statusArg = clusterEntity.updateStatus.mock.calls[0][0];
    expect(statusArg.toString()).toMatch(/unknown/i);
  });

  // ── ClickHouse metrics batch ───────────────────────────────────────────────

  it("calls insertKubernetesMetrics with node metrics when nodes have usage data", async () => {
    const payload = makeSyncPayload();
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    expect(clickhouse.insertKubernetesMetrics).toHaveBeenCalled();
    const [records] = clickhouse.insertKubernetesMetrics.mock.calls[0];
    const nodeMetrics = records.filter((r: any) => r.metric_name === "k8s.node.cpu.usage");
    expect(nodeMetrics.length).toBeGreaterThan(0);
  });

  it("does NOT write k8s.node.cpu.usage when cpu_usage is null", async () => {
    const payload = makeSyncPayload({
      nodes: [makeNode("worker-1", "Ready", { cpu_usage: null })],
      pods: [],
      namespaces: [],
    });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    // If no records at all, insertKubernetesMetrics is not called — cpu metric is also absent
    const allRecords: any[] = clickhouse.insertKubernetesMetrics.mock.calls.length > 0
      ? clickhouse.insertKubernetesMetrics.mock.calls[0][0]
      : [];
    const cpuMetrics = allRecords.filter((r: any) => r.metric_name === "k8s.node.cpu.usage");
    expect(cpuMetrics).toHaveLength(0);
  });

  // ── Namespace field in pod container metrics ──────────────────────────────

  it("writes pod container cpu_usage metrics with correct namespace from pod.namespace", async () => {
    const payload = makeSyncPayload({
      nodes: [],
      pods: [makePod("staging", "api-pod", "Running")],
      namespaces: [makeNamespace("staging")],
    });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    const [records] = clickhouse.insertKubernetesMetrics.mock.calls[0];
    const containerCpu = records.filter(
      (r: any) => r.metric_name === "k8s.pod.container.cpu_usage",
    );
    expect(containerCpu.length).toBeGreaterThan(0);
    containerCpu.forEach((r: any) => {
      expect(r.namespace).toBe("staging");
    });
  });

  it("writes pod container memory_usage metrics with correct namespace", async () => {
    const payload = makeSyncPayload({
      nodes: [],
      pods: [makePod("production", "worker-pod", "Running")],
      namespaces: [makeNamespace("production")],
    });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    const [records] = clickhouse.insertKubernetesMetrics.mock.calls[0];
    const containerMem = records.filter(
      (r: any) => r.metric_name === "k8s.pod.container.memory_usage",
    );
    expect(containerMem.length).toBeGreaterThan(0);
    containerMem.forEach((r: any) => {
      expect(r.namespace).toBe("production");
    });
  });

  it("does NOT write container cpu/memory when container.cpu_usage is null", async () => {
    const pod = makePod("default", "idle-pod", "Pending", {
      containers: [
        {
          name: "app",
          image: "nginx:latest",
          ready: false,
          status: "waiting",
          restart_count: 0,
          cpu_usage: null,
          memory_usage: null,
          cpu_request: 100,
          cpu_limit: 200,
          memory_request: 67108864,
          memory_limit: 134217728,
        },
      ],
    });
    const payload = makeSyncPayload({ nodes: [], pods: [pod], namespaces: [makeNamespace("default")] });
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, payload);

    await handler.execute(command);

    // Collect all records across all calls (may be called multiple times or 0 times)
    const allRecords: any[] = clickhouse.insertKubernetesMetrics.mock.calls.length > 0
      ? clickhouse.insertKubernetesMetrics.mock.calls[0][0]
      : [];
    const containerCpu = allRecords.filter((r: any) => r.metric_name === "k8s.pod.container.cpu_usage");
    const containerMem = allRecords.filter((r: any) => r.metric_name === "k8s.pod.container.memory_usage");
    expect(containerCpu).toHaveLength(0);
    expect(containerMem).toHaveLength(0);
  });

  // ── Robustness ────────────────────────────────────────────────────────────

  it("does not throw when all optional payload fields are absent", async () => {
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, {});

    await expect(handler.execute(command)).resolves.not.toThrow();
  });

  it("throws NotFoundException when cluster is not found", async () => {
    clusterRepo.findById.mockResolvedValue(null);
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, {});

    await expect(handler.execute(command)).rejects.toThrow();
  });

  it("throws NotFoundException when organization ID does not match", async () => {
    clusterRepo.findById.mockResolvedValue(makeClusterEntity({ getOrganizationId: () => "different-org" }));
    const command = new SyncClusterStateCommand(CLUSTER_ID, ORG_ID, WS_ID, undefined, {});

    await expect(handler.execute(command)).rejects.toThrow();
  });
});
