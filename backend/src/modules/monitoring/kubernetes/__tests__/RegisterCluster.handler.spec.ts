import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { RegisterClusterHandler } from '../application/handlers/RegisterCluster.handler';
import { RegisterClusterCommand } from '../application/commands';
import { CLUSTER_REPOSITORY } from '../domain/repositories';

describe('RegisterClusterHandler', () => {
  let handler: RegisterClusterHandler;
  let clusterRepository: any;
  let eventBus: jest.Mocked<EventBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';

  beforeEach(async () => {
    const mockClusterRepository = {
      save: jest.fn(),
      findByName: jest.fn().mockResolvedValue(null),
    };

    const mockEventBus = {
      publish: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterClusterHandler,
        { provide: CLUSTER_REPOSITORY, useValue: mockClusterRepository },
        { provide: EventBus, useValue: mockEventBus },
      ],
    }).compile();

    handler = module.get<RegisterClusterHandler>(RegisterClusterHandler);
    clusterRepository = module.get(CLUSTER_REPOSITORY);
    eventBus = module.get(EventBus);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should register a new cluster', async () => {
    const command = new RegisterClusterCommand(
      'test-cluster',
      mockOrganizationId,
      'Test Kubernetes Cluster',
      'https://k8s.telemetryflow.id:6443',
      '1.28.0',
      'eks',
      'us-east-1',
      {},
      {},
      mockWorkspaceId,
      undefined,
    );

    clusterRepository.save.mockResolvedValue(undefined);

    const result = await handler.execute(command);

    expect(clusterRepository.save).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
  });

  it('should save cluster and return ID after registration', async () => {
    const command = new RegisterClusterCommand(
      'prod-cluster',
      mockOrganizationId,
      'Production Cluster',
      'https://prod-k8s.telemetryflow.id:6443',
      '1.28.0',
      'gke',
      'us-central1',
      { environment: 'production' },
      {},
      mockWorkspaceId,
      undefined,
    );

    clusterRepository.save.mockResolvedValue(undefined);

    const result = await handler.execute(command);

    expect(clusterRepository.save).toHaveBeenCalled();
    expect(typeof result).toBe('string');
  });

  it('should handle different providers', async () => {
    const providers = ['eks', 'gke', 'aks', 'self-managed', 'k3s'];

    for (const provider of providers) {
      const command = new RegisterClusterCommand(
        `${provider}-cluster`,
        mockOrganizationId,
        `${provider} Cluster`,
        `https://${provider}-k8s.telemetryflow.id:6443`,
        '1.28.0',
        provider,
        'us-east-1',
        {},
        {},
        mockWorkspaceId,
        undefined,
      );

      clusterRepository.save.mockResolvedValue(undefined);

      const result = await handler.execute(command);

      expect(typeof result).toBe('string');
    }
  });
});
