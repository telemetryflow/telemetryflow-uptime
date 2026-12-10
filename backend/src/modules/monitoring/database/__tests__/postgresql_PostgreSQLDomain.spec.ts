import { QueryFingerprint } from '../db-postgresql/domain/entities/QueryFingerprint';
import { ReplicationSlot } from '../db-postgresql/domain/entities/ReplicationSlot';
import { TableStats } from '../db-postgresql/domain/entities/TableStats';
import { VacuumStatus } from '../db-postgresql/domain/entities/VacuumStatus';
import { MetricNamespace, PG_METRIC_PREFIX } from '../db-postgresql/domain/value-objects/MetricNamespace';
import { InstanceStatus, InstanceStatusEnum } from '../db-postgresql/domain/value-objects/InstanceStatus';
import { ConnectionConfig } from '../db-postgresql/domain/value-objects/ConnectionConfig';
import { InstanceId } from '../db-postgresql/domain/value-objects/InstanceId';
import { CollectionConfig } from '../db-postgresql/domain/value-objects/CollectionConfig';
import { AnalyzeQueryCommand } from '../db-postgresql/application/commands/AnalyzeQuery.command';
import { AnalyzeIndexesCommand } from '../db-postgresql/application/commands/AnalyzeIndexes.command';
import { AnalyzeVacuumCommand } from '../db-postgresql/application/commands/AnalyzeVacuum.command';
import { RegisterPgInstanceDto, SslConfigDto, CollectionConfigDto } from '../db-postgresql/application/dto/RegisterInstance.dto';
import { DatabaseInstance } from '../db-postgresql/domain/aggregates/DatabaseInstance';
import { InstanceRegisteredEvent } from '../db-postgresql/domain/events/InstanceRegistered.event';
import { InstanceStatusChangedEvent } from '../db-postgresql/domain/events/InstanceStatusChanged.event';
import { InstanceUnhealthyEvent } from '../db-postgresql/domain/events/InstanceUnhealthy.event';
import { InstanceDeregisteredEvent } from '../db-postgresql/domain/events/InstanceDeregistered.event';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('QueryFingerprint Entity', () => {
  it('constructor and getters', () => {
    const fp = new QueryFingerprint({
      queryid: 123,
      fingerprint: 'abc123def456',
      normalizedText: 'SELECT * FROM users WHERE id = ?',
      dbname: 'mydb',
      instanceId: 'inst-1',
    });
    expect(fp.queryid).toBe(123);
    expect(fp.fingerprint).toBe('abc123def456');
    expect(fp.shortHash).toBe('abc123def456');
    expect(fp.dbname).toBe('mydb');
  });

  it('equals', () => {
    const a = new QueryFingerprint({ queryid: 1, fingerprint: 'a', normalizedText: '', dbname: 'db', instanceId: 'i' });
    const b = new QueryFingerprint({ queryid: 1, fingerprint: 'b', normalizedText: '', dbname: 'db', instanceId: 'i' });
    const c = new QueryFingerprint({ queryid: 2, fingerprint: 'a', normalizedText: '', dbname: 'db', instanceId: 'i' });
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });
});

