import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { RetentionEnforcementService } from '../RetentionEnforcement.service';
import { RetentionPolicy } from '../../../domain/aggregates/RetentionPolicy';
import { IRetentionPolicyRepository } from '../../../domain/repositories/IRetentionPolicyRepository';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePolicy(
  overrides: Record<string, unknown> = {},
): RetentionPolicy {
  return RetentionPolicy.reconstitute({
    id: 'policy-001',
    name: 'Logs Policy',
    dataType: 'logs',
    retentionDays: 30,
    archiveEnabled: false,
    isDefault: false,
    isActive: true,
    organizationId: 'org-001',
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-06-01'),
    ...overrides,
  } as any);
}

function buildMocks() {
  const mockChClient = {
    command: jest.fn().mockResolvedValue(undefined),
    query: jest.fn().mockResolvedValue({
      json: jest.fn().mockResolvedValue([
        {
          total_records: '100',
          oldest_record: '2026-01-01 00:00:00',
          newest_record: '2026-06-30 00:00:00',
          records_to_delete: '10',
          compressed_bytes: '1048576',
        },
      ]),
    }),
  };

  const mockClickHouseService = {
    getClient: jest.fn().mockReturnValue(mockChClient),
    getDatabase: jest.fn().mockReturnValue('telemetryflow_db'),
    qualifyTable: jest.fn((table: string) => `telemetryflow_db.${table}`),
  };

  const mockRepository: jest.Mocked<IRetentionPolicyRepository> = {
    save: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn(),
    findByOrganizationId: jest.fn(),
    findByDataType: jest.fn().mockResolvedValue([]),
    findDefaultPolicies: jest.fn().mockResolvedValue([]),
    findActivePolicies: jest.fn().mockResolvedValue([]),
    findAll: jest.fn().mockResolvedValue([]),
    delete: jest.fn(),
    exists: jest.fn(),
    existsByNameAndOrganization: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string, fallback?: string) => fallback ?? ''),
  } as unknown as ConfigService;

  const mockDataSource = {
    query: jest.fn().mockResolvedValue([
      {
        total_records: '50',
        oldest_record: '2026-01-01',
        newest_record: '2026-06-30',
        records_to_delete: '5',
      },
    ]),
  } as unknown as DataSource;

  return { mockRepository, mockClickHouseService, mockChClient, mockConfigService, mockDataSource };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('RetentionEnforcementService', () => {
  let service: RetentionEnforcementService;
  let mocks: ReturnType<typeof buildMocks>;

  beforeEach(() => {
    mocks = buildMocks();
    service = new RetentionEnforcementService(
      mocks.mockRepository,
      mocks.mockClickHouseService as any,
      mocks.mockConfigService,
      mocks.mockDataSource,
    );
  });

  // -------------------------------------------------------------------------
  // enforceRetention()
  // -------------------------------------------------------------------------

  describe('enforceRetention()', () => {
    it('returns an empty array when no active policies exist', async () => {
      mocks.mockRepository.findActivePolicies.mockResolvedValue([]);
      const results = await service.enforceRetention();
      expect(results).toEqual([]);
    });

    it('does not call repository.save in dryRun mode', async () => {
      mocks.mockRepository.findActivePolicies.mockResolvedValue([makePolicy()]);
      await service.enforceRetention(undefined, undefined, true);
      expect(mocks.mockRepository.save).not.toHaveBeenCalled();
    });

    it('calls repository.save once per policy in non-dryRun mode (alerts skips CH call)', async () => {
      // "alerts" data type maps to null table → no ClickHouse call, makes the happy path simpler
      const alertsPolicy = makePolicy({ dataType: 'alerts' });
      mocks.mockRepository.findActivePolicies.mockResolvedValue([alertsPolicy]);

      await service.enforceRetention(undefined, undefined, false);

      expect(mocks.mockRepository.save).toHaveBeenCalledTimes(1);
      expect(mocks.mockRepository.save).toHaveBeenCalledWith(alertsPolicy);
    });

    it('filters policies by the given dataType', async () => {
      const metricsPolicy = makePolicy({ dataType: 'metrics' });
      const logsPolicy = makePolicy({ id: 'policy-002', dataType: 'logs' });
      mocks.mockRepository.findActivePolicies.mockResolvedValue([metricsPolicy, logsPolicy]);

      const results = await service.enforceRetention('metrics', undefined, true);

      // Only the metrics policy should be processed
      expect(results).toHaveLength(1);
      expect(results[0].dataType).toBe('metrics');
    });

    it('filters policies by organizationId, keeping org-specific and global policies', async () => {
      const orgPolicy = makePolicy({ organizationId: 'org-001' });
      const globalPolicy = makePolicy({ id: 'policy-002', organizationId: undefined });
      const otherOrgPolicy = makePolicy({ id: 'policy-003', organizationId: 'org-999' });
      mocks.mockRepository.findActivePolicies.mockResolvedValue([orgPolicy, globalPolicy, otherOrgPolicy]);

      const results = await service.enforceRetention(undefined, 'org-001', true);

      // org-001 and global should be included; org-999 excluded
      expect(results).toHaveLength(2);
    });

    it('records per-policy errors without stopping remaining policies', async () => {
      const alertsPolicy = makePolicy({ dataType: 'alerts' });
      const alertsPolicy2 = makePolicy({ id: 'policy-002', dataType: 'alerts' });
      mocks.mockRepository.findActivePolicies.mockResolvedValue([alertsPolicy, alertsPolicy2]);

      // Make save throw on the first call only
      mocks.mockRepository.save
        .mockRejectedValueOnce(new Error('DB write failed'))
        .mockResolvedValueOnce(undefined);

      const results = await service.enforceRetention(undefined, undefined, false);

      expect(results).toHaveLength(2);
      expect(results[0].errors).toEqual(['DB write failed']);
      expect(results[1].errors).toBeUndefined();
    });

    it('returns result DTOs with the correct shape', async () => {
      mocks.mockRepository.findActivePolicies.mockResolvedValue([makePolicy({ dataType: 'alerts' })]);
      const results = await service.enforceRetention(undefined, undefined, true);
      expect(results[0]).toMatchObject({
        dataType: 'alerts',
        recordsDeleted: expect.any(Number),
        spaceReclaimed: expect.any(String),
        duration: expect.any(Number),
        dryRun: true,
      });
    });
  });

  // -------------------------------------------------------------------------
  // getStatistics()
  // -------------------------------------------------------------------------

  describe('getStatistics()', () => {
    it('queries only the specified dataType when provided', async () => {
      mocks.mockRepository.findByDataType.mockResolvedValue([makePolicy()]);
      await service.getStatistics('org-001', 'logs');
      expect(mocks.mockRepository.findByDataType).toHaveBeenCalledWith('logs', 'org-001');
    });

    it('returns a RetentionStatisticsDto with retentionPolicy info when a policy exists', async () => {
      mocks.mockRepository.findByDataType.mockResolvedValue([makePolicy()]);
      const results = await service.getStatistics('org-001', 'logs');
      expect(results[0].retentionPolicy).toBeDefined();
      expect(results[0].retentionPolicy!.retentionDays).toBe(30);
    });

    it('returns a RetentionStatisticsDto without retentionPolicy when no policy found', async () => {
      mocks.mockRepository.findByDataType.mockResolvedValue([]);
      const results = await service.getStatistics('org-001', 'logs');
      expect(results[0].retentionPolicy).toBeUndefined();
    });

    it('returns statistics for all data types when no specific type given', async () => {
      mocks.mockRepository.findByDataType.mockResolvedValue([]);
      const results = await service.getStatistics('org-001');
      // All 14 data types should be represented
      expect(results.length).toBe(14);
    });
  });

  // -------------------------------------------------------------------------
  // getDataVolumeStats()
  // -------------------------------------------------------------------------

  describe('getDataVolumeStats()', () => {
    it('returns zeroed counters when getStatistics throws internally', async () => {
      // Force findByDataType to throw so getStatistics cascade-errors
      mocks.mockRepository.findByDataType.mockRejectedValue(new Error('CH unavailable'));
      const result = await service.getDataVolumeStats('org-001');
      expect(result.logIngestionGb).toBe(0);
      expect(result.metricDataPoints).toBe(0);
      expect(result.traceSpans).toBe(0);
    });
  });

  // -------------------------------------------------------------------------
  // enforceClickHouseCleanup()
  // -------------------------------------------------------------------------

  describe('enforceClickHouseCleanup()', () => {
    it('returns an empty array when no clickhouse_cleanup policies are active', async () => {
      // Active policies without the policy_type=clickhouse_cleanup filter
      mocks.mockRepository.findActivePolicies.mockResolvedValue([makePolicy()]);
      const results = await service.enforceClickHouseCleanup();
      expect(results).toEqual([]);
    });

    it('processes org-specific cleanup policies and saves them as enforced', async () => {
      const cleanupPolicy = makePolicy({
        filters: { policy_type: 'clickhouse_cleanup' },
        organizationId: 'org-001',
      });
      mocks.mockRepository.findActivePolicies.mockResolvedValue([cleanupPolicy]);

      const results = await service.enforceClickHouseCleanup();

      expect(mocks.mockChClient.command).toHaveBeenCalled();
      expect(mocks.mockRepository.save).toHaveBeenCalledWith(cleanupPolicy);
      expect(results).toHaveLength(1);
    });
  });
});
