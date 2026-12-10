import { RdsMysqlInstanceAggregate } from '../db-aws-rds-mysql/domain/aggregates/rds-mysql-instance.aggregate';
import { InstanceRegisteredEvent } from '../db-aws-rds-mysql/domain/events/instance-registered.event';
import { InstanceStatusChangedEvent } from '../db-aws-rds-mysql/domain/events/instance-status-changed.event';
import { CredentialValidatedEvent } from '../db-aws-rds-mysql/domain/events/credential-validated.event';
import { ReplicaLagExceededEvent } from '../db-aws-rds-mysql/domain/events/replica-lag-exceeded.event';
import { StorageAutoscaleDetectedEvent } from '../db-aws-rds-mysql/domain/events/storage-autoscale-detected.event';
import { RdsMysqlPollerScheduler } from '../db-aws-rds-mysql/application/schedulers/rds-mysql-poller.scheduler';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('RdsMysqlInstanceAggregate', () => {
  const baseProps = {
    organizationId: ORG_ID,
    credentialId: 'cred-1',
    dbInstanceIdentifier: 'my-db',
    engine: 'mysql',
  };

  it('register creates instance with defaults', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    expect(inst.id).toBeDefined();
    expect(inst.organizationId).toBe(ORG_ID);
    expect(inst.dbInstanceIdentifier).toBe('my-db');
    expect(inst.engine).toBe('mysql');
    expect(inst.dbStatus).toBe('available');
    expect(inst.multiAz).toBe(false);
    expect(inst.performanceInsightsEnabled).toBe(false);
    expect(inst.enhancedMonitoringEnabled).toBe(false);
    expect(inst.isReadReplica).toBe(false);
    expect(inst.readReplicaIdentifiers).toEqual([]);
    expect(inst.storageEncrypted).toBe(false);
    expect(inst.collectionEnabled).toBe(true);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceRegisteredEvent);
  });

  it('register with all optional props', () => {
    const inst = RdsMysqlInstanceAggregate.register({
      ...baseProps,
      workspaceId: 'ws-1',
      displayName: 'My DB',
      engineVersion: '8.0.32',
      dbInstanceClass: 'db.t3.medium',
      storageType: 'gp3',
      allocatedStorage: 100,
      multiAz: true,
      availabilityZone: 'us-east-1a',
      endpointAddress: 'my-db.xxx.us-east-1.rds.amazonaws.com',
      endpointPort: 3306,
      vpcId: 'vpc-123',
      dbStatus: 'creating',
      performanceInsightsEnabled: true,
      enhancedMonitoringEnabled: true,
      isReadReplica: true,
      sourceDbIdentifier: 'source-db',
      readReplicaIdentifiers: ['replica-1'],
      backupRetentionPeriod: 7,
    });
    expect(inst.workspaceId).toBe('ws-1');
    expect(inst.displayName).toBe('My DB');
    expect(inst.engineVersion).toBe('8.0.32');
    expect(inst.dbInstanceClass).toBe('db.t3.medium');
    expect(inst.multiAz).toBe(true);
    expect(inst.isReadReplica).toBe(true);
    expect(inst.sourceDbIdentifier).toBe('source-db');
  });

  it('updateStatus emits event on change', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    inst.clearDomainEvents();
    inst.updateStatus('modifying');
    expect(inst.dbStatus).toBe('modifying');
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceStatusChangedEvent);
  });

  it('updateStatus does not emit event when same status', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    inst.clearDomainEvents();
    inst.updateStatus('available');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });

  it('updateMetadata updates fields', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    inst.updateMetadata({
      engineVersion: '8.0.33',
      dbInstanceClass: 'db.r5.large',
      endpointAddress: 'new-endpoint',
      endpointPort: 3307,
      allocatedStorage: 200,
    });
    expect(inst.engineVersion).toBe('8.0.33');
    expect(inst.dbInstanceClass).toBe('db.r5.large');
    expect(inst.endpointAddress).toBe('new-endpoint');
    expect(inst.endpointPort).toBe(3307);
    expect(inst.allocatedStorage).toBe(200);
    expect(inst.lastMetadataRefreshAt).toBeInstanceOf(Date);
  });

  it('deregister sets deleted state', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    inst.deregister();
    expect(inst.dbStatus).toBe('deleted');
    expect(inst.collectionEnabled).toBe(false);
    expect(inst.deletedAt).toBeInstanceOf(Date);
  });

  it('clearDomainEvents clears events', () => {
    const inst = RdsMysqlInstanceAggregate.register(baseProps);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('RDS MySQL Events', () => {
  it('CredentialValidatedEvent', () => {
    const e = new CredentialValidatedEvent('cred-1', ORG_ID, true);
    expect(e.credentialId).toBe('cred-1');
    expect(e.isValid).toBe(true);
  });

  it('InstanceRegisteredEvent', () => {
    const e = new InstanceRegisteredEvent('inst-1', 'my-db', ORG_ID);
    expect(e.instanceId).toBe('inst-1');
    expect(e.dbInstanceIdentifier).toBe('my-db');
  });

  it('InstanceStatusChangedEvent', () => {
    const e = new InstanceStatusChangedEvent('inst-1', 'my-db', 'available', 'modifying', ORG_ID);
    expect(e.previousStatus).toBe('available');
    expect(e.newStatus).toBe('modifying');
  });

  it('ReplicaLagExceededEvent', () => {
    const e = new ReplicaLagExceededEvent('inst-1', 'my-db', ORG_ID, 30, 10);
    expect(e.lagSeconds).toBe(30);
    expect(e.thresholdSeconds).toBe(10);
  });

  it('StorageAutoscaleDetectedEvent', () => {
    const e = new StorageAutoscaleDetectedEvent('inst-1', 'my-db', ORG_ID, 100, 200);
    expect(e.previousStorage).toBe(100);
    expect(e.newStorage).toBe(200);
  });
});

describe('RDS MySQL Repositories Index', () => {
  it('exports repository interfaces as types', () => {
    const repos = require('../db-aws-rds-mysql/domain/repositories/index');
    expect(typeof repos).toBe('object');
  });
});

describe('RdsMysqlPollerScheduler', () => {
  it('can be constructed', () => {
    const mockCommandBus = { execute: jest.fn() };
    const mockRepo = { findAllEnabled: jest.fn().mockResolvedValue([]) };
    const scheduler = new RdsMysqlPollerScheduler(mockCommandBus as any, mockRepo as any);
    expect(scheduler).toBeDefined();
  });
});
