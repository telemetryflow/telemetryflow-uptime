import { Test, TestingModule } from '@nestjs/testing';
import { ListNodesHandler } from '../application/handlers/ListNodes.handler';
import { ListNodesQuery } from '../application/queries';
import { NODE_REPOSITORY } from '../domain/repositories';

const CLUSTER_ID = '223e4567-e89b-12d3-a456-426614174001';
const ORG_ID = '123e4567-e89b-12d3-a456-426614174000';

function makeNode(overrides: Partial<Record<string, any>> = {}) {
  return {
    getId: () => overrides.id ?? 'node-1',
    getClusterId: () => overrides.clusterId ?? CLUSTER_ID,
    getName: () => overrides.name ?? 'node-1',
    getUid: () => overrides.uid ?? 'uid-node-1',
    getStatus: () => overrides.status ?? 'Ready',
    getRoles: () => overrides.roles ?? ['control-plane'],
    getKubernetesVersion: () => overrides.kubernetesVersion ?? 'v1.28.0',
    getOsImage: () => overrides.osImage ?? 'Ubuntu 22.04',
    getContainerRuntime: () => overrides.containerRuntime ?? 'containerd://1.7.0',
    getCpuCapacity: () => overrides.cpuCapacity ?? '4',
    getMemoryCapacity: () => overrides.memoryCapacity ?? '8Gi',
    getPodCapacity: () => overrides.podCapacity ?? '110',
    getLabels: () => overrides.labels ?? {},
    getAnnotations: () => overrides.annotations ?? {},
    getConditions: () => overrides.conditions ?? [],
    getCreatedAt: () => overrides.createdAt ?? new Date(),
    getUpdatedAt: () => overrides.updatedAt ?? new Date(),
  };
}

describe('ListNodesHandler', () => {
  let handler: ListNodesHandler;
  let nodeRepo: any;

  beforeEach(async () => {
    nodeRepo = {
      findAll: jest.fn().mockResolvedValue([makeNode(), makeNode({ id: 'node-2', name: 'node-2' })]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListNodesHandler,
        { provide: NODE_REPOSITORY, useValue: nodeRepo },
      ],
    }).compile();

    handler = module.get<ListNodesHandler>(ListNodesHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should return list of nodes for a cluster', async () => {
    const query = new ListNodesQuery(CLUSTER_ID, ORG_ID);
    const result = await handler.execute(query);

    expect(result).toHaveLength(2);
    expect(nodeRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ clusterId: CLUSTER_ID }),
    );
  });

  it('should scope query to the provided clusterId', async () => {
    const otherClusterId = '999e4567-e89b-12d3-a456-426614174099';
    const query = new ListNodesQuery(otherClusterId, ORG_ID);
    await handler.execute(query);

    expect(nodeRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ clusterId: otherClusterId }),
    );
  });

  it('should pass status filter to repository', async () => {
    const query = new ListNodesQuery(CLUSTER_ID, ORG_ID, 'Ready');
    await handler.execute(query);

    expect(nodeRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ clusterId: CLUSTER_ID, status: 'Ready' }),
    );
  });

  it('should pass name filter to repository', async () => {
    const query = new ListNodesQuery(CLUSTER_ID, ORG_ID, undefined, 'node-1');
    await handler.execute(query);

    expect(nodeRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ clusterId: CLUSTER_ID, name: 'node-1' }),
    );
  });

  it('should map domain node to DTO correctly', async () => {
    const query = new ListNodesQuery(CLUSTER_ID, ORG_ID);
    const result = await handler.execute(query);

    const node = result[0];
    expect(node.id).toBe('node-1');
    expect(node.clusterId).toBe(CLUSTER_ID);
    expect(node.name).toBe('node-1');
    expect(node.uid).toBe('uid-node-1');
    expect(node.status).toBe('Ready');
    expect(node.roles).toEqual(['control-plane']);
    expect(node.kubernetesVersion).toBe('v1.28.0');
    expect(node.osImage).toBe('Ubuntu 22.04');
    expect(node.containerRuntime).toBe('containerd://1.7.0');
    expect(node.cpuCapacity).toBe('4');
    expect(node.memoryCapacity).toBe('8Gi');
    expect(node.podCapacity).toBe('110');
  });

  it('should return empty array when no nodes found', async () => {
    nodeRepo.findAll.mockResolvedValue([]);

    const query = new ListNodesQuery(CLUSTER_ID, ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual([]);
  });

  it('should not mix nodes from different clusters', async () => {
    const clusterAId = 'aaa-cluster';
    const clusterBId = 'bbb-cluster';

    nodeRepo.findAll.mockImplementation(({ clusterId }: { clusterId: string }) => {
      if (clusterId === clusterAId) return Promise.resolve([makeNode({ id: 'a-node', clusterId: clusterAId })]);
      if (clusterId === clusterBId) return Promise.resolve([makeNode({ id: 'b-node', clusterId: clusterBId })]);
      return Promise.resolve([]);
    });

    const resultA = await handler.execute(new ListNodesQuery(clusterAId, ORG_ID));
    const resultB = await handler.execute(new ListNodesQuery(clusterBId, ORG_ID));

    expect(resultA).toHaveLength(1);
    expect(resultA[0].id).toBe('a-node');
    expect(resultB).toHaveLength(1);
    expect(resultB[0].id).toBe('b-node');
  });
});
