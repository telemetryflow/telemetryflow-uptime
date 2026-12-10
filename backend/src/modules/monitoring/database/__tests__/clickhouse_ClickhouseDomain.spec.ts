import { ClickHouseInstance as ClickHouseInstanceEntity } from '../db-clickhouse/domain/entities/clickhouse-instance.entity';
import { ClickHouseInstance, RegisterClickHouseInstanceProps } from '../db-clickhouse/domain/aggregates/ClickHouseInstance';
import { InstanceId } from '../db-clickhouse/domain/value-objects/InstanceId';
import { InstanceStatus } from '../db-clickhouse/domain/value-objects/InstanceStatus';
import { ConnectionConfig } from '../db-clickhouse/domain/value-objects/ConnectionConfig';
import { InstanceRegisteredEvent } from '../db-clickhouse/domain/events/InstanceRegistered.event';
import { InstanceDeregisteredEvent } from '../db-clickhouse/domain/events/InstanceDeregistered.event';
import { InstanceStatusChangedEvent } from '../db-clickhouse/domain/events/InstanceStatusChanged.event';
import { ReplicationLagExceededEvent } from '../db-clickhouse/domain/events/ReplicationLagExceeded.event';
import { QueryInstancesDto } from '../db-clickhouse/presentation/dto/query-instances.dto';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const UUID = 'b0000000-0000-0000-0000-000000000002';

