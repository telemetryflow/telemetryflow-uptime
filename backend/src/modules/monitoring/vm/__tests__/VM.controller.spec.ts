import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { VMController } from '../presentation/controllers/VM.controller';
import { RegisterVMCommand, UpdateVMCommand, DeregisterVMCommand, RecordVMHeartbeatCommand } from '../application/commands';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';

describe('VMController', () => {
  let controller: VMController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockVMId = '123e4567-e89b-12d3-a456-426614174002';

  const mockUser = {
    userId: 'user-1',
    email: 'admin@telemetryflow.id',
    organizationId: mockOrganizationId,
    workspaceId: mockWorkspaceId,
    tenantId: null,
    roles: [],
  } as any;

  const mockVMResponse = {
    id: mockVMId,
    name: 'test-vm-001',
    displayName: 'Test VM 001',
    hostname: 'test-vm-001.local',
    ipAddresses: ['192.168.1.100'],
    provider: 'aws',
    instanceType: 't3.medium',
    region: 'us-east-1',
    zone: 'us-east-1a',
    status: 'running',
    osType: 'linux',
    osName: 'Ubuntu',
    osVersion: '22.04',
    cpuCores: 2,
    memoryGb: 4,
    diskGb: 100,
    agentId: null,
    labels: {},
    tags: {},
    organizationId: mockOrganizationId,
    workspaceId: mockWorkspaceId,
    tenantId: null,
    lastSeen: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const mockCommandBus = { execute: jest.fn() };
    const mockQueryBus = { execute: jest.fn() };
    const mockClickHouse = { queryVMMetrics: jest.fn().mockResolvedValue([]) };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [VMController],
      providers: [
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: QueryBus, useValue: mockQueryBus },
        { provide: ClickHouseService, useValue: mockClickHouse },
      ],
    }).compile();

    controller = module.get<VMController>(VMController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('register', () => {
    it('should register a new VM', async () => {
      const dto = {
        name: 'test-vm-001',
        displayName: 'Test VM 001',
        hostname: 'test-vm-001.local',
        ipAddresses: ['192.168.1.100'],
        provider: 'aws',
        instanceType: 't3.medium',
        region: 'us-east-1',
        zone: 'us-east-1a',
        osType: 'linux',
        osName: 'Ubuntu',
        osVersion: '22.04',
        cpuCores: 2,
        memoryGb: 4,
        diskGb: 100,
      };

      commandBus.execute.mockResolvedValue(mockVMId);

      const result = await controller.register(mockUser, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(RegisterVMCommand),
      );
      expect(result).toBe(mockVMId);
    });
  });

  describe('list', () => {
    it('should return a list of VMs', async () => {
      const listResponse = {
        vms: [mockVMResponse],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(listResponse);

      const result = await controller.list(mockUser, 1, 20);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(listResponse);
    });

    it('should filter VMs by status', async () => {
      const listResponse = {
        vms: [mockVMResponse],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      queryBus.execute.mockResolvedValue(listResponse);

      const result = await controller.list(mockUser, 1, 10, undefined, 'running');

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(listResponse);
    });
  });

  describe('get', () => {
    it('should return a single VM by ID', async () => {
      queryBus.execute.mockResolvedValue(mockVMResponse);

      const result = await controller.get(mockUser, mockVMId);

      expect(queryBus.execute).toHaveBeenCalled();
      expect(result).toEqual(mockVMResponse);
    });
  });

  describe('update', () => {
    it('should update a VM', async () => {
      const updateDto = {
        displayName: 'Updated VM Name',
        status: 'stopped',
      };

      const updatedVM = { ...mockVMResponse, ...updateDto };
      commandBus.execute.mockResolvedValue(updatedVM);

      const result = await controller.update(mockUser, mockVMId, updateDto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(UpdateVMCommand),
      );
      expect(result).toEqual(updatedVM);
    });
  });

  describe('deregister', () => {
    it('should deregister a VM', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.deregister(mockUser, mockVMId);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(DeregisterVMCommand),
      );
    });
  });

  describe('heartbeat', () => {
    it('should record a VM heartbeat', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      const result = await controller.heartbeat(mockUser, mockVMId, {} as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.any(RecordVMHeartbeatCommand),
      );
    });
  });
});
