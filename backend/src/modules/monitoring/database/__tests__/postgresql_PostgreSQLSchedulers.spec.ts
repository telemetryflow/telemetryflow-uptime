import { Test, TestingModule } from '@nestjs/testing';
import { InstanceHealthCheckScheduler } from '../db-postgresql/application/schedulers/InstanceHealthCheck.scheduler';
import { StatusSyncScheduler } from '../db-postgresql/application/schedulers/StatusSync.scheduler';
import { DATABASE_INSTANCE_REPOSITORY, POSTGRES_METRICS_REPOSITORY } from '../db-postgresql/domain/repositories';
import { InstanceStatus, InstanceStatusEnum } from '../db-postgresql/domain/value-objects/InstanceStatus';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockInstanceRepo = {
  save: jest.fn(),
  findById: jest.fn(),
};

const mockMetricsRepo = {
  getLatestValues: jest.fn(),
};

const makeInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  name: 'pg-primary',
  organizationId: ORG_ID,
  status: InstanceStatus.HEALTHY,
  lastSeenAt: new Date(),
  isDeregistered: jest.fn().mockReturnValue(false),
  isStale: jest.fn().mockReturnValue(false),
  updateStatus: jest.fn(),
  updateLastSeen: jest.fn(),
  ...overrides,
});

describe('PostgreSQL Schedulers', () => {
  let healthCheck: InstanceHealthCheckScheduler;
  let statusSync: StatusSyncScheduler;

  beforeEach(async () => {
    mockInstanceRepo.save.mockReset();
    mockInstanceRepo.findById.mockReset();
    mockMetricsRepo.getLatestValues.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstanceHealthCheckScheduler,
        StatusSyncScheduler,
        { provide: DATABASE_INSTANCE_REPOSITORY, useValue: mockInstanceRepo },
        { provide: POSTGRES_METRICS_REPOSITORY, useValue: mockMetricsRepo },
      ],
    }).compile();

    healthCheck = module.get(InstanceHealthCheckScheduler);
    statusSync = module.get(StatusSyncScheduler);
  });

  describe('InstanceHealthCheckScheduler', () => {
    it('should be defined', () => {
      expect(healthCheck).toBeDefined();
    });

    it('should complete checkInstanceHealth without error', async () => {
      await expect(healthCheck.checkInstanceHealth()).resolves.toBeUndefined();
    });

    it('should return false for deregistered instance in checkSingleInstance', async () => {
      const instance = makeInstance({ isDeregistered: jest.fn().mockReturnValue(true) });
      const result = await healthCheck.checkSingleInstance(instance as any);
      expect(result).toBe(false);
      expect(mockInstanceRepo.save).not.toHaveBeenCalled();
    });

    it('should return false when instance is not stale', async () => {
      const instance = makeInstance({ isStale: jest.fn().mockReturnValue(false) });
      const result = await healthCheck.checkSingleInstance(instance as any);
      expect(result).toBe(false);
    });

    it('should mark instance as unreachable when stale and not already unreachable', async () => {
      const instance = makeInstance({
        isStale: jest.fn().mockReturnValue(true),
        status: { equals: jest.fn().mockReturnValue(false) },
      });
      mockInstanceRepo.save.mockResolvedValue(undefined);

      const result = await healthCheck.checkSingleInstance(instance as any);

      expect(result).toBe(true);
      expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.UNREACHABLE);
      expect(mockInstanceRepo.save).toHaveBeenCalledWith(instance);
    });

    it('should not update if already unreachable', async () => {
      const instance = makeInstance({
        isStale: jest.fn().mockReturnValue(true),
        status: { equals: jest.fn().mockReturnValue(true) },
      });

      const result = await healthCheck.checkSingleInstance(instance as any);

      expect(result).toBe(false);
      expect(instance.updateStatus).not.toHaveBeenCalled();
      expect(mockInstanceRepo.save).not.toHaveBeenCalled();
    });
  });

  describe('StatusSyncScheduler', () => {
    it('should be defined', () => {
      expect(statusSync).toBeDefined();
    });

    it('should complete syncInstanceStatuses without error', async () => {
      await expect(statusSync.syncInstanceStatuses()).resolves.toBeUndefined();
    });

    describe('syncSingleInstance', () => {
      it('should skip when instance not found', async () => {
        mockInstanceRepo.findById.mockResolvedValue(null);
        await statusSync.syncSingleInstance('inst-001', ORG_ID);
        expect(mockMetricsRepo.getLatestValues).not.toHaveBeenCalled();
      });

      it('should skip when instance is deregistered', async () => {
        mockInstanceRepo.findById.mockResolvedValue(makeInstance({ isDeregistered: jest.fn().mockReturnValue(true) }));
        await statusSync.syncSingleInstance('inst-001', ORG_ID);
        expect(mockMetricsRepo.getLatestValues).not.toHaveBeenCalled();
      });

      it('should keep current status when no metrics', async () => {
        const instance = makeInstance();
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(mockInstanceRepo.save).not.toHaveBeenCalled();
      });

      it('should set HEALTHY when metrics are within thresholds', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 1 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 99 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 1 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.HEALTHY);
        expect(instance.updateLastSeen).toHaveBeenCalled();
        expect(mockInstanceRepo.save).toHaveBeenCalledWith(instance);
      });

      it('should set DEGRADED when connection usage exceeds threshold', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 90 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 1 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 99 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 1 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.DEGRADED);
      });

      it('should set DEGRADED when replication lag exceeds threshold', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 60 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 99 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 1 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.DEGRADED);
      });

      it('should set DEGRADED when buffer hit ratio below minimum', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 1 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 80 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 1 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.DEGRADED);
      });

      it('should set DEGRADED when rollback ratio exceeds threshold', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 1 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 99 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 20 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.DEGRADED);
      });

      it('should not save when status unchanged', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(true) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
          { metricName: 'db.postgresql.replication.lag_seconds', value: 1 },
          { metricName: 'db.postgresql.buffers.hit_ratio', value: 99 },
          { metricName: 'db.postgresql.transactions.rollback_ratio', value: 1 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(mockInstanceRepo.save).not.toHaveBeenCalled();
      });

      it('should handle metrics fetch error gracefully', async () => {
        const instance = makeInstance();
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockRejectedValue(new Error('CH fail'));

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(mockInstanceRepo.save).not.toHaveBeenCalled();
      });

      it('should use defaults for missing metrics', async () => {
        const instance = makeInstance({
          status: { equals: jest.fn().mockReturnValue(false) },
        });
        mockInstanceRepo.findById.mockResolvedValue(instance);
        mockMetricsRepo.getLatestValues.mockResolvedValue([
          { metricName: 'db.postgresql.connections.utilization', value: 50 },
        ]);

        await statusSync.syncSingleInstance('inst-001', ORG_ID);

        expect(instance.updateStatus).toHaveBeenCalledWith(InstanceStatus.HEALTHY);
      });
    });
  });
});