describe('ReplicationSlot Entity', () => {
  it('constructor and getters', () => {
    const slot = new ReplicationSlot({
      instanceId: 'inst-1',
      slotName: 'test_slot',
      slotType: 'logical',
      active: true,
      restartLsn: '0/1A2B3C',
      lagBytes: 1024 * 1024 * 100,
      lagSeconds: 15,
      timestamp: new Date(),
    });
    expect(slot.slotName).toBe('test_slot');
    expect(slot.slotType).toBe('logical');
    expect(slot.active).toBe(true);
    expect(slot.lagBytes).toBe(104857600);
  });

  it('isLagCritical', () => {
    const slot = new ReplicationSlot({
      instanceId: 'i', slotName: 's', slotType: 'physical',
      active: true, restartLsn: '0/1', lagBytes: 0, lagSeconds: 60, timestamp: new Date(),
    });
    expect(slot.isLagCritical()).toBe(true);
    expect(slot.isLagCritical(120)).toBe(false);
  });

  it('isOrphaned', () => {
    const active = new ReplicationSlot({
      instanceId: 'i', slotName: 's', slotType: 'physical',
      active: true, restartLsn: '0/1', lagBytes: 0, lagSeconds: 0, timestamp: new Date(),
    });
    const inactive = new ReplicationSlot({
      instanceId: 'i', slotName: 's', slotType: 'physical',
      active: false, restartLsn: '0/1', lagBytes: 0, lagSeconds: 0, timestamp: new Date(),
    });
    expect(active.isOrphaned()).toBe(false);
    expect(inactive.isOrphaned()).toBe(true);
  });

  it('lagReadable', () => {
    const make = (bytes: number) => new ReplicationSlot({
      instanceId: 'i', slotName: 's', slotType: 'physical',
      active: true, restartLsn: '0/1', lagBytes: bytes, lagSeconds: 0, timestamp: new Date(),
    });
    expect(make(500).lagReadable).toContain('B');
    expect(make(2048).lagReadable).toContain('KB');
    expect(make(2 * 1024 * 1024).lagReadable).toContain('MB');
    expect(make(3 * 1024 * 1024 * 1024).lagReadable).toContain('GB');
  });
});

describe('TableStats Entity', () => {
  const base = {
    instanceId: 'inst-1', dbname: 'mydb', schemaname: 'public', tablename: 'users',
    liveTup: 10000, deadTup: 500, bloatPct: 20,
    seqScan: 800, idxScan: 200,
    lastVacuum: null, lastAutovacuum: null, lastAnalyze: null, lastAutoanalyze: null,
    timestamp: new Date(),
  };

  it('constructor and getters', () => {
    const ts = new TableStats(base);
    expect(ts.qualifiedName).toBe('public.users');
    expect(ts.liveTup).toBe(10000);
    expect(ts.deadTup).toBe(500);
  });

  it('deadTupleRatio', () => {
    const ts = new TableStats(base);
    expect(ts.deadTupleRatio).toBeCloseTo(500 / 10500);
  });

  it('deadTupleRatio with zero total', () => {
    const ts = new TableStats({ ...base, liveTup: 0, deadTup: 0 });
    expect(ts.deadTupleRatio).toBe(0);
  });

  it('seqScanRatio', () => {
    const ts = new TableStats(base);
    expect(ts.seqScanRatio).toBeCloseTo(800 / 1000);
  });

  it('seqScanRatio with zero total', () => {
    const ts = new TableStats({ ...base, seqScan: 0, idxScan: 0 });
    expect(ts.seqScanRatio).toBe(0);
  });

  it('isBloated', () => {
    const ts = new TableStats({ ...base, bloatPct: 60 });
    expect(ts.isBloated()).toBe(true);
    expect(ts.isBloated(70)).toBe(false);
  });

  it('neverVacuumed', () => {
    expect(new TableStats(base).neverVacuumed).toBe(true);
    expect(new TableStats({ ...base, lastAutovacuum: new Date() }).neverVacuumed).toBe(false);
  });
});

describe('VacuumStatus Entity', () => {
  const base = {
    instanceId: 'inst-1', xidAge: 1500000000, xidAgePct: 75,
    deadTuples: 200000, workersActive: 2, tablesNeedingVacuum: 5,
    timestamp: new Date(),
  };

  it('constructor and getters', () => {
    const vs = new VacuumStatus(base);
    expect(vs.xidAge).toBe(1500000000);
    expect(vs.workersActive).toBe(2);
  });

  it('isXIDWraparoundWarning', () => {
    expect(new VacuumStatus({ ...base, xidAgePct: 85 }).isXIDWraparoundWarning()).toBe(true);
    expect(new VacuumStatus({ ...base, xidAgePct: 75 }).isXIDWraparoundWarning()).toBe(false);
  });

  it('isXIDWraparoundCritical', () => {
    expect(new VacuumStatus({ ...base, xidAgePct: 95 }).isXIDWraparoundCritical()).toBe(true);
    expect(new VacuumStatus({ ...base, xidAgePct: 85 }).isXIDWraparoundCritical()).toBe(false);
  });

  it('needsVacuum', () => {
    expect(new VacuumStatus(base).needsVacuum()).toBe(true);
    expect(new VacuumStatus({ ...base, deadTuples: 50000 }).needsVacuum()).toBe(false);
    expect(new VacuumStatus({ ...base, deadTuples: 50000 }).needsVacuum(40000)).toBe(true);
  });
});

