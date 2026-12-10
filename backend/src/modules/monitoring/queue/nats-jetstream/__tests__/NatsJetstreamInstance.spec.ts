import { NatsJetstreamInstance } from '../domain/aggregates/NatsJetstreamInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const BASE_CONFIG = {
  host: 'nats-js-1.local',
  port: 4222,
  monitorPort: 8222,
  clusterSize: 3,
  domain: 'telemetryflow',
};

const ORG_ID = 'bbbbbbbb-0000-0000-0000-000000000001';

describe('InstanceId (JetStream)', () => {
  it('generates a valid UUID', () => {
    const id = InstanceId.generate();
    expect(id.toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('fromString round-trips', () => {
    const raw = 'a1011000-0001-0000-0000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });

  it('throws on invalid UUID', () => {
    expect(() => InstanceId.fromString('bad')).toThrow('Invalid InstanceId');
  });
});

describe('NatsJetstreamInstance.register()', () => {
  it('creates instance with unknown status and nats-jetstream type', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.status).toBe('unknown');
    expect(instance.type).toBe('nats-jetstream');
    expect(instance.host).toBe('nats-js-1.local');
  });

  it('raises NatsJetstreamInstanceRegistered domain event', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    const events = instance.getDomainEvents() as any[];
    expect(events).toHaveLength(1);
    expect(events[0].eventName).toBe('NatsJetstreamInstanceRegistered');
  });

  it('clearDomainEvents empties list', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsJetstreamInstance.reconstitute()', () => {
  it('restores properties without events', () => {
    const instance = NatsJetstreamInstance.reconstitute({
      id: 'a1011000-0001-0000-0000-000000000001',
      name: 'tfo-js',
      type: 'nats-jetstream',
      host: 'nats-js-1.local',
      port: 4222,
      status: 'healthy',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.status).toBe('healthy');
    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsJetstreamInstance.updateStatus()', () => {
  it('updates status and raises event', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    instance.updateStatus('degraded');

    expect(instance.status).toBe('degraded');
    const events = instance.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('NatsJetstreamInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('degraded');
  });

  it('is no-op when status unchanged', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    instance.updateStatus('unknown');
    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsJetstreamInstance.updateConfig()', () => {
  it('updates name', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateConfig({ name: 'renamed-js' });
    expect(instance.name).toBe('renamed-js');
  });

  it('updates host/port from connectionConfig', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateConfig({ connectionConfig: { host: 'nats-js-2.local', port: 4333 } });
    expect(instance.host).toBe('nats-js-2.local');
    expect(instance.port).toBe(4333);
  });
});

describe('NatsJetstreamInstance.deregister()', () => {
  it('soft-deletes and raises Deregistered event', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'tfo-js',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    instance.deregister();

    expect(instance.isDeregistered()).toBe(true);
    const events = instance.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('NatsJetstreamInstanceDeregistered');
  });
});

describe('NatsJetstreamInstance query helpers', () => {
  it('isHealthy true for healthy', () => {
    const instance = NatsJetstreamInstance.reconstitute({
      id: InstanceId.generate().toString(),
      name: 'n',
      type: 'nats-jetstream',
      host: 'h',
      port: 4222,
      status: 'healthy',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isHealthy()).toBe(true);
  });

  it('isHealthy false for unknown', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isHealthy()).toBe(false);
  });

  it('isStale true when no lastSeenAt', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isStale(60_000)).toBe(true);
  });

  it('isStale false when recently seen', () => {
    const instance = NatsJetstreamInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateLastSeen(new Date());
    expect(instance.isStale(60_000)).toBe(false);
  });
});
