import { QueueInventoryItem } from '../domain/aggregates/QueueInventoryItem';

const ORG_ID = 'dddddddd-0000-0000-0000-000000000001';
const NOW = new Date('2026-01-01T12:00:00Z');

function makeItem(overrides: Partial<Parameters<typeof QueueInventoryItem.from>[0]> = {}) {
  return QueueInventoryItem.from({
    id: 'a1000004-0001-0000-0000-000000000001',
    name: 'kafka-broker-1',
    type: 'kafka',
    host: 'kafka-1.local',
    port: 9092,
    status: 'healthy',
    createdAt: NOW,
    updatedAt: NOW,
    organizationId: ORG_ID,
    ...overrides,
  });
}

describe('QueueInventoryItem.from()', () => {
  it('maps all props', () => {
    const item = makeItem();
    expect(item.id).toBe('a1000004-0001-0000-0000-000000000001');
    expect(item.name).toBe('kafka-broker-1');
    expect(item.type).toBe('kafka');
    expect(item.host).toBe('kafka-1.local');
    expect(item.port).toBe(9092);
    expect(item.status).toBe('healthy');
  });

  it('defaults status to unknown', () => {
    const item = makeItem({ status: undefined });
    expect(item.status).toBe('unknown');
  });

  it('accepts string id', () => {
    const item = makeItem({ id: 'a1000004-0001-0000-0000-000000000001' });
    expect(item.id).toBe('a1000004-0001-0000-0000-000000000001');
  });

  it('accepts object id with toString()', () => {
    const idObj = { toString: () => 'a1000004-0001-0000-0000-000000000001' };
    const item = makeItem({ id: idObj as any });
    expect(item.id).toBe('a1000004-0001-0000-0000-000000000001');
  });

  it('supports all 5 queue types', () => {
    const types = ['kafka', 'confluent-kafka', 'rabbitmq', 'nats-core', 'nats-jetstream'] as const;
    for (const type of types) {
      expect(makeItem({ type }).type).toBe(type);
    }
  });
});

describe('QueueInventoryItem.isHealthy()', () => {
  it('returns true for healthy', () => {
    expect(makeItem({ status: 'healthy' }).isHealthy()).toBe(true);
  });

  it('returns false for degraded', () => {
    expect(makeItem({ status: 'degraded' }).isHealthy()).toBe(false);
  });
});

describe('QueueInventoryItem.isStale()', () => {
  it('returns true when lastSeenAt is beyond threshold', () => {
    const item = makeItem({ lastSeenAt: new Date(Date.now() - 120_000) });
    expect(item.isStale(60_000)).toBe(true);
  });

  it('returns false when recently seen', () => {
    const item = makeItem({ lastSeenAt: new Date(Date.now() - 5_000) });
    expect(item.isStale(60_000)).toBe(false);
  });

  it('returns true when no lastSeenAt', () => {
    expect(makeItem({ lastSeenAt: undefined }).isStale(60_000)).toBe(true);
  });
});

describe('QueueInventoryItem type helpers', () => {
  it('isNats() true for nats-core and nats-jetstream', () => {
    expect(makeItem({ type: 'nats-core' }).isNats()).toBe(true);
    expect(makeItem({ type: 'nats-jetstream' }).isNats()).toBe(true);
  });

  it('isNats() false for kafka types', () => {
    expect(makeItem({ type: 'kafka' }).isNats()).toBe(false);
    expect(makeItem({ type: 'confluent-kafka' }).isNats()).toBe(false);
    expect(makeItem({ type: 'rabbitmq' }).isNats()).toBe(false);
  });

  it('isKafka() true for kafka and confluent-kafka', () => {
    expect(makeItem({ type: 'kafka' }).isKafka()).toBe(true);
    expect(makeItem({ type: 'confluent-kafka' }).isKafka()).toBe(true);
  });

  it('isKafka() false for non-kafka types', () => {
    expect(makeItem({ type: 'rabbitmq' }).isKafka()).toBe(false);
    expect(makeItem({ type: 'nats-core' }).isKafka()).toBe(false);
    expect(makeItem({ type: 'nats-jetstream' }).isKafka()).toBe(false);
  });
});
