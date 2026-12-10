import { CredentialValidatedEvent } from '../db-aws-rds-postgresql/domain/events/credential-validated.event';
import { InstanceRegisteredEvent } from '../db-aws-rds-postgresql/domain/events/instance-registered.event';
import { InstanceStatusChangedEvent } from '../db-aws-rds-postgresql/domain/events/instance-status-changed.event';
import { ReplicaLagExceededEvent } from '../db-aws-rds-postgresql/domain/events/replica-lag-exceeded.event';
import { StorageAutoscaleDetectedEvent } from '../db-aws-rds-postgresql/domain/events/storage-autoscale-detected.event';
import { TransactionIdWraparoundRiskEvent } from '../db-aws-rds-postgresql/domain/events/transaction-id-wraparound-risk.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('CredentialValidatedEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new CredentialValidatedEvent('cred-1', SEED_ORG_ID, '123456', 'arn:aws:iam::123456:user/test');
    expect(event.credentialId).toBe('cred-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.awsAccountId).toBe('123456');
    expect(event.awsUserArn).toBe('arn:aws:iam::123456:user/test');
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('InstanceRegisteredEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new InstanceRegisteredEvent('inst-1', SEED_ORG_ID, 'my-db', 'postgres', 'cred-1');
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.dbInstanceIdentifier).toBe('my-db');
    expect(event.engine).toBe('postgres');
    expect(event.credentialId).toBe('cred-1');
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('InstanceStatusChangedEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new InstanceStatusChangedEvent('inst-1', SEED_ORG_ID, 'my-db', 'available', 'maintenance');
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.dbInstanceIdentifier).toBe('my-db');
    expect(event.previousStatus).toBe('available');
    expect(event.newStatus).toBe('maintenance');
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('ReplicaLagExceededEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new ReplicaLagExceededEvent('inst-1', SEED_ORG_ID, 'my-db', 'my-db-replica', 120, 30);
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.dbInstanceIdentifier).toBe('my-db');
    expect(event.replicaIdentifier).toBe('my-db-replica');
    expect(event.lagSeconds).toBe(120);
    expect(event.thresholdSeconds).toBe(30);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});

describe('StorageAutoscaleDetectedEvent', () => {
  it('should set all properties with maxAllocatedGb and occurredAt', () => {
    const event = new StorageAutoscaleDetectedEvent('inst-1', SEED_ORG_ID, 'my-db', 100, 200, 1000);
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.dbInstanceIdentifier).toBe('my-db');
    expect(event.previousAllocatedGb).toBe(100);
    expect(event.newAllocatedGb).toBe(200);
    expect(event.maxAllocatedGb).toBe(1000);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });

  it('should work without maxAllocatedGb', () => {
    const event = new StorageAutoscaleDetectedEvent('inst-1', SEED_ORG_ID, 'my-db', 50, 100);
    expect(event.maxAllocatedGb).toBeUndefined();
  });
});

describe('TransactionIdWraparoundRiskEvent', () => {
  it('should set all properties and occurredAt', () => {
    const event = new TransactionIdWraparoundRiskEvent('inst-1', SEED_ORG_ID, 'my-db', 1500000000, 2000000000, 75);
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.dbInstanceIdentifier).toBe('my-db');
    expect(event.maxUsedTransactionIds).toBe(1500000000);
    expect(event.threshold).toBe(2000000000);
    expect(event.percentageUsed).toBe(75);
    expect(event.occurredAt).toBeInstanceOf(Date);
  });
});
