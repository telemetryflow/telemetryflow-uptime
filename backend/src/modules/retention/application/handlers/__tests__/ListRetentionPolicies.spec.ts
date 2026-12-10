import { Test, TestingModule } from '@nestjs/testing';
import { ListRetentionPoliciesHandler } from '../ListRetentionPolicies.handler';
import { ListRetentionPoliciesQuery } from '../../queries/ListRetentionPolicies.query';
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

describe('ListRetentionPoliciesHandler', () => {
  let handler: ListRetentionPoliciesHandler;
  let mockRepository: {
    findByDataType: jest.Mock;
    findAll: jest.Mock;
    findDefaultPolicies: jest.Mock;
  };

  beforeEach(async () => {
    mockRepository = {
      findByDataType: jest.fn().mockResolvedValue([makePolicy()]),
      findAll: jest.fn().mockResolvedValue([makePolicy()]),
      findDefaultPolicies: jest.fn().mockResolvedValue([makePolicy({ isDefault: true })]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ListRetentionPoliciesHandler,
        { provide: RETENTION_POLICY_REPOSITORY, useValue: mockRepository },
      ],
    }).compile();

    handler = module.get<ListRetentionPoliciesHandler>(ListRetentionPoliciesHandler);
  });

  it('calls findByDataType when dataType is specified', async () => {
    const query = new ListRetentionPoliciesQuery('org-001', 'metrics');
    await handler.execute(query);
    expect(mockRepository.findByDataType).toHaveBeenCalledWith('metrics', 'org-001');
    expect(mockRepository.findAll).not.toHaveBeenCalled();
    expect(mockRepository.findDefaultPolicies).not.toHaveBeenCalled();
  });

  it('calls findAll when organizationId is given but no dataType', async () => {
    const query = new ListRetentionPoliciesQuery('org-001');
    await handler.execute(query);
    expect(mockRepository.findAll).toHaveBeenCalledWith('org-001');
    expect(mockRepository.findByDataType).not.toHaveBeenCalled();
    expect(mockRepository.findDefaultPolicies).not.toHaveBeenCalled();
  });

  it('calls findDefaultPolicies when neither dataType nor organizationId is given', async () => {
    const query = new ListRetentionPoliciesQuery();
    await handler.execute(query);
    expect(mockRepository.findDefaultPolicies).toHaveBeenCalled();
    expect(mockRepository.findAll).not.toHaveBeenCalled();
  });

  it('filters out default policies when includeDefaults=false', async () => {
    mockRepository.findDefaultPolicies.mockResolvedValue([
      makePolicy({ isDefault: true }),
      makePolicy({ id: 'policy-002', isDefault: false }),
    ]);
    const query = new ListRetentionPoliciesQuery(undefined, undefined, false);
    const result = await handler.execute(query);
    expect(result).toHaveLength(1);
    expect(result[0].isDefault).toBe(false);
  });

  it('includes default policies when includeDefaults is undefined', async () => {
    mockRepository.findDefaultPolicies.mockResolvedValue([
      makePolicy({ isDefault: true }),
      makePolicy({ id: 'policy-002', isDefault: false }),
    ]);
    const query = new ListRetentionPoliciesQuery();
    const result = await handler.execute(query);
    expect(result).toHaveLength(2);
  });

  it('returns an empty array when no policies are found', async () => {
    mockRepository.findAll.mockResolvedValue([]);
    const query = new ListRetentionPoliciesQuery('org-empty');
    const result = await handler.execute(query);
    expect(result).toEqual([]);
  });

  it('maps policies to DTOs with all expected fields', async () => {
    const query = new ListRetentionPoliciesQuery('org-001');
    const result = await handler.execute(query);
    expect(result[0]).toMatchObject({
      id: 'policy-001',
      name: 'Metrics Policy',
      dataType: 'metrics',
      retentionDays: 90,
      archiveEnabled: false,
      isDefault: false,
      isActive: true,
    });
    expect(result[0].createdAt).toBeInstanceOf(Date);
    expect(result[0].updatedAt).toBeInstanceOf(Date);
  });
});
