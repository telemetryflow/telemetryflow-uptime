import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { EventPublisher } from '@nestjs/cqrs';
import { DeleteRetentionPolicyHandler } from '../DeleteRetentionPolicy.handler';
import { DeleteRetentionPolicyCommand } from '../../commands/DeleteRetentionPolicy.command';
import { RETENTION_POLICY_REPOSITORY } from '../../../domain/repositories/IRetentionPolicyRepository';
import { RetentionPolicy } from '../../../domain/aggregates/RetentionPolicy';

function makePolicy(overrides: Record<string, unknown> = {}): RetentionPolicy {
  return RetentionPolicy.reconstitute({
    id: 'policy-001',
    name: 'Old Logs Policy',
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

describe('DeleteRetentionPolicyHandler', () => {
  let handler: DeleteRetentionPolicyHandler;
  let mockRepository: { findById: jest.Mock; delete: jest.Mock };
  let mockPublisher: { mergeObjectContext: jest.Mock };

  beforeEach(async () => {
    mockRepository = {
      findById: jest.fn().mockResolvedValue(makePolicy()),
      delete: jest.fn().mockResolvedValue(undefined),
    };
    mockPublisher = {
      mergeObjectContext: jest.fn().mockImplementation((obj) => ({ ...obj, commit: jest.fn(), delete: jest.fn() })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DeleteRetentionPolicyHandler,
        { provide: RETENTION_POLICY_REPOSITORY, useValue: mockRepository },
        { provide: EventPublisher, useValue: mockPublisher },
      ],
    }).compile();

    handler = module.get<DeleteRetentionPolicyHandler>(DeleteRetentionPolicyHandler);
  });

  it('deletes a policy by id and calls repository.delete', async () => {
    const command = new DeleteRetentionPolicyCommand('policy-001', 'org-001');
    await handler.execute(command);
    expect(mockRepository.delete).toHaveBeenCalledWith('policy-001');
  });

  it('throws NotFoundException when the policy does not exist', async () => {
    mockRepository.findById.mockResolvedValue(null);
    const command = new DeleteRetentionPolicyCommand('missing', 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when attempting to delete a default policy', async () => {
    mockRepository.findById.mockResolvedValue(makePolicy({ isDefault: true }));
    const command = new DeleteRetentionPolicyCommand('policy-001', 'org-001');
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when org does not own the policy', async () => {
    // policy belongs to org-001, delete request comes from org-999
    const command = new DeleteRetentionPolicyCommand('policy-001', 'org-999');
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(mockRepository.delete).not.toHaveBeenCalled();
  });

  it('succeeds when no organizationId is supplied (internal/admin call)', async () => {
    const command = new DeleteRetentionPolicyCommand('policy-001');
    await expect(handler.execute(command)).resolves.not.toThrow();
    expect(mockRepository.delete).toHaveBeenCalledWith('policy-001');
  });

  it('resolves without throwing for a valid owned policy', async () => {
    const command = new DeleteRetentionPolicyCommand('policy-001', 'org-001');
    await expect(handler.execute(command)).resolves.toBeUndefined();
  });
});
