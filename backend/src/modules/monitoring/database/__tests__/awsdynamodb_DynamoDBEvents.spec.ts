import { DynamoDBBillingModeChangedEvent } from '../db-aws-dynamodb/domain/events/DynamoDBBillingModeChanged.event';
import { DynamoDBCapacityWarningEvent } from '../db-aws-dynamodb/domain/events/DynamoDBCapacityWarning.event';
import { DynamoDBReplicationLagEvent } from '../db-aws-dynamodb/domain/events/DynamoDBReplicationLag.event';
import { DynamoDBTableConfigChangedEvent } from '../db-aws-dynamodb/domain/events/DynamoDBTableConfigChanged.event';
import { DynamoDBThrottleSpikeEvent } from '../db-aws-dynamodb/domain/events/DynamoDBThrottleSpike.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('DynamoDBBillingModeChangedEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new DynamoDBBillingModeChangedEvent(
      'table-1', SEED_ORG_ID, 'users', 'PROVISIONED', 'PAY_PER_REQUEST',
    );
    expect(event.tableId).toBe('table-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.tableName).toBe('users');
    expect(event.oldMode).toBe('PROVISIONED');
    expect(event.newMode).toBe('PAY_PER_REQUEST');
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('DynamoDBCapacityWarningEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new DynamoDBCapacityWarningEvent(
      'table-1', SEED_ORG_ID, 'orders', 'ConsumedReadCapacityUnits', 85.5, 80,
    );
    expect(event.tableId).toBe('table-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.tableName).toBe('orders');
    expect(event.metric).toBe('ConsumedReadCapacityUnits');
    expect(event.utilization).toBe(85.5);
    expect(event.threshold).toBe(80);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('DynamoDBReplicationLagEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new DynamoDBReplicationLagEvent(
      'table-1', SEED_ORG_ID, 'sessions', 'us-west-2', 5000,
    );
    expect(event.tableId).toBe('table-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.tableName).toBe('sessions');
    expect(event.region).toBe('us-west-2');
    expect(event.lagMs).toBe(5000);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('DynamoDBTableConfigChangedEvent', () => {
  it('should set all properties and occurredAt', () => {
    const changes = [{ field: 'billingMode', oldValue: 'PROVISIONED', newValue: 'PAY_PER_REQUEST' }];
    const event = new DynamoDBTableConfigChangedEvent(
      'table-1', SEED_ORG_ID, 'products', changes,
    );
    expect(event.tableId).toBe('table-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.tableName).toBe('products');
    expect(event.changes).toHaveLength(1);
    expect(event.changes[0].field).toBe('billingMode');
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('DynamoDBThrottleSpikeEvent', () => {
  it('should set all properties for READ type', () => {
    const event = new DynamoDBThrottleSpikeEvent(
      'table-1', SEED_ORG_ID, 'users', 'READ', 150, 300,
    );
    expect(event.tableId).toBe('table-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.tableName).toBe('users');
    expect(event.throttleType).toBe('READ');
    expect(event.count).toBe(150);
    expect(event.windowSeconds).toBe(300);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });

  it('should set all properties for WRITE type', () => {
    const event = new DynamoDBThrottleSpikeEvent(
      'table-2', SEED_ORG_ID, 'orders', 'WRITE', 50, 60,
    );
    expect(event.throttleType).toBe('WRITE');
    expect(event.count).toBe(50);
  });
});
