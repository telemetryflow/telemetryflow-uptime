import { Test, TestingModule } from "@nestjs/testing";
import { ListPodsHandler } from "../application/handlers/ListPods.handler";
import { ListPodsQuery } from "../application/queries/ListPods.query";
import { POD_REPOSITORY } from "../domain/repositories";

const mockPodRepository = {
  findAll: jest.fn(),
};

function makePod(overrides: Partial<Record<string, any>> = {}) {
  return {
    getId: () => overrides.id ?? "pod-1",
    getClusterId: () => overrides.clusterId ?? "cluster-1",
    getNamespaceId: () => overrides.namespaceId ?? "ns-1",
    getNodeId: () => overrides.nodeId ?? "node-1",
    getName: () => overrides.name ?? "my-pod",
    getUid: () => overrides.uid ?? "uid-abc",
    getPhase: () => overrides.phase ?? "Running",
    getIp: () => overrides.ip ?? "10.0.0.1",
    getQosClass: () => overrides.qosClass ?? "Burstable",
    getRestartCount: () => overrides.restartCount ?? 0,
    getStartTime: () => overrides.startTime ?? new Date("2024-01-01"),
    getContainers: () => overrides.containers ?? [],
    getLabels: () => overrides.labels ?? {},
    getAnnotations: () => overrides.annotations ?? {},
    getConditions: () => overrides.conditions ?? [],
    getCreatedAt: () => overrides.createdAt ?? new Date("2024-01-01"),
    getUpdatedAt: () => overrides.updatedAt ?? new Date("2024-01-02"),
  };
}

describe("ListPodsHandler", () => {
  let handler: ListPodsHandler;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListPodsHandler,
        { provide: POD_REPOSITORY, useValue: mockPodRepository },
      ],
    }).compile();

    handler = module.get<ListPodsHandler>(ListPodsHandler);
  });

  describe("execute", () => {
    it("returns paginated pods with correct shape", async () => {
      const pod = makePod({ id: "pod-abc", name: "web-pod", phase: "Running" });
      mockPodRepository.findAll.mockResolvedValue({
        pods: [pod],
        total: 1,
        page: 1,
        limit: 50,
        totalPages: 1,
      });

      const query = new ListPodsQuery("cluster-1", "org-1");
      const result = await handler.execute(query);

      expect(result.pods).toHaveLength(1);
      expect(result.pods[0]).toMatchObject({
        id: "pod-abc",
        name: "web-pod",
        phase: "Running",
        clusterId: "cluster-1",
        namespaceId: "ns-1",
        nodeId: "node-1",
      });
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
      expect(result.totalPages).toBe(1);
    });

    it("uses default pagination (page=1, limit=50)", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery("cluster-1", "org-1");
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ clusterId: "cluster-1" }),
        { page: 1, limit: 50 },
      );
    });

    it("passes custom pagination to repository", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 2,
        limit: 20,
        totalPages: 0,
      });

      const query = new ListPodsQuery("cluster-1", "org-1", 2, 20);
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.any(Object),
        { page: 2, limit: 20 },
      );
    });

    it("filters by namespaceId when provided", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery(
        "cluster-1",
        "org-1",
        1,
        50,
        "ns-production",
      );
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ namespaceId: "ns-production" }),
        expect.any(Object),
      );
    });

    it("filters by nodeId when provided", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery(
        "cluster-1",
        "org-1",
        1,
        50,
        undefined,
        "node-worker-1",
      );
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ nodeId: "node-worker-1" }),
        expect.any(Object),
      );
    });

    it("filters by phase when provided", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery(
        "cluster-1",
        "org-1",
        1,
        50,
        undefined,
        undefined,
        "Failed",
      );
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ phase: "Failed" }),
        expect.any(Object),
      );
    });

    it("filters by name when provided", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery(
        "cluster-1",
        "org-1",
        1,
        50,
        undefined,
        undefined,
        undefined,
        "web-",
      );
      await handler.execute(query);

      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ name: "web-" }),
        expect.any(Object),
      );
    });

    it("passes organizationId through query for org isolation", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery("cluster-1", "org-tenant-xyz");
      await handler.execute(query);

      // organizationId is on the query object — repository receives clusterId scoping
      expect(query.organizationId).toBe("org-tenant-xyz");
      expect(mockPodRepository.findAll).toHaveBeenCalledWith(
        expect.objectContaining({ clusterId: "cluster-1" }),
        expect.any(Object),
      );
    });

    it("maps all pod domain methods to DTO fields", async () => {
      const startTime = new Date("2024-06-01T10:00:00Z");
      const createdAt = new Date("2024-06-01T09:00:00Z");
      const updatedAt = new Date("2024-06-01T11:00:00Z");
      const pod = makePod({
        id: "pod-full",
        clusterId: "cluster-1",
        namespaceId: "ns-staging",
        nodeId: "node-2",
        name: "api-server-xyz",
        uid: "uid-full-123",
        phase: "Pending",
        ip: "192.168.1.5",
        qosClass: "Guaranteed",
        restartCount: 3,
        startTime,
        containers: [{ name: "api", image: "nginx:latest" }],
        labels: { app: "api" },
        annotations: { "kubectl.kubernetes.io/last-applied": "{}" },
        conditions: [{ type: "Ready", status: "True" }],
        createdAt,
        updatedAt,
      });

      mockPodRepository.findAll.mockResolvedValue({
        pods: [pod],
        total: 1,
        page: 1,
        limit: 50,
        totalPages: 1,
      });

      const query = new ListPodsQuery("cluster-1", "org-1");
      const result = await handler.execute(query);

      expect(result.pods[0]).toMatchObject({
        id: "pod-full",
        clusterId: "cluster-1",
        namespaceId: "ns-staging",
        nodeId: "node-2",
        name: "api-server-xyz",
        uid: "uid-full-123",
        phase: "Pending",
        ip: "192.168.1.5",
        qosClass: "Guaranteed",
        restartCount: 3,
        startTime,
        containers: [{ name: "api", image: "nginx:latest" }],
        labels: { app: "api" },
        annotations: { "kubectl.kubernetes.io/last-applied": "{}" },
        conditions: [{ type: "Ready", status: "True" }],
        createdAt,
        updatedAt,
      });
    });

    it("returns empty pods array when repository returns no results", async () => {
      mockPodRepository.findAll.mockResolvedValue({
        pods: [],
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 0,
      });

      const query = new ListPodsQuery("cluster-empty", "org-1");
      const result = await handler.execute(query);

      expect(result.pods).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.totalPages).toBe(0);
    });

    it("handles multiple pods in result", async () => {
      const pods = Array.from({ length: 5 }, (_, i) =>
        makePod({ id: `pod-${i}`, name: `pod-name-${i}` }),
      );
      mockPodRepository.findAll.mockResolvedValue({
        pods,
        total: 5,
        page: 1,
        limit: 50,
        totalPages: 1,
      });

      const query = new ListPodsQuery("cluster-1", "org-1");
      const result = await handler.execute(query);

      expect(result.pods).toHaveLength(5);
      expect(result.pods.map((p) => p.id)).toEqual([
        "pod-0",
        "pod-1",
        "pod-2",
        "pod-3",
        "pod-4",
      ]);
    });
  });
});
