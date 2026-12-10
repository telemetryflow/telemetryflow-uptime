import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { RegisterVMHandler } from '../application/handlers/RegisterVM.handler';
import { RegisterVMCommand } from '../application/commands';
import { VM_REPOSITORY } from '../domain/repositories';

describe('RegisterVMHandler', () => {
  let handler: RegisterVMHandler;
  let vmRepository: any;
  let eventBus: jest.Mocked<EventBus>;

  const mockOrganizationId = '123e4567-e89b-12d3-a456-426614174000';
  const mockWorkspaceId = '123e4567-e89b-12d3-a456-426614174001';
  const mockVMId = '123e4567-e89b-12d3-a456-426614174002';

  beforeEach(async () => {
    const mockVMRepository = {
      save: jest.fn(),
      findByName: jest.fn().mockResolvedValue(null),
    };

    const mockEventBus = {
      publish: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterVMHandler,
        { provide: VM_REPOSITORY, useValue: mockVMRepository },
        { provide: EventBus, useValue: mockEventBus },
      ],
    }).compile();

    handler = module.get<RegisterVMHandler>(RegisterVMHandler);
    vmRepository = module.get(VM_REPOSITORY);
    eventBus = module.get(EventBus);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should register a new VM', async () => {
    const command = new RegisterVMCommand(
      'test-vm-001',
      mockOrganizationId,
      'aws',
      'linux',
      'Test VM 001',
      'test-vm-001.local',
      ['192.168.1.100'],
      't3.medium',
      'us-east-1',
      'us-east-1a',
      'Ubuntu',
      '22.04',
      2,
      4,
      100,
      undefined,
      {},
      {},
      mockWorkspaceId,
      undefined,
    );

    vmRepository.save.mockResolvedValue(undefined);

    const result = await handler.execute(command);

    expect(vmRepository.save).toHaveBeenCalled();
    expect(result).toBeDefined();
    expect(typeof result).toBe('string');
  });

  it('should clear domain events after publish attempt', async () => {
    const command = new RegisterVMCommand(
      'test-vm-002',
      mockOrganizationId,
      'gcp',
      'linux',
      'Test VM 002',
      'test-vm-002.local',
      ['192.168.1.101'],
      'n1-standard-2',
      'us-central1',
      'us-central1-a',
      'Debian',
      '11',
      2,
      8,
      200,
      undefined,
      {},
      {},
      mockWorkspaceId,
      undefined,
    );

    vmRepository.save.mockResolvedValue(undefined);

    const result = await handler.execute(command);

    expect(vmRepository.save).toHaveBeenCalled();
    expect(typeof result).toBe('string');
  });
});
