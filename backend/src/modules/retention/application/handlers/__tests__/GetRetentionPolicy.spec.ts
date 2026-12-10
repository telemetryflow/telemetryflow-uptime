import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { GetRetentionPolicyHandler } from '../GetRetentionPolicy.handler';
import { GetRetentionPolicyQuery } from '../../queries/GetRetentionPolicy.query';
import { RETENTION_POLICY_REPOSITORY } from '../../../domain/repositories/IRetentionPolicyRepository';
import { RetentionPolicy } from '../../../domain/aggregates/RetentionPolicy';

function makePolicy(overrides: Record<string, unknown> = {}): RetentionPolicy {
  return RetentionPolicy.reconstitute({
    id: 'policy-001',
    name: 'Metrics Policy',
    dataType: 'metrics',
    retentionDays: 90,
    archiveEnabled: false,
    isDefault: false,
    isActive: true,
    organizationId: 'org-001',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-06-01'),
    ...overrides,
  } as any);
}

describe('GetRetentionPolicyHandler', () => {
  let handler: GetRetentionPolicyHandler;
  let mockRepository: { findById: jest.Mock };

  beforeEach(async () => {
    mockRepository = { findById: jest.fn().mockResolvedValue(makePolicy()) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetRetentionPolicyHandler,
        { provide: RETENTION_POLICY_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    handler = module.get<GetRetentionPolicyHandler>(GetRetentionPolicyHandler);
  });

  it('returns a full DTO for an authorized org', async () => {
    const query = new GetRetentionPolicyQuery('policy-001', 'org-001');
    const result = await handler.execute(query);
    expect(result.id).toBe('policy-001');
    expect(result.name).toBe('Metrics Policy');
    expect(result.dataType).toBe('metrics');
    expect(result.retentionDays).toBe(90);
    expect(result.isActive).toBe(true);
    expect(result.isDefault).toBe(false);
  });

  it('throws NotFoundException when the policy does not exist', async () => {
    mockRepository.findById.mockResolvedValue(null);
    const query = new GetRetentionPolicyQuery('missing-id', 'org-001');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('throws ForbiddenException when a different org attempts to access the policy', async () => {
    const query = new GetRetentionPolicyQuery('policy-001', 'org-999');
    await expect(handler.execute(query)).rejects.toThrow(ForbiddenException);
  });

  it('allows any org to access a global (org-less) policy', async () => {
    mockRepository.findById.mockResolvedValue(makePolicy({ organizationId: undefined }));
    const query = new GetRetentionPolicyQuery('policy-001', 'any-org');
    const result = await handler.execute(query);
    expect(result.id).toBe('policy-001');
  });

  it('returns the policy without org restriction when query has no organizationId', async () => {
    const query = new GetRetentionPolicyQuery('policy-001');
    const result = await handler.execute(query);
    expect(result.id).toBe('policy-001');
  });

  it('includes createdAt and updatedAt in the returned DTO', async () => {
    const query = new GetRetentionPolicyQuery('policy-001', 'org-001');
    const result = await handler.execute(query);
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.updatedAt).toBeInstanceOf(Date);
  });

  it('calls repository.findById with the provided id', async () => {
    const query = new GetRetentionPolicyQuery('policy-001', 'org-001');
    await handler.execute(query);
    expect(mockRepository.findById).toHaveBeenCalledWith('policy-001');
  });
});