describe('MetricNamespace VO', () => {
  it('fromString valid', () => {
    const ns = MetricNamespace.fromString('db.postgresql.connections');
    expect(ns.toString()).toBe('db.postgresql.connections');
  });

  it('fromString invalid throws', () => {
    expect(() => MetricNamespace.fromString('db.mysql.connections')).toThrow();
  });

  it('join', () => {
    const ns = MetricNamespace.join('connections', 'active');
    expect(ns.toString()).toBe('db.postgresql.connections.active');
  });

  it('equals', () => {
    const a = MetricNamespace.fromString('db.postgresql.cpu');
    const b = MetricNamespace.fromString('db.postgresql.cpu');
    const c = MetricNamespace.fromString('db.postgresql.mem');
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });

  it('PG_METRIC_PREFIX constant', () => {
    expect(PG_METRIC_PREFIX).toBe('db.postgresql.');
  });
});

describe('PostgreSQL InstanceStatus VO', () => {
  it('static factories', () => {
    expect(InstanceStatus.HEALTHY.isOperational()).toBe(true);
    expect(InstanceStatus.DEGRADED.isOperational()).toBe(true);
    expect(InstanceStatus.UNREACHABLE.isOperational()).toBe(false);
    expect(InstanceStatus.UNKNOWN.isOperational()).toBe(false);
  });

  it('fromString', () => {
    expect(InstanceStatus.fromString('healthy').equals(InstanceStatus.HEALTHY)).toBe(true);
    expect(InstanceStatus.fromString('degraded').equals(InstanceStatus.DEGRADED)).toBe(true);
    expect(InstanceStatus.fromString('invalid').equals(InstanceStatus.UNKNOWN)).toBe(true);
  });

  it('severityLevel', () => {
    expect(InstanceStatus.HEALTHY.severityLevel()).toBe(0);
    expect(InstanceStatus.DEGRADED.severityLevel()).toBe(1);
    expect(InstanceStatus.UNREACHABLE.severityLevel()).toBe(2);
    expect(InstanceStatus.UNKNOWN.severityLevel()).toBe(3);
  });

  it('toString and valueOf', () => {
    expect(InstanceStatus.HEALTHY.toString()).toBe('healthy');
    expect(InstanceStatus.HEALTHY.valueOf()).toBe(InstanceStatusEnum.HEALTHY);
  });
});

