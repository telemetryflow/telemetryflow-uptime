import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ClusterController } from '../presentation/controllers/Cluster.controller';
import { RegisterClusterCommand, UpdateClusterCommand, DeregisterClusterCommand } from '../application/commands';
import { ListClustersQuery } from '../application/queries';
import { TfoApiKeyGuard } from '@/modules/monitoring/agent/presentation/guards/TfoApiKey.guard';

describe('ClusterController', () => {
  let controller: ClusterController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockClusterId = '123e4567-e89b-12d3-a456-426614174002';

  const mockUser = {
    userId: 'user-1',
    email: 'admin@telemetryflow.id',
    organizationId: mockOrganizationId,
    workspaceId: mockWorkspaceId,
    tenantId: null,
    roles: [],
  } as any;

  const mockClusterResponse = {
    id: mockClusterId,
    name: 'test-cluster',
    displayName: 'Test Kubernetes Cluster',
    apiServerUrl: 'https://k8s.telemetryflow.id:6443',
    version: '1.28.0',
    provider: 'eks',
    region: 'us-east-1',
    status: 'healthy',
    nodeCount: 3,
    podCount: 50,
    namespaceCount: 10,
    labels: {},
    annotations: {},
    organizationId: mockOrganizationId,
    workspaceId: mockWorkspaceId,
    tenantId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockCommandBus = { execute: jest.fn() };
    const mockQueryBus = { execute: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClusterController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: QueryBus, useValue: mockQueryBus },
      ],
    })
      .overrideGuard(TfoApiKeyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ClusterController>(ClusterController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('registerCluster', () => {
    it('should register a new cluster', async () => {
      const dto = {
        name: 'test-cluster',
        displayName: 'Test Kubernetes Cluster',
        apiServerUrl: 'https://k8s.telemetryflow.id:6443',
        version: '1.28.0',
        provider: 'eks',
        region: 'us-east-1',
      };

      commandBus.execute.mockResolvedValue(mockClusterId);

      const result = await controller.registerCluster(mockUser, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(RegisterClusterCommand),
      );
      expect(result).toEqual({ id: mockClusterId });
    });
  });

  describe('listClusters', () => {
    it('should return a list of clusters', async () => {
      const listResponse = {
        clusters: [mockClusterResponse],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(listResponse);

      const result = await controller.listClusters(mockUser, 1, 20);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListClustersQuery),
      );
      expect(result).toEqual(listResponse);
    });

    it('should filter clusters by provider', async () => {
      const listResponse = {
        clusters: [mockClusterResponse],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(listResponse);

      const result = await controller.listClusters(mockUser, 1, 10, 'eks');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListClustersQuery),
      );
      expect(result).toEqual(listResponse);
    });
  });

  describe('getCluster', () => {
    it('should return a single cluster by ID', async () => {
      queryBus.execute.mockResolvedValue(mockClusterResponse);

      const result = await controller.getCluster(mockUser, mockClusterId);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockClusterResponse);
    });
  });

  describe('updateCluster', () => {
    it('should update a cluster', async () => {
      const updateDto = {
        displayName: 'Updated Cluster Name',
        version: '1.29.0',
      };

      const updatedCluster = { ...mockClusterResponse, ...updateDto };
      commandBus.execute.mockResolvedValue(updatedCluster);

      const result = await controller.updateCluster(mockUser, mockClusterId, updateDto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(UpdateClusterCommand),
      );
      expect(result).toEqual(updatedCluster);
    });
  });

  describe('deregisterCluster', () => {
    it('should deregister a cluster', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.deregisterCluster(mockUser, mockClusterId);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(DeregisterClusterCommand),
      );
    });
  });

  describe('listNodes', () => {
    it('should return a list of nodes for a cluster', async () => {
      const mockNodes = {
        nodes: [
          {
            id: 'node-1',
            name: 'node-1',
            status: 'Ready',
            roles: ['worker'],
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(mockNodes);

      const result = await controller.listNodes(mockUser, mockClusterId, 1, 10);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockNodes);
    });
  });

  describe('listNamespaces', () => {
    it('should return a list of namespaces for a cluster', async () => {
      const mockNamespaces = {
        namespaces: [
          {
            id: 'ns-1',
            name: 'default',
            status: 'Active',
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(mockNamespaces);

      const result = await controller.listNamespaces(mockUser, mockClusterId);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockNamespaces);
    });
  });

  describe('listPods', () => {
    it('should return a list of pods for a cluster', async () => {
      const mockPods = {
        pods: [
          {
            id: 'pod-1',
            name: 'nginx-deployment-abc123',
            phase: 'Running',
            namespace: 'default',
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(mockPods);

      const result = await controller.listPods(mockUser, mockClusterId);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockPods);
    });
  });
});
