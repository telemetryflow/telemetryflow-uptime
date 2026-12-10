import { TsdbInstance, RegisterTsdbInstanceProps } from '../db-timescaledb/domain/aggregates/TsdbInstance';
import { HypertableSnapshot } from '../db-timescaledb/domain/entities/HypertableSnapshot';
import { JobSnapshot } from '../db-timescaledb/domain/entities/JobSnapshot';
import { TsdbInstanceId } from '../db-timescaledb/domain/value-objects/TsdbInstanceId';
import { InstanceStatus } from '../db-timescaledb/domain/value-objects/InstanceStatus';
import { JobStatus } from '../db-timescaledb/domain/value-objects/JobStatus';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const UUID = 'b0000000-0000-0000-0000-000000000002';

describe('TsdbInstance Aggregate', () => {
  const baseProps: RegisterTsdbInstanceProps = {
    id: UUID,
    name: 'test-tsdb',
    host: 'localhost',
    databaseName: 'tsdb',
    organizationId: ORG_ID,
  };

  it('register creates instance', () => {
    const inst = TsdbInstance.register(baseProps);
    expect(inst.id.getValue()).toBe(UUID);
    expect(inst.name).toBe('test-tsdb');
    expect(inst.host).toBe('localhost');
    expect(inst.port).toBe(5432);
    expect(inst.databaseName).toBe('tsdb');
    expect(inst.status).toBe(InstanceStatus.UNKNOWN);
    expect(inst.isDistributed).toBe(false);
    expect(inst.tags).toEqual({});
    expect(inst.hypertableSnapshots).toEqual([]);
    expect(inst.jobSnapshots).toEqual([]);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
  });

  it('register with all optional props', () => {
    const inst = TsdbInstance.register({
      ...baseProps,
      port: 5433,
      pgVersion: '15.2',
      tsdbVersion: '2.11',
      isDistributed: true,
      tags: { env: 'prod' },
      workspaceId: 'ws-1',
      tenantId: 't-1',
    });
    expect(inst.port).toBe(5433);
    expect(inst.pgVersion).toBe('15.2');
    expect(inst.tsdbVersion).toBe('2.11');
    expect(inst.isDistributed).toBe(true);
    expect(inst.tags).toEqual({ env: 'prod' });
  });

  it('update changes fields', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.update({ name: 'new-name', host: 'new-host', port: 5433, databaseName: 'newdb' });
    expect(inst.name).toBe('new-name');
    expect(inst.host).toBe('new-host');
    expect(inst.port).toBe(5433);
    expect(inst.databaseName).toBe('newdb');
  });

  it('markHealthy from unknown emits event', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markHealthy('15.2', '2.11');
    expect(inst.status).toBe(InstanceStatus.HEALTHY);
    expect(inst.pgVersion).toBe('15.2');
    expect(inst.tsdbVersion).toBe('2.11');
    expect(inst.lastSeenAt).toBeInstanceOf(Date);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('markHealthy from healthy does not emit', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.markHealthy();
    inst.clearDomainEvents();
    inst.markHealthy();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });

  it('markWarning emits event', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markWarning();
    expect(inst.status).toBe(InstanceStatus.WARNING);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('markCritical emits event', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markCritical();
    expect(inst.status).toBe(InstanceStatus.CRITICAL);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('markOffline emits event', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markOffline();
    expect(inst.status).toBe(InstanceStatus.OFFLINE);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('deregister', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.deregister();
    expect(inst.deletedAt).toBeInstanceOf(Date);
  });

  it('clearDomainEvents', () => {
    const inst = TsdbInstance.register(baseProps);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('HypertableSnapshot Entity', () => {
  it('create with compression', () => {
    const snap = HypertableSnapshot.create({
      id: 'hs-1',
      instanceId: 'inst-1',
      hypertableSchema: 'public',
      hypertableName: 'metrics',
      numChunks: 100,
      uncompressedChunkCount: 80,
      compressedChunkCount: 20,
      totalSizeBytes: 1000000,
      uncompressedTotalBytes: 800000,
      compressedTotalBytes: 200000,
      isCompressionEnabled: true,
      chunkInterval: '1 day',
    });
    expect(snap.hypertableName).toBe('metrics');
    expect(snap.numChunks).toBe(100);
    expect(snap.compressionRatio).toBe(4);
    expect(snap.isCompressionEnabled).toBe(true);
    expect(snap.createdAt).toBeInstanceOf(Date);
  });

  it('create without compression', () => {
    const snap = HypertableSnapshot.create({
      id: 'hs-2',
      instanceId: 'inst-1',
      hypertableSchema: 'public',
      hypertableName: 'events',
      numChunks: 10,
      uncompressedChunkCount: 10,
      compressedChunkCount: 0,
      totalSizeBytes: 500000,
      uncompressedTotalBytes: 500000,
      compressedTotalBytes: 0,
      isCompressionEnabled: false,
      chunkInterval: '1 hour',
    });
    expect(snap.compressionRatio).toBe(1);
  });
});

describe('JobSnapshot Entity', () => {
  it('create and successRate', () => {
    const snap = JobSnapshot.create({
      id: 'js-1',
      instanceId: 'inst-1',
      jobId: 1,
      applicationName: 'compress_chunk',
      scheduleInterval: '1 day',
      maxRuntime: '1 hour',
      lastRunStatus: 'success',
      lastRunStartedAt: new Date(),
      lastRunFinishedAt: new Date(),
      lastSuccessfulRun: new Date(),
      totalRuns: 100,
      totalFailures: 5,
    });
    expect(snap.applicationName).toBe('compress_chunk');
    expect(snap.successRate).toBe(95);
    expect(snap.createdAt).toBeInstanceOf(Date);
  });

  it('successRate with zero runs', () => {
    const snap = JobSnapshot.create({
      id: 'js-2',
      instanceId: 'inst-1',
      jobId: 2,
      applicationName: 'test',
      scheduleInterval: '1h',
      maxRuntime: '30m',
      lastRunStatus: 'scheduled',
      lastRunStartedAt: null,
      lastRunFinishedAt: null,
      lastSuccessfulRun: null,
      totalRuns: 0,
      totalFailures: 0,
    });
    expect(snap.successRate).toBe(100);
  });
});

describe('TimescaleDB VOs', () => {
  it('TsdbInstanceId valid/invalid', () => {
    const id = new TsdbInstanceId(UUID);
    expect(id.getValue()).toBe(UUID);
    expect(() => new TsdbInstanceId('invalid')).toThrow();
  });

  it('TsdbInstanceId equals', () => {
    expect(new TsdbInstanceId(UUID).equals(new TsdbInstanceId(UUID))).toBe(true);
  });

  it('InstanceStatus enum', () => {
    expect(InstanceStatus.HEALTHY).toBe('healthy');
    expect(InstanceStatus.WARNING).toBe('warning');
    expect(InstanceStatus.CRITICAL).toBe('critical');
    expect(InstanceStatus.UNKNOWN).toBe('unknown');
    expect(InstanceStatus.OFFLINE).toBe('offline');
  });

  it('JobStatus enum', () => {
    expect(JobStatus.SUCCESSFUL).toBe('successful');
    expect(JobStatus.RUNNING).toBe('running');
    expect(JobStatus.FAILED).toBe('failed');
    expect(JobStatus.SCHEDULED).toBe('scheduled');
    expect(JobStatus.CANCELLED).toBe('cancelled');
  });
});

describe('TimescaleDB Events Index', () => {
  it('exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.TsdbInstanceRegisteredEvent).toBeDefined();
    expect(events.TsdbInstanceStatusChangedEvent).toBeDefined();
    expect(events.TsdbJobFailedEvent).toBeDefined();
    expect(events.TsdbCompressionBacklogAlertEvent).toBeDefined();
    expect(events.TsdbMaterializationLagAlertEvent).toBeDefined();
  });
});

describe('TimescaleDB Repositories Index', () => {
  it('exports module contents', () => {
    const repos = require('../domain/repositories/index');
    expect(repos).toBeDefined();
    expect(typeof repos).toBe('object');
  });
});
