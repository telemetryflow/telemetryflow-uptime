import 'reflect-metadata';
import { ListServicesHandler } from '../application/handlers/ListServices.handler';
import { ListServicesQuery } from '../application/queries/ListServices.query';
import { IServiceRepository } from '../domain/repositories/IServiceRepository';
import { ServiceType, ServiceStatus } from '../domain/aggregates/Service';
import { ServiceEntity } from '../infrastructure/persistence/entities/Service.entity';

const ORG_ID = 'org-00000000-0000-0000-0000-000000000001';

function makeService(overrides: Partial<ServiceEntity> = {}): ServiceEntity {
  return {
    id: 'svc-001',
    name: 'telemetryflow-api',
    type: ServiceType.API,
    status: ServiceStatus.HEALTHY,
    namespace: 'telemetryflow',
    environment: 'production',
    tags: [],
    organizationId: ORG_ID,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as ServiceEntity;
}

function makeMockRepo(): jest.Mocked<IServiceRepository> {
  return {
    findById: jest.fn(),
    findAll: jest.fn(),
    findByName: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
}

describe('ListServicesHandler', () => {
  let handler: ListServicesHandler;
  let mockRepo: jest.Mocked<IServiceRepository>;

  beforeEach(() => {
    mockRepo = makeMockRepo();
    handler = new ListServicesHandler(mockRepo);
  });

  it('returns all services for an organization when no filters applied', async () => {
    const services = [
      makeService({ id: 'svc-1', name: 'api-service', type: ServiceType.API }),
      makeService({ id: 'svc-2', name: 'cache-service', type: ServiceType.CACHE }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(new ListServicesQuery(ORG_ID));

    expect(result).toHaveLength(2);
    expect(mockRepo.findAll).toHaveBeenCalledWith(ORG_ID);
  });

  it('filters services by type', async () => {
    const services = [
      makeService({ id: 'svc-1', name: 'api-1', type: ServiceType.API }),
      makeService({ id: 'svc-2', name: 'db-1', type: ServiceType.DATABASE }),
      makeService({ id: 'svc-3', name: 'api-2', type: ServiceType.API }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(new ListServicesQuery(ORG_ID, ServiceType.API));

    expect(result).toHaveLength(2);
    expect(result.every((s) => s.type === ServiceType.API)).toBe(true);
  });

  it('filters services by status', async () => {
    const services = [
      makeService({ id: 'svc-1', status: ServiceStatus.HEALTHY }),
      makeService({ id: 'svc-2', status: ServiceStatus.DOWN }),
      makeService({ id: 'svc-3', status: ServiceStatus.DEGRADED }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(
      new ListServicesQuery(ORG_ID, undefined, ServiceStatus.HEALTHY),
    );

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe(ServiceStatus.HEALTHY);
  });

  it('filters services by namespace', async () => {
    const services = [
      makeService({ id: 'svc-1', namespace: 'telemetryflow' }),
      makeService({ id: 'svc-2', namespace: 'kube-system' }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(
      new ListServicesQuery(ORG_ID, undefined, undefined, 'telemetryflow'),
    );

    expect(result).toHaveLength(1);
    expect(result[0].namespace).toBe('telemetryflow');
  });

  it('filters services by environment', async () => {
    const services = [
      makeService({ id: 'svc-1', environment: 'production' }),
      makeService({ id: 'svc-2', environment: 'staging' }),
      makeService({ id: 'svc-3', environment: 'production' }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(
      new ListServicesQuery(ORG_ID, undefined, undefined, undefined, 'production'),
    );

    expect(result).toHaveLength(2);
    expect(result.every((s) => s.environment === 'production')).toBe(true);
  });

  it('combines multiple filters (type + namespace)', async () => {
    const services = [
      makeService({ id: 'svc-1', type: ServiceType.API, namespace: 'telemetryflow' }),
      makeService({ id: 'svc-2', type: ServiceType.CACHE, namespace: 'telemetryflow' }),
      makeService({ id: 'svc-3', type: ServiceType.API, namespace: 'kube-system' }),
    ];
    mockRepo.findAll.mockResolvedValue(services);

    const result = await handler.execute(
      new ListServicesQuery(ORG_ID, ServiceType.API, undefined, 'telemetryflow'),
    );

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('svc-1');
  });

  it('returns empty array when no services found', async () => {
    mockRepo.findAll.mockResolvedValue([]);

    const result = await handler.execute(new ListServicesQuery(ORG_ID));

    expect(result).toEqual([]);
  });

  it('propagates repository errors', async () => {
    mockRepo.findAll.mockRejectedValue(new Error('Database error'));

    await expect(handler.execute(new ListServicesQuery(ORG_ID))).rejects.toThrow('Database error');
  });
});
