import { CockroachDBInstance } from '../db-cockroachdb/domain/entities/cockroachdb-instance.entity';

describe('CockroachDBInstance Entity', () => {
  it('can be instantiated with the default constructor', () => {
    const instance = new CockroachDBInstance();
    expect(instance).toBeInstanceOf(CockroachDBInstance);
    expect(instance.id).toBeUndefined();
    expect(instance.sqlPort).toBeUndefined();
    expect(instance.adminPort).toBeUndefined();
    expect(instance.deletedAt).toBeUndefined();
  });

  it('accepts full field assignment for a registered cluster', () => {
    const nodes = { count: 3, regions: ['us-east-1', 'us-west-2'] };
    const zoneConfigs = { default: { replicas: 3 } };
    const metadata = { version: 'v23.1' };
    const now = new Date('2025-01-01T00:00:00Z');

    const instance = new CockroachDBInstance();
    instance.id = 'inst-1';
    instance.organizationId = 'org-1';
    instance.workspaceId = 'ws-1';
    instance.name = 'prod-cluster';
    instance.clusterId = 'cluster-abc';
    instance.description = 'Primary CockroachDB cluster';
    instance.host = 'cockroach.internal';
    instance.sqlPort = 26257;
    instance.adminPort = 8080;
    instance.nodes = nodes;
    instance.zoneConfigs = zoneConfigs;
    instance.version = 'v23.1.0';
    instance.status = 'healthy';
    instance.agentId = 'agent-1';
    instance.lastSeenAt = now;
    instance.metadata = metadata;
    instance.createdAt = now;
    instance.updatedAt = now;

    expect(instance.id).toBe('inst-1');
    expect(instance.organizationId).toBe('org-1');
    expect(instance.clusterId).toBe('cluster-abc');
    expect(instance.sqlPort).toBe(26257);
    expect(instance.adminPort).toBe(8080);
    expect(instance.nodes).toBe(nodes);
    expect(instance.zoneConfigs).toBe(zoneConfigs);
    expect(instance.status).toBe('healthy');
    expect(instance.lastSeenAt).toBe(now);
    expect(instance.metadata).toBe(metadata);
  });

  it('supports nullable fields when cluster is unregistered', () => {
    const instance = new CockroachDBInstance();
    instance.id = 'inst-2';
    instance.organizationId = 'org-2';
    instance.name = 'pending-cluster';
    instance.host = 'localhost';
    instance.sqlPort = 26257;
    instance.adminPort = 8080;
    instance.status = 'unknown';
    instance.nodes = null;
    instance.zoneConfigs = null;
    instance.metadata = null;
    instance.lastSeenAt = null;
    instance.deletedAt = null;

    expect(instance.nodes).toBeNull();
    expect(instance.zoneConfigs).toBeNull();
    expect(instance.metadata).toBeNull();
    expect(instance.lastSeenAt).toBeNull();
    expect(instance.deletedAt).toBeNull();
  });

  it('distinguishes between two instances by id', () => {
    const a = new CockroachDBInstance();
    a.id = 'inst-a';
    const b = new CockroachDBInstance();
    b.id = 'inst-b';

    expect(a.id).not.toBe(b.id);
  });
});