describe('PostgreSQL ConnectionConfig VO', () => {
  it('valid config', () => {
    const config = new ConnectionConfig({
      host: 'localhost', port: 5432, username: 'postgres', tlsEnabled: false,
    });
    expect(config.host).toBe('localhost');
    expect(config.port).toBe(5432);
    expect(config.connectTimeoutSeconds).toBe(10);
    expect(config.maxPoolSize).toBe(5);
    expect(config.tlsEnabled).toBe(false);
  });

  it('full config', () => {
    const config = new ConnectionConfig({
      host: 'localhost', port: 5432, username: 'pg', encryptedPassword: 'enc',
      databaseName: 'mydb', tlsEnabled: true, sslMode: 'verify-full',
      connectTimeoutSeconds: 30, maxPoolSize: 10,
    });
    expect(config.encryptedPassword).toBe('enc');
    expect(config.sslMode).toBe('verify-full');
  });

  it('throws on empty host', () => {
    expect(() => new ConnectionConfig({ host: '', port: 5432, username: 'pg', tlsEnabled: false })).toThrow();
  });

  it('throws on invalid port', () => {
    expect(() => new ConnectionConfig({ host: 'h', port: 0, username: 'pg', tlsEnabled: false })).toThrow();
  });

  it('throws on empty username', () => {
    expect(() => new ConnectionConfig({ host: 'h', port: 5432, username: '', tlsEnabled: false })).toThrow();
  });

  it('toSafeJSON redacts password', () => {
    const config = new ConnectionConfig({
      host: 'h', port: 5432, username: 'pg', encryptedPassword: 'secret', tlsEnabled: false,
    });
    const safe = config.toSafeJSON();
    expect(safe.encryptedPassword).toBe('***');
  });

  it('toSafeJSON undefined password', () => {
    const config = new ConnectionConfig({ host: 'h', port: 5432, username: 'pg', tlsEnabled: false });
    expect(config.toSafeJSON().encryptedPassword).toBeUndefined();
  });

  it('toObject and fromObject roundtrip', () => {
    const config = new ConnectionConfig({
      host: 'h', port: 5432, username: 'pg', encryptedPassword: 'enc',
      databaseName: 'db', tlsEnabled: true,
    });
    const obj = config.toObject();
    expect(obj.host).toBe('h');
    const restored = ConnectionConfig.fromObject(obj as unknown as Record<string, unknown>);
    expect(restored.host).toBe('h');
    expect(restored.encryptedPassword).toBe('enc');
  });
});

describe('PostgreSQL InstanceId VO', () => {
  it('generate creates an id', () => {
    const id = InstanceId.generate();
    expect(id.toString()).toBeDefined();
    expect(typeof id.toString()).toBe('string');
    expect(id.toString().length).toBeGreaterThan(0);
  });

  it('fromString with valid UUID format', () => {
    const id = InstanceId.fromString('b0000000-0000-0000-0000-000000000001');
    expect(id.toString()).toBe('b0000000-0000-0000-0000-000000000001');
  });

  it('equals', () => {
    const a = InstanceId.fromString('b0000000-0000-0000-0000-000000000001');
    const b = InstanceId.fromString('b0000000-0000-0000-0000-000000000001');
    expect(a.equals(b)).toBe(true);
  });

  it('valueOf', () => {
    const id = InstanceId.fromString('b0000000-0000-0000-0000-000000000001');
    expect(id.valueOf()).toBe('b0000000-0000-0000-0000-000000000001');
  });
});

describe('CollectionConfig VO', () => {
  it('defaults', () => {
    const config = new CollectionConfig();
    expect(config.metricsIntervalSeconds).toBe(15);
    expect(config.queryStatsIntervalSeconds).toBe(60);
    expect(config.tableStatsIntervalSeconds).toBe(300);
    expect(config.collectQueryText).toBe(true);
    expect(config.maxQueryTextLength).toBe(4096);
    expect(config.collectExplainPlans).toBe(false);
    expect(config.slowQueryThresholdMs).toBe(1000);
    expect(config.includeDatabases).toEqual([]);
    expect(config.excludeDatabases).toEqual([]);
    expect(config.excludeSchemas).toEqual(['pg_catalog', 'information_schema']);
    expect(config.collectSystemTables).toBe(false);
  });

  it('custom values', () => {
    const config = new CollectionConfig({
      metricsIntervalSeconds: 30,
      slowQueryThresholdMs: 500,
      includeDatabases: ['mydb'],
    });
    expect(config.metricsIntervalSeconds).toBe(30);
    expect(config.slowQueryThresholdMs).toBe(500);
    expect(config.includeDatabases).toEqual(['mydb']);
  });

  it('toObject and fromObject roundtrip', () => {
    const config = new CollectionConfig({ metricsIntervalSeconds: 30 });
    const obj = config.toObject();
    expect(obj.metricsIntervalSeconds).toBe(30);
    const restored = CollectionConfig.fromObject(obj as unknown as Record<string, unknown>);
    expect(restored.metricsIntervalSeconds).toBe(30);
  });
});

