import 'reflect-metadata';
import { SyncK8sServicesHandler } from '../application/handlers/SyncK8sServices.handler';
import { IServiceRepository } from '../domain/repositories/IServiceRepository';
import { IServiceDependencyRepository } from '../domain/repositories/IServiceDependencyRepository';
import { ServiceEntity } from '../infrastructure/persistence/entities/Service.entity';
import { ServiceType, ServiceStatus } from '../domain/aggregates/Service';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeServiceEntity(overrides: Partial<ServiceEntity> = {}): ServiceEntity {
  return {
    id: 'svc-001',
    name: 'api.default',
    type: ServiceType.API,
    status: ServiceStatus.HEALTHY,
    namespace: 'default',
    tags: [],
    organizationId: ORG_ID,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as ServiceEntity;
}

function makeMockServiceRepo(): jest.Mocked<IServiceRepository> {
  return {
    findById: jest.fn(),
    findAll: jest.fn().mockResolvedValue([]),
    findByName: jest.fn(),
    create: jest.fn().mockResolvedValue(makeServiceEntity()),
    update: jest.fn().mockResolvedValue(makeServiceEntity()),
    delete: jest.fn(),
  };
}

function makeMockDependencyRepo(): jest.Mocked<IServiceDependencyRepository> {
  return {
    findByServiceId: jest.fn().mockResolvedValue([]),
    findAll: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<IServiceDependencyRepository>;
}

function makeDataSourceWithK8sServices(services: any[], ingresses: any[] = []) {
  return {
    query: jest.fn().mockImplementation((sql: string) => {
      if (sql.includes('kubernetes_services')) return Promise.resolve(services);
      if (sql.includes('kubernetes_ingresses')) return Promise.resolve(ingresses);
      return Promise.resolve([]);
    }),
    createQueryBuilder: jest.fn(),
  } as any;
}

describe('SyncK8sServicesHandler — execute', () => {
  let serviceRepo: jest.Mocked<IServiceRepository>;
  let dependencyRepo: jest.Mocked<IServiceDependencyRepository>;

  beforeEach(() => {
    serviceRepo = makeMockServiceRepo();
    dependencyRepo = makeMockDependencyRepo();
  });

  it('exits early when no k8s services found', async () => {
    const dataSource = makeDataSourceWithK8sServices([]);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);

    await handler.execute();

    expect(serviceRepo.findAll).not.toHaveBeenCalled();
    expect(serviceRepo.create).not.toHaveBeenCalled();
  });

  it('creates new service map entries for discovered k8s services', async () => {
    const k8sServices = [
      {
        id: 'k8s-svc-1',
        name: 'api-service',
        namespace: 'default',
        type: 'ClusterIP',
        cluster_ip: '10.0.0.1',
        external_ips: [],
        ports: [{ port: 8080, targetPort: 8080 }],
        selector: { app: 'api' },
        endpoint_count: 3,
        labels: { app: 'api' },
        organization_id: ORG_ID,
        cluster_id: 'cluster-1',
        cluster_name: 'prod-cluster',
      },
    ];

    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);

    await handler.execute();

    expect(serviceRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'api-service.default',
        namespace: 'default',
        organizationId: ORG_ID,
        status: 'healthy',
      }),
    );
  });

  it('updates existing service when already in service map', async () => {
    const k8sServices = [
      {
        id: 'k8s-svc-1',
        name: 'api-service',
        namespace: 'default',
        type: 'ClusterIP',
        cluster_ip: '10.0.0.1',
        external_ips: [],
        ports: [],
        selector: {},
        endpoint_count: 2,
        labels: {},
        organization_id: ORG_ID,
        cluster_id: 'cluster-1',
        cluster_name: 'prod-cluster',
      },
    ];

    const existingService = makeServiceEntity({ name: 'api-service.default', id: 'existing-id' });
    serviceRepo.findAll.mockResolvedValue([existingService]);

    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);

    await handler.execute();

    expect(serviceRepo.update).toHaveBeenCalledWith(
      'existing-id',
      expect.objectContaining({ status: 'healthy' }),
    );
    expect(serviceRepo.create).not.toHaveBeenCalled();
  });

  it('marks service as degraded when endpoint_count is 0', async () => {
    const k8sServices = [
      {
        id: 'k8s-svc-1',
        name: 'broken-service',
        namespace: 'default',
        type: 'ClusterIP',
        cluster_ip: '10.0.0.2',
        external_ips: [],
        ports: [],
        selector: {},
        endpoint_count: 0,
        labels: {},
        organization_id: ORG_ID,
        cluster_id: 'cluster-1',
        cluster_name: 'prod-cluster',
      },
    ];

    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);

    await handler.execute();

    expect(serviceRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'degraded' }),
    );
  });
});