describe('ClickHouseInstance Aggregate', () => {
  const baseProps: RegisterClickHouseInstanceProps = {
    id: UUID,
    name: 'test-ch',
    host: 'ch.example.com',
    organizationId: ORG_ID,
  };

  it('register creates instance', () => {
    const inst = ClickHouseInstance.register(baseProps);
    expect(inst.id.getValue()).toBe(UUID);
    expect(inst.name).toBe('test-ch');
    expect(inst.status).toBe(InstanceStatus.UNKNOWN);
    expect(inst.organizationId).toBe(ORG_ID);
    expect(inst.connectionConfig.host).toBe('ch.example.com');
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceRegisteredEvent);
  });

  it('register with all props', () => {
    const inst = ClickHouseInstance.register({
      ...baseProps,
      httpPort: 8123,
      nativePort: 9000,
      clusterName: 'test-cluster',
      metadata: { key: 'value' },
      workspaceId: 'ws-1',
      tenantId: 't-1',
    });
    expect(inst.connectionConfig.httpPort).toBe(8123);
    expect(inst.connectionConfig.clusterName).toBe('test-cluster');
    expect(inst.workspaceId).toBe('ws-1');
  });

  it('update changes fields', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.update({ name: 'new-name', host: 'new-host' });
    expect(inst.name).toBe('new-name');
    expect(inst.connectionConfig.host).toBe('new-host');
  });

  it('markHealthy from unknown emits event', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markHealthy('22.3');
    expect(inst.status).toBe(InstanceStatus.HEALTHY);
    expect(inst.version).toBe('22.3');
    expect(inst.lastSeenAt).toBeInstanceOf(Date);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceStatusChangedEvent);
  });

  it('markHealthy from healthy does not emit event', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.markHealthy();
    inst.clearDomainEvents();
    inst.markHealthy();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });

  it('markDegraded emits event', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markDegraded();
    expect(inst.status).toBe(InstanceStatus.DEGRADED);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('markUnreachable emits event', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markUnreachable();
    expect(inst.status).toBe(InstanceStatus.UNREACHABLE);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('deregister emits event', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.deregister();
    expect(inst.deletedAt).toBeInstanceOf(Date);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceDeregisteredEvent);
  });

  it('clearDomainEvents', () => {
    const inst = ClickHouseInstance.register(baseProps);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('InstanceId VO', () => {
  it('valid UUID', () => {
    const id = new InstanceId(UUID);
    expect(id.getValue()).toBe(UUID);
  });

  it('invalid UUID throws', () => {
    expect(() => new InstanceId('not-a-uuid')).toThrow();
  });

  it('equals', () => {
    const a = new InstanceId(UUID);
    const b = new InstanceId(UUID);
    const c = new InstanceId('c0000000-0000-0000-0000-000000000001');
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });
});

describe('InstanceStatus Enum', () => {
  it('has all statuses', () => {
    expect(InstanceStatus.HEALTHY).toBe('healthy');
    expect(InstanceStatus.DEGRADED).toBe('degraded');
    expect(InstanceStatus.UNREACHABLE).toBe('unreachable');
    expect(InstanceStatus.UNKNOWN).toBe('unknown');
  });
});

describe('ConnectionConfig VO', () => {
  it('valid config', () => {
    const config = new ConnectionConfig('host', 8123, 9000, 'cluster');
    expect(config.host).toBe('host');
    expect(config.httpPort).toBe(8123);
    expect(config.nativePort).toBe(9000);
    expect(config.clusterName).toBe('cluster');
  });

  it('defaults', () => {
    const config = new ConnectionConfig('host');
    expect(config.httpPort).toBe(8123);
    expect(config.nativePort).toBe(9000);
    expect(config.clusterName).toBeUndefined();
  });

  it('empty host throws', () => {
    expect(() => new ConnectionConfig('')).toThrow();
  });

  it('invalid httpPort throws', () => {
    expect(() => new ConnectionConfig('host', 0)).toThrow();
    expect(() => new ConnectionConfig('host', 70000)).toThrow();
  });

  it('invalid nativePort throws', () => {
    expect(() => new ConnectionConfig('host', 8123, 0)).toThrow();
  });
});

describe('ClickHouse Events', () => {
  it('InstanceRegisteredEvent', () => {
    const e = new InstanceRegisteredEvent(UUID, 'test', ORG_ID);
    expect(e.instanceId).toBe(UUID);
    expect(e.name).toBe('test');
  });

  it('InstanceDeregisteredEvent', () => {
    const e = new InstanceDeregisteredEvent(UUID, ORG_ID);
    expect(e.instanceId).toBe(UUID);
  });

  it('InstanceStatusChangedEvent', () => {
    const e = new InstanceStatusChangedEvent(UUID, InstanceStatus.UNKNOWN, InstanceStatus.HEALTHY, ORG_ID);
    expect(e.oldStatus).toBe(InstanceStatus.UNKNOWN);
    expect(e.newStatus).toBe(InstanceStatus.HEALTHY);
  });

  it('ReplicationLagExceededEvent', () => {
    const e = new ReplicationLagExceededEvent(UUID, 'shard-1', 5000, 1000, ORG_ID);
    expect(e.lagSeconds).toBe(5000);
    expect(e.thresholdSeconds).toBe(1000);
  });
});

describe('QueryInstancesDto', () => {
  it('can be instantiated with defaults', () => {
    const dto = new QueryInstancesDto();
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
    expect(dto.sortBy).toBe('createdAt');
    expect(dto.sortOrder).toBe('DESC');
  });

  it('can be instantiated with custom values', () => {
    const dto = new QueryInstancesDto();
    dto.page = 2;
    dto.limit = 50;
    dto.status = 'healthy';
    dto.clusterName = 'test-cluster';
    dto.sortBy = 'name';
    dto.sortOrder = 'ASC';
    expect(dto.page).toBe(2);
    expect(dto.status).toBe('healthy');
  });
});

describe('ClickHouseInstance Entity (TypeORM)', () => {
  it('should assign all properties via constructor', () => {
    const entity = new ClickHouseInstanceEntity();
    entity.id = 'e0000000-0000-0000-0000-000000000001';
    entity.instanceId = 'b0000000-0000-0000-0000-000000000002';
    entity.httpPort = 8123;
    entity.nativePort = 9000;
    entity.clusterName = 'test-cluster';
    entity.organizationId = ORG_ID;
    entity.createdAt = new Date();
    entity.updatedAt = new Date();
    expect(entity.id).toBe('e0000000-0000-0000-0000-000000000001');
    expect(entity.instanceId).toBe('b0000000-0000-0000-0000-000000000002');
    expect(entity.httpPort).toBe(8123);
    expect(entity.nativePort).toBe(9000);
    expect(entity.clusterName).toBe('test-cluster');
    expect(entity.organizationId).toBe(ORG_ID);
  });

  it('should allow nullable clusterName', () => {
    const entity = new ClickHouseInstanceEntity();
    entity.clusterName = null;
    expect(entity.clusterName).toBeNull();
  });

  it('should have default ports', () => {
    const entity = new ClickHouseInstanceEntity();
    expect(entity.httpPort).toBeUndefined();
    expect(entity.nativePort).toBeUndefined();
  });
});

describe('ClickHouse Barrel Exports', () => {
  it('events index exports all', () => {
    const events = require('../domain/events/index');
    expect(events.InstanceRegisteredEvent).toBeDefined();
    expect(events.InstanceDeregisteredEvent).toBeDefined();
    expect(events.InstanceStatusChangedEvent).toBeDefined();
    expect(events.ReplicationLagExceededEvent).toBeDefined();
  });

  it('repositories index exports all', () => {
    const repos = require('../domain/repositories/index');
    expect(repos).toBeDefined();
    expect(typeof repos).toBe('object');
  });
});
