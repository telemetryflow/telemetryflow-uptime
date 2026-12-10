import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, BadRequestException } from '@nestjs/common';
import { EventPublisher } from '@nestjs/cqrs';
import { CreateRetentionPolicyHandler } from '../CreateRetentionPolicy.handler';
import { CreateRetentionPolicyCommand } from '../../commands/CreateRetentionPolicy.command';
import { RETENTION_POLICY_REPOSITORY } from '../../../domain/repositories/IRetentionPolicyRepository';

describe('CreateRetentionPolicyHandler', () => {
  let handler: CreateRetentionPolicyHandler;
  let mockRepository: {
    existsByNameAndOrganization: jest.Mock;
    save: jest.Mock;
  };
  let mockPublisher: { mergeObjectContext: jest.Mock };

  beforeEach(async () => {
    mockRepository = {
      existsByNameAndOrganization: jest.fn().mockResolvedValue(false),
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockPublisher = {
      mergeObjectContext: jest.fn().mockImplementation((obj) => ({ ...obj, commit: jest.fn() })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CreateRetentionPolicyHandler,
        { provide: RETENTION_POLICY_REPOSITORY, useValue: mockRepository },
        { provide: EventPublisher, useValue: mockPublisher },
      ],
    }).compile();

    handler = module.get<CreateRetentionPolicyHandler>(CreateRetentionPolicyHandler);
  });

  it('creates a policy and returns a UUID string', async () => {
    const command = new CreateRetentionPolicyCommand('Logs Policy', 'logs', 30, 'org-001');
    const result = await handler.execute(command);
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when a policy with the same name already exists', async () => {
    mockRepository.existsByNameAndOrganization.mockResolvedValue(true);
    const command = new CreateRetentionPolicyCommand('Duplicate', 'metrics', 90, 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(ConflictException);
    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when retentionDays is 0 (fails validation)', async () => {
    const command = new CreateRetentionPolicyCommand('Bad Policy', 'traces', 0, 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('throws BadRequestException when retentionDays exceeds 3650', async () => {
    const command = new CreateRetentionPolicyCommand('Long Policy', 'logs', 9999, 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
  });

  it('throws BadRequestException when archiveEnabled=true but archiveDestination is missing', async () => {
    const command = new CreateRetentionPolicyCommand(
      'Archive Policy', 'metrics', 90, 'org-001',
      undefined, true, undefined,
    );
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
  });

  it('creates a policy without an organizationId (global default)', async () => {
    const command = new CreateRetentionPolicyCommand('Global Metrics Policy', 'metrics', 90);
    const result = await handler.execute(command);
    expect(typeof result).toBe('string');
    expect(mockRepository.existsByNameAndOrganization).toHaveBeenCalledWith('Global Metrics Policy', undefined);
  });

  it('creates a policy with archiveEnabled and archiveDestination', async () => {
    const command = new CreateRetentionPolicyCommand(
      'Archived Logs', 'logs', 60, 'org-001',
      undefined, true, 's3://my-bucket/logs',
    );
    const result = await handler.execute(command);
    expect(typeof result).toBe('string');
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });
});
