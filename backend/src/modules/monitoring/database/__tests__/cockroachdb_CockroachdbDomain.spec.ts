import { CockroachdbInstanceRegisteredEvent } from '../db-cockroachdb/domain/events/InstanceRegistered.event';
import { CockroachdbInstanceStatusChangedEvent } from '../db-cockroachdb/domain/events/InstanceStatusChanged.event';
import { CockroachdbNodeDownEvent } from '../db-cockroachdb/domain/events/CockroachdbNodeDown.event';
import { CockroachdbChangefeedFailedEvent } from '../db-cockroachdb/domain/events/CockroachdbChangefeedFailed.event';
import { CockroachdbRangeUnavailableEvent } from '../db-cockroachdb/domain/events/CockroachdbRangeUnavailable.event';
import { QueryCockroachdbInstancesDto } from '../db-cockroachdb/presentation/dto/query-instances.dto';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('CockroachDB Events', () => {
  it('CockroachdbInstanceRegisteredEvent', () => {
    const e = new CockroachdbInstanceRegisteredEvent('inst-1', 'test-cluster', ORG_ID);
    expect(e.instanceId).toBe('inst-1');
    expect(e.name).toBe('test-cluster');
    expect(e.organizationId).toBe(ORG_ID);
  });

  it('CockroachdbInstanceStatusChangedEvent', () => {
    const e = new CockroachdbInstanceStatusChangedEvent('inst-1', 'healthy', 'degraded', ORG_ID);
    expect(e.oldStatus).toBe('healthy');
    expect(e.newStatus).toBe('degraded');
  });

  it('CockroachdbNodeDownEvent', () => {
    const lastSeen = new Date();
    const e = new CockroachdbNodeDownEvent('cluster-1', 'node-5', lastSeen, ORG_ID);
    expect(e.clusterId).toBe('cluster-1');
    expect(e.nodeId).toBe('node-5');
    expect(e.lastSeen).toBe(lastSeen);
  });

  it('CockroachdbChangefeedFailedEvent', () => {
    const e = new CockroachdbChangefeedFailedEvent('cluster-1', 'job-123', 'test error', ORG_ID);
    expect(e.clusterId).toBe('cluster-1');
    expect(e.jobId).toBe('job-123');
    expect(e.error).toBe('test error');
  });

  it('CockroachdbRangeUnavailableEvent', () => {
    const e = new CockroachdbRangeUnavailableEvent('cluster-1', ['42', '43'], ORG_ID);
    expect(e.clusterId).toBe('cluster-1');
    expect(e.rangeIds).toEqual(['42', '43']);
  });
});

describe('CockroachDB Repositories Index', () => {
  it('exports module contents', () => {
    const repos = require('../domain/repositories/index');
    expect(repos).toBeDefined();
    expect(typeof repos).toBe('object');
  });
});

describe('CockroachDB Value Objects Index', () => {
  it('exports all VOs', () => {
    const vos = require('../domain/value-objects/index');
    expect(vos.InstanceId).toBeDefined();
    expect(vos.InstanceStatus).toBeDefined();
    expect(vos.ConnectionConfig).toBeDefined();
  });
});

describe('QueryCockroachdbInstancesDto', () => {
  it('can be instantiated with defaults', () => {
    const dto = new QueryCockroachdbInstancesDto();
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
    expect(dto.sortBy).toBe('createdAt');
    expect(dto.sortOrder).toBe('DESC');
  });

  it('can set custom values', () => {
    const dto = new QueryCockroachdbInstancesDto();
    dto.page = 3;
    dto.limit = 10;
    dto.status = 'healthy';
    dto.sortOrder = 'ASC';
    expect(dto.page).toBe(3);
    expect(dto.status).toBe('healthy');
  });
});

describe('CockroachDB Events Index', () => {
  it('exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.CockroachdbInstanceRegisteredEvent).toBeDefined();
    expect(events.CockroachdbInstanceStatusChangedEvent).toBeDefined();
    expect(events.CockroachdbNodeDownEvent).toBeDefined();
    expect(events.CockroachdbChangefeedFailedEvent).toBeDefined();
    expect(events.CockroachdbRangeUnavailableEvent).toBeDefined();
  });
});
