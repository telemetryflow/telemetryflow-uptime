import {
  MongoInstanceRegisteredEvent,
  MongoInstanceStatusChangedEvent,
  MongoReplicaSetStatusChangedEvent,
  ReplicationLagExceededEvent,
} from '../db-mongodb-community/domain/events/index';
import { MemberState, MongoInstanceStatus, ReplicaSetStatus } from '../db-mongodb-community/domain/value-objects/index';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('MongoDB Community Events', () => {
  it('MongoInstanceRegisteredEvent', () => {
    const e = new MongoInstanceRegisteredEvent('inst-1', 'mongo:27017', ORG_ID);
    expect(e.instanceId).toBe('inst-1');
    expect(e.instanceAddress).toBe('mongo:27017');
  });

  it('MongoInstanceStatusChangedEvent', () => {
    const e = new MongoInstanceStatusChangedEvent('inst-1', 'healthy', 'critical', ORG_ID);
    expect(e.oldStatus).toBe('healthy');
    expect(e.newStatus).toBe('critical');
  });

  it('MongoReplicaSetStatusChangedEvent', () => {
    const e = new MongoReplicaSetStatusChangedEvent('rs-1', 'rs0', 'healthy', 'degraded', ORG_ID);
    expect(e.replicaSetId).toBe('rs-1');
    expect(e.replicaSetName).toBe('rs0');
  });

  it('ReplicationLagExceededEvent', () => {
    const e = new ReplicationLagExceededEvent('inst-1', 'rs0', 30, 10, ORG_ID);
    expect(e.lagSeconds).toBe(30);
    expect(e.thresholdSeconds).toBe(10);
  });
});

describe('MongoDB Community Value Objects', () => {
  it('MemberState enum values', () => {
    expect(MemberState.PRIMARY).toBe('PRIMARY');
    expect(MemberState.SECONDARY).toBe('SECONDARY');
    expect(MemberState.ARBITER).toBe('ARBITER');
    expect(MemberState.HIDDEN).toBe('HIDDEN');
    expect(MemberState.DELAYED).toBe('DELAYED');
    expect(MemberState.STARTUP).toBe('STARTUP');
    expect(MemberState.RECOVERING).toBe('RECOVERING');
    expect(MemberState.ROLLBACK).toBe('ROLLBACK');
    expect(MemberState.REMOVED).toBe('REMOVED');
    expect(MemberState.UNKNOWN).toBe('UNKNOWN');
  });

  it('MongoInstanceStatus enum values', () => {
    expect(MongoInstanceStatus.HEALTHY).toBe('healthy');
    expect(MongoInstanceStatus.WARNING).toBe('warning');
    expect(MongoInstanceStatus.CRITICAL).toBe('critical');
    expect(MongoInstanceStatus.UNKNOWN).toBe('unknown');
  });

  it('ReplicaSetStatus enum values', () => {
    expect(ReplicaSetStatus.HEALTHY).toBe('healthy');
    expect(ReplicaSetStatus.DEGRADED).toBe('degraded');
    expect(ReplicaSetStatus.NO_PRIMARY).toBe('no_primary');
    expect(ReplicaSetStatus.UNKNOWN).toBe('unknown');
  });
});

describe('MongoDB Community Repositories Index', () => {
  it('exports repository interfaces and tokens', () => {
    const repos = require('../domain/repositories/index');
    expect(repos.MONGO_INSTANCE_REPOSITORY).toBe('MongoInstanceRepository');
    expect(repos.MONGO_METRICS_REPOSITORY).toBe('MongoMetricsRepository');
    expect(repos.MONGO_REPLICA_SET_REPOSITORY).toBe('MongoReplicaSetRepository');
  });
});

describe('MongoReplicaSetEntity', () => {
  it('is a TypeORM entity (class exists)', () => {
    const { MongoReplicaSetEntity } = require('../domain/entities/mongo-replica-set.entity');
    expect(MongoReplicaSetEntity).toBeDefined();
  });
});

describe('MongoInstanceEntity', () => {
  it('can be instantiated with defaults', () => {
    const { MongoInstanceEntity } = require('../domain/entities/mongo-instance.entity');
    const instance = new MongoInstanceEntity();
    expect(instance).toBeDefined();
    expect(instance).toBeInstanceOf(MongoInstanceEntity);
  });

  it('has the expected properties', () => {
    const { MongoInstanceEntity } = require('../domain/entities/mongo-instance.entity');
    const instance = new MongoInstanceEntity();
    instance.organizationId = 'a0000000-0000-0000-0000-000000000001';
    instance.instanceAddress = 'mongo-primary:27017';
    instance.replicaSet = 'rs0';
    instance.memberState = 'PRIMARY';
    instance.mongodbVersion = '7.0.5';
    instance.isMongos = false;
    instance.status = 'healthy';
    instance.metadata = { shards: 3 };

    expect(instance.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    expect(instance.instanceAddress).toBe('mongo-primary:27017');
    expect(instance.replicaSet).toBe('rs0');
    expect(instance.memberState).toBe('PRIMARY');
    expect(instance.mongodbVersion).toBe('7.0.5');
    expect(instance.isMongos).toBe(false);
    expect(instance.status).toBe('healthy');
    expect(instance.metadata).toEqual({ shards: 3 });
  });

  it('can be used as mongos router', () => {
    const { MongoInstanceEntity } = require('../domain/entities/mongo-instance.entity');
    const router = new MongoInstanceEntity();
    router.instanceAddress = 'mongos:27017';
    router.isMongos = true;
    router.status = 'healthy';
    expect(router.isMongos).toBe(true);
    expect(router.instanceAddress).toBe('mongos:27017');
  });
});
