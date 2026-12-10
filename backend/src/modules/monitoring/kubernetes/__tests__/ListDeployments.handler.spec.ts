import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ListDeploymentsHandler } from '../application/handlers/ListDeployments.handler';
import { ListDeploymentsQuery } from '../application/queries';
import { DEPLOYMENT_REPOSITORY } from '../domain/repositories';

const ORG_ID = '123e4567-e89b-12d3-a456-426614174000';
const CLUSTER_ID = '223e4567-e89b-12d3-a456-426614174001';
const NS_ID = '323e4567-e89b-12d3-a456-426614174002';

function makeDeployment(overrides: Partial<Record<string, any>> = {}) {
  return {
    getId: () => overrides.id ?? 'dep-1',
    getClusterId: () => overrides.clusterId ?? CLUSTER_ID,
    getNamespaceId: () => overrides.namespaceId !== undefined ? overrides.namespaceId : NS_ID,
    getOrganizationId: () => overrides.organizationId ?? ORG_ID,
    getName: () => overrides.name ?? 'my-deployment',
    getUid: () => overrides.uid ?? 'uid-1',
    getReplicas: () => overrides.replicas ?? 3,
    getReadyReplicas: () => overrides.readyReplicas ?? 3,
    getAvailableReplicas: () => overrides.availableReplicas ?? 3,
    getUnavailableReplicas: () => overrides.unavailableReplicas ?? 0,
    getUpdatedReplicas: () => overrides.updatedReplicas ?? 3,
    getStrategy: () => overrides.strategy ?? 'RollingUpdate',
    getContainers: () => overrides.containers ?? [],
    getLabels: () => overrides.labels ?? {},
    getAnnotations: () => overrides.annotations ?? {},
    getSelector: () => overrides.selector ?? {},
    getConditions: () => overrides.conditions ?? [],
    getHealthStatus: () => overrides.healthStatus ?? 'healthy',
    getReadinessPercentage: () => overrides.readinessPercentage ?? 100,
    getCreatedAt: () => overrides.createdAt ?? new Date(),
    getUpdatedAt: () => overrides.updatedAt ?? new Date(),
  };
}

describe('ListDeploymentsHandler', () => {
  let handler: ListDeploymentsHandler;
  let deploymentRepo: any;
  let dataSource: any;

  beforeEach(async () => {
    deploymentRepo = {
      findAll: jest.fn().mockResolvedValue({
        deployments: [makeDeployment()],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      }),
    };

    dataSource = {
      query: jest.fn().mockResolvedValue([{ id: NS_ID, name: 'default' }]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListDeploymentsHandler,
        { provide: DEPLOYMENT_REPOSITORY, useValue: deploymentRepo },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    handler = module.get<ListDeploymentsHandler>(ListDeploymentsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should return paginated deployment list', async () => {
    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    const result = await handler.execute(query);

    expect(result.deployments).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(1);
  });

  it('should pass filter params to repository', async () => {
    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 2, 10, NS_ID, 'my-dep', 'healthy');
    await handler.execute(query);

    expect(deploymentRepo.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        clusterId: CLUSTER_ID,
        organizationId: ORG_ID,
        namespaceId: NS_ID,
        name: 'my-dep',
        status: 'healthy',
      }),
      expect.objectContaining({ page: 2, limit: 10 }),
    );
  });

  it('should resolve namespace names via batch SQL query', async () => {
    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    const result = await handler.execute(query);

    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining('kubernetes_namespaces'),
      expect.arrayContaining([[NS_ID]]),
    );
    expect(result.deployments[0].namespaceName).toBe('default');
  });

  it('should skip namespace SQL query when no deployments have namespaceId', async () => {
    deploymentRepo.findAll.mockResolvedValue({
      deployments: [makeDeployment({ namespaceId: null })],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    await handler.execute(query);

    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('should return empty list when no deployments found', async () => {
    deploymentRepo.findAll.mockResolvedValue({
      deployments: [],
      total: 0,
      page: 1,
      limit: 20,
      totalPages: 0,
    });

    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    const result = await handler.execute(query);

    expect(result.deployments).toHaveLength(0);
    expect(result.total).toBe(0);
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('should map deployment domain object to DTO correctly', async () => {
    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    const result = await handler.execute(query);

    const dep = result.deployments[0];
    expect(dep.id).toBe('dep-1');
    expect(dep.clusterId).toBe(CLUSTER_ID);
    expect(dep.namespaceId).toBe(NS_ID);
    expect(dep.namespaceName).toBe('default');
    expect(dep.name).toBe('my-deployment');
    expect(dep.replicas).toBe(3);
    expect(dep.readyReplicas).toBe(3);
    expect(dep.healthStatus).toBe('healthy');
    expect(dep.readinessPercentage).toBe(100);
  });

  it('should deduplicate namespace IDs before batch query', async () => {
    deploymentRepo.findAll.mockResolvedValue({
      deployments: [
        makeDeployment({ id: 'dep-1', namespaceId: NS_ID }),
        makeDeployment({ id: 'dep-2', namespaceId: NS_ID }),
        makeDeployment({ id: 'dep-3', namespaceId: NS_ID }),
      ],
      total: 3,
      page: 1,
      limit: 20,
      totalPages: 1,
    });

    const query = new ListDeploymentsQuery(CLUSTER_ID, ORG_ID, 1, 20);
    await handler.execute(query);

    const callArgs = dataSource.query.mock.calls[0];
    expect(callArgs[1][0]).toHaveLength(1);
    expect(callArgs[1][0][0]).toBe(NS_ID);
  });
});