describe('SyncK8sServicesHandler — service type inference (through execute)', () => {
  let serviceRepo: jest.Mocked<IServiceRepository>;
  let dependencyRepo: jest.Mocked<IServiceDependencyRepository>;

  beforeEach(() => {
    serviceRepo = makeMockServiceRepo();
    dependencyRepo = makeMockDependencyRepo();
  });

  async function runWithServiceName(name: string) {
    const k8sServices = [{
      id: 'svc-x',
      name,
      namespace: 'default',
      type: 'ClusterIP',
      cluster_ip: '10.0.0.1',
      external_ips: [],
      ports: [],
      selector: {},
      endpoint_count: 1,
      labels: {},
      organization_id: ORG_ID,
      cluster_id: 'cluster-1',
      cluster_name: 'prod',
    }];
    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);
    await handler.execute();
    return (serviceRepo.create as jest.Mock).mock.calls[0]?.[0];
  }

  it('infers "cache" type for redis-named services', async () => {
    const created = await runWithServiceName('redis-cache');
    expect(created.type).toBe('cache');
  });

  it('infers "database" type for postgres-named services', async () => {
    const created = await runWithServiceName('postgres-primary');
    expect(created.type).toBe('database');
  });

  it('infers "queue" type for kafka-named services', async () => {
    const created = await runWithServiceName('kafka-broker');
    expect(created.type).toBe('queue');
  });

  it('infers "frontend" type for web/ui-named services', async () => {
    const created = await runWithServiceName('frontend-web');
    expect(created.type).toBe('frontend');
  });

  it('infers "microservice" as default for unknown service names', async () => {
    const created = await runWithServiceName('my-unknown-service');
    expect(created.type).toBe('microservice');
  });

  it('infers "api" type for LoadBalancer service type', async () => {
    const k8sServices = [{
      id: 'svc-lb',
      name: 'my-lb-service',
      namespace: 'default',
      type: 'LoadBalancer',
      cluster_ip: '10.0.0.1',
      external_ips: [],
      ports: [],
      selector: {},
      endpoint_count: 1,
      labels: {},
      organization_id: ORG_ID,
      cluster_id: 'cluster-1',
      cluster_name: 'prod',
    }];
    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);
    await handler.execute();
    const created = (serviceRepo.create as jest.Mock).mock.calls[0][0];
    expect(created.type).toBe('api');
  });
});

describe('SyncK8sServicesHandler — endpoint building (through execute)', () => {
  it('builds endpoint with IP and port', async () => {
    const serviceRepo = makeMockServiceRepo();
    const dependencyRepo = makeMockDependencyRepo();

    const k8sServices = [{
      id: 'svc-ep',
      name: 'api-service',
      namespace: 'default',
      type: 'ClusterIP',
      cluster_ip: '10.96.0.10',
      external_ips: [],
      ports: [{ port: 8080, targetPort: 8080 }],
      selector: {},
      endpoint_count: 1,
      labels: {},
      organization_id: ORG_ID,
      cluster_id: 'cluster-1',
      cluster_name: 'prod',
    }];

    const dataSource = makeDataSourceWithK8sServices(k8sServices);
    const handler = new SyncK8sServicesHandler(serviceRepo, dependencyRepo, dataSource);
    await handler.execute();

    const created = (serviceRepo.create as jest.Mock).mock.calls[0][0];
    expect(created.endpoint).toBe('10.96.0.10:8080');
  });
});
