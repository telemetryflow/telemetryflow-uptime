import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { EventPublisher } from '@nestjs/cqrs';
import { UpdateRetentionPolicyHandler } from '../UpdateRetentionPolicy.handler';
import { UpdateRetentionPolicyCommand } from '../../commands/UpdateRetentionPolicy.command';
import { RETENTION_POLICY_REPOSITORY } from '../../../domain/repositories/IRetentionPolicyRepository';
import { RetentionPolicy } from '../../../domain/aggregates/RetentionPolicy';

function makePolicy(overrides: Record<string, unknown> = {}): RetentionPolicy {
  return RetentionPolicy.reconstitute({
    id: 'policy-001',
    name: 'Logs Policy',
    dataType: 'logs',
    retentionDays: 30,
    archiveEnabled: false,
    isDefault: false,
    isActive: true,
    organizationId: 'org-001',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as any);
}

describe('UpdateRetentionPolicyHandler', () => {
  let handler: UpdateRetentionPolicyHandler;
  let mockRepository: { findById: jest.Mock; save: jest.Mock };
  let mockPublisher: { mergeObjectContext: jest.Mock };

  beforeEach(async () => {
    mockRepository = {
      findById: jest.fn().mockResolvedValue(makePolicy()),
      save: jest.fn().mockResolvedValue(undefined),
    };
    mockPublisher = {
      mergeObjectContext: jest.fn().mockImplementation((obj) => ({ ...obj, commit: jest.fn() })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateRetentionPolicyHandler,
        { provide: RETENTION_POLICY_REPOSITORY, useValue: mockRepository },
        { provide: EventPublisher, useValue: mockPublisher },
      ],
    }).compile();

    handler = module.get<UpdateRetentionPolicyHandler>(UpdateRetentionPolicyHandler);
  });

  it('updates a policy successfully and saves it', async () => {
    const command = new UpdateRetentionPolicyCommand('policy-001', 'org-001', undefined, undefined, 60);
    await expect(handler.execute(command)).resolves.not.toThrow();
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundException when policy does not exist', async () => {
    mockRepository.findById.mockResolvedValue(null);
    const command = new UpdateRetentionPolicyCommand('missing-id', 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockRepository.save).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when the policy is a default policy', async () => {
    mockRepository.findById.mockResolvedValue(makePolicy({ isDefault: true }));
    const command = new UpdateRetentionPolicyCommand('policy-001', 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when org attempts to update another org\'s policy', async () => {
    // policy belongs to org-001, command comes from org-999
    const command = new UpdateRetentionPolicyCommand('policy-001', 'org-999');
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when attempting to update a global (org-less) policy', async () => {
    mockRepository.findById.mockResolvedValue(makePolicy({ organizationId: undefined }));
    const command = new UpdateRetentionPolicyCommand('policy-001', 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it('throws BadRequestException when updated retentionDays fails validation', async () => {
    const command = new UpdateRetentionPolicyCommand('policy-001', 'org-001', undefined, undefined, 0);
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
  });

  it('allows update when no organizationId is supplied in the command', async () => {
    // No org scoping — trusted internal call
    const command = new UpdateRetentionPolicyCommand('policy-001', undefined, 'Renamed Policy');
    await expect(handler.execute(command)).resolves.not.toThrow();
    expect(mockRepository.save).toHaveBeenCalledTimes(1);
  });
});