describe('PostgreSQL Commands', () => {
  it('AnalyzeQueryCommand', () => {
    const cmd = new AnalyzeQueryCommand('inst-1', ORG_ID, 123);
    expect(cmd.instanceId).toBe('inst-1');
    expect(cmd.queryid).toBe(123);
  });

  it('AnalyzeQueryCommand without queryid', () => {
    const cmd = new AnalyzeQueryCommand('inst-1', ORG_ID);
    expect(cmd.queryid).toBeUndefined();
  });

  it('AnalyzeIndexesCommand', () => {
    const cmd = new AnalyzeIndexesCommand('inst-1', ORG_ID);
    expect(cmd.instanceId).toBe('inst-1');
    expect(cmd.organizationId).toBe(ORG_ID);
  });

  it('AnalyzeVacuumCommand', () => {
    const cmd = new AnalyzeVacuumCommand('inst-1', ORG_ID);
    expect(cmd.instanceId).toBe('inst-1');
  });
});

describe('DatabaseInstance Aggregate (postgresql)', () => {
  const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

  it('register should raise InstanceRegisteredEvent', () => {
    const inst = DatabaseInstance.register({
      name: 'test-pg',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      collectionConfig: { metricsIntervalSeconds: 30 },
      organizationId: ORG_ID,
    });
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceRegisteredEvent);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toEqual([]);
  });

  it('register with all optional fields', () => {
    const inst = DatabaseInstance.register({
      name: 'full-pg',
      displayName: 'Full PG',
      provider: 'aws-rds',
      region: 'us-east-1',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: true },
      collectionConfig: { slowQueryThresholdMs: 500 },
      organizationId: ORG_ID,
      workspaceId: 'ws-1',
      tenantId: 't-1',
    });
    expect(inst.displayName).toBe('Full PG');
    expect(inst.provider).toBe('aws-rds');
    expect(inst.region).toBe('us-east-1');
    expect(inst.workspaceId).toBe('ws-1');
    expect(inst.tenantId).toBe('t-1');
  });

  it('reconstitute with all fields', () => {
    const inst = DatabaseInstance.reconstitute({
      id: 'b0000000-0000-0000-0000-000000000001',
      name: 'recon-pg',
      displayName: 'Reconstituted',
      type: 'postgresql',
      version: '16.0',
      provider: 'self-hosted',
      region: 'eu-west-1',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      collectionConfig: { metricsIntervalSeconds: 15 },
      status: 'healthy',
      lastSeenAt: new Date(),
      metadata: { key: 'val' },
      organizationId: ORG_ID,
      workspaceId: 'ws-1',
      tenantId: 't-1',
      createdAt: new Date('2025-01-01'),
      updatedAt: new Date('2025-01-02'),
      deletedAt: undefined,
    });
    expect(inst.name).toBe('recon-pg');
    expect(inst.displayName).toBe('Reconstituted');
    expect(inst.version).toBe('16.0');
    expect(inst.metadata).toEqual({ key: 'val' });
  });

  it('updateConfig should update both configs', () => {
    const inst = DatabaseInstance.register({
      name: 'cfg-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.clearDomainEvents();
    inst.updateConfig({
      connectionConfig: { host: 'new-host', port: 5433, username: 'new-u', tlsEnabled: true },
      collectionConfig: { metricsIntervalSeconds: 60 },
    });
    expect(inst.connectionConfig.host).toBe('new-host');
    expect(inst.collectionConfig.metricsIntervalSeconds).toBe(60);
  });

  it('updateConfig should only update connectionConfig if provided', () => {
    const inst = DatabaseInstance.register({
      name: 'cfg-test2',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    const originalInterval = inst.collectionConfig.metricsIntervalSeconds;
    inst.updateConfig({
      connectionConfig: { host: 'h2', port: 5433, username: 'u2', tlsEnabled: false },
    });
    expect(inst.connectionConfig.host).toBe('h2');
    expect(inst.collectionConfig.metricsIntervalSeconds).toBe(originalInterval);
  });

  it('updateStatus should raise InstanceUnhealthyEvent for non-operational status', () => {
    const inst = DatabaseInstance.register({
      name: 'health-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.clearDomainEvents();
    inst.updateStatus(InstanceStatus.UNREACHABLE);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(2);
    expect(events[0]).toBeInstanceOf(InstanceStatusChangedEvent);
    expect(events[1]).toBeInstanceOf(InstanceUnhealthyEvent);
  });

  it('updateStatus should not raise events when status unchanged', () => {
    const inst = DatabaseInstance.register({
      name: 'same-status',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.clearDomainEvents();
    inst.updateStatus(InstanceStatus.UNKNOWN);
    expect(inst.getDomainEvents()).toHaveLength(0);
  });

  it('updateStatus to degraded raises status changed but NOT unhealthy (degraded is operational)', () => {
    const inst = DatabaseInstance.register({
      name: 'degraded-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.clearDomainEvents();
    inst.updateStatus(InstanceStatus.DEGRADED);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceStatusChangedEvent);
  });

  it('updateLastSeen with explicit timestamp', () => {
    const inst = DatabaseInstance.register({
      name: 'seen-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    const ts = new Date('2025-06-01');
    inst.updateLastSeen(ts);
    expect(inst.lastSeenAt).toEqual(ts);
  });

  it('updateLastSeen without timestamp uses now', () => {
    const inst = DatabaseInstance.register({
      name: 'seen-test2',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    const before = Date.now();
    inst.updateLastSeen();
    const after = Date.now();
    expect(inst.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(inst.lastSeenAt!.getTime()).toBeLessThanOrEqual(after);
  });

  it('deregister should raise InstanceDeregisteredEvent', () => {
    const inst = DatabaseInstance.register({
      name: 'dereg-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.clearDomainEvents();
    inst.deregister();
    expect(inst.deletedAt).toBeInstanceOf(Date);
    expect(inst.isDeregistered()).toBe(true);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceDeregisteredEvent);
  });

  it('isHealthy returns true only for HEALTHY status', () => {
    const inst = DatabaseInstance.register({
      name: 'healthy-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    expect(inst.isHealthy()).toBe(false);
    inst.updateStatus(InstanceStatus.HEALTHY);
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale returns true when no lastSeenAt', () => {
    const inst = DatabaseInstance.register({
      name: 'stale-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    expect(inst.isStale(1000)).toBe(true);
  });

  it('isStale returns false when recently seen', () => {
    const inst = DatabaseInstance.register({
      name: 'fresh-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.updateLastSeen(new Date());
    expect(inst.isStale(60000)).toBe(false);
  });

  it('isStale returns true when threshold exceeded', () => {
    const inst = DatabaseInstance.register({
      name: 'old-test',
      connectionConfig: { host: 'h', port: 5432, username: 'u', tlsEnabled: false },
      organizationId: ORG_ID,
    });
    inst.updateLastSeen(new Date(Date.now() - 10000));
    expect(inst.isStale(5000)).toBe(true);
  });
});

describe('RegisterPgInstanceDto', () => {
  it('can be instantiated', () => {
    const dto = new RegisterPgInstanceDto();
    dto.name = 'test';
    dto.host = 'localhost';
    dto.port = 5432;
    dto.user = 'postgres';
    dto.password = 'secret';
    dto.dbname = 'mydb';
    dto.sslmode = 'disable';
    dto.provider = 'self-hosted';
    expect(dto.name).toBe('test');
  });

  it('SslConfigDto can be instantiated', () => {
    const dto = new SslConfigDto();
    dto.tlsCaCert = 'cert-data';
    expect(dto.tlsCaCert).toBe('cert-data');
  });

  it('CollectionConfigDto can be instantiated', () => {
    const dto = new CollectionConfigDto();
    dto.metricsIntervalSeconds = 30;
    expect(dto.metricsIntervalSeconds).toBe(30);
  });
});
