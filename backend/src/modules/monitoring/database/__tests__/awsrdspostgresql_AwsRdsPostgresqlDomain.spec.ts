import { AwsCredential } from '../db-aws-rds-postgresql/domain/entities/aws-credential.entity';
import { RdsPostgresqlInstance, InstanceStatus } from '../db-aws-rds-postgresql/domain/entities/rds-postgresql-instance.entity';
import { CloudWatchMetric } from '../db-aws-rds-postgresql/domain/value-objects/cloudwatch-metric.vo';
import { EnhancedMonitoringPayload } from '../db-aws-rds-postgresql/domain/value-objects/enhanced-monitoring-payload.vo';
import { PerformanceInsightsResult } from '../db-aws-rds-postgresql/domain/value-objects/performance-insights-result.vo';
import { PgLogEntry } from '../db-aws-rds-postgresql/domain/value-objects/pg-log-entry.vo';
import { PgStatStatementsEntry } from '../db-aws-rds-postgresql/domain/value-objects/pg-stat-statements-entry.vo';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('AwsCredential', () => {
  describe('register', () => {
    it('should create a credential with defaults', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      expect(cred.id).toBeDefined();
      expect(cred.organizationId).toBe(SEED_ORG_ID);
      expect(cred.isValid).toBe(false);
      expect(cred.isDefault).toBe(false);
      expect(cred.tags).toEqual({});
      expect(cred.createdAt).toBeInstanceOf(Date);
      expect(cred.updatedAt).toBeInstanceOf(Date);
      expect(cred.deletedAt).toBeUndefined();
    });

    it('should create a credential with all props', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        workspaceId: 'ws-1',
        credentialName: 'Full Cred',
        awsRegion: 'us-west-2',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
        roleArn: 'arn:aws:iam::123:role/Role',
        externalId: 'ext-id',
        isValid: true,
        lastValidatedAt: new Date(),
        awsAccountId: '123456',
        awsUserArn: 'arn:aws:iam::123456:user/test',
        isDefault: true,
        tags: { env: 'prod' },
      });

      expect(cred.workspaceId).toBe('ws-1');
      expect(cred.roleArn).toBe('arn:aws:iam::123:role/Role');
      expect(cred.externalId).toBe('ext-id');
      expect(cred.isValid).toBe(true);
      expect(cred.awsAccountId).toBe('123456');
      expect(cred.isDefault).toBe(true);
      expect(cred.tags).toEqual({ env: 'prod' });
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute from persistence', () => {
      const date = new Date('2025-01-01');
      const cred = AwsCredential.reconstitute({
        id: 'cred-1',
        organizationId: SEED_ORG_ID,
        credentialName: 'Recon',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
        isValid: true,
        createdAt: date,
        updatedAt: date,
        isDefault: false,
        tags: {},
      });

      expect(cred.id).toBe('cred-1');
      expect(cred.credentialName).toBe('Recon');
      expect(cred.createdAt).toBe(date);
      expect(cred.getDomainEvents()).toEqual([]);
    });
  });

  describe('markValidated', () => {
    it('should mark as valid and push domain event', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      cred.markValidated('123456', 'arn:aws:iam::123456:user/test');

      expect(cred.isValid).toBe(true);
      expect(cred.awsAccountId).toBe('123456');
      expect(cred.awsUserArn).toBe('arn:aws:iam::123456:user/test');
      expect(cred.lastValidatedAt).toBeInstanceOf(Date);
      const events = cred.getDomainEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toHaveProperty('eventName', 'CredentialValidated');
    });
  });

  describe('markInvalid', () => {
    it('should mark as invalid', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
        isValid: true,
      });

      cred.markInvalid('some error');

      expect(cred.isValid).toBe(false);
    });
  });

  describe('update', () => {
    it('should update provided fields', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Old',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      cred.update({ credentialName: 'New', awsRegion: 'eu-west-1', tags: { updated: 'true' } });

      expect(cred.credentialName).toBe('New');
      expect(cred.awsRegion).toBe('eu-west-1');
      expect(cred.tags).toEqual({ updated: 'true' });
    });

    it('should not update undefined fields', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Old',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      cred.update({ credentialName: undefined });

      expect(cred.credentialName).toBe('Old');
    });

    it('should update roleArn and externalId', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      cred.update({ roleArn: 'arn:new', externalId: 'ext2', isDefault: true });

      expect(cred.roleArn).toBe('arn:new');
      expect(cred.externalId).toBe('ext2');
      expect(cred.isDefault).toBe(true);
    });
  });

  describe('updateEncryptedSecret', () => {
    it('should update encrypted secret', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'old',
      });

      cred.updateEncryptedSecret('new-enc');

      expect(cred.encryptedSecretAccessKey).toBe('new-enc');
    });
  });

  describe('deregister', () => {
    it('should soft delete', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      expect(cred.isDeregistered()).toBe(false);

      cred.deregister();

      expect(cred.isDeregistered()).toBe(true);
      expect(cred.deletedAt).toBeInstanceOf(Date);
    });
  });

  describe('requiresRoleAssumption', () => {
    it('should return true when roleArn set', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
        roleArn: 'arn:aws:iam::123:role/Role',
      });

      expect(cred.requiresRoleAssumption).toBe(true);
    });

    it('should return false when no roleArn', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      expect(cred.requiresRoleAssumption).toBe(false);
    });
  });

  describe('domain events', () => {
    it('should clear domain events', () => {
      const cred = AwsCredential.register({
        organizationId: SEED_ORG_ID,
        credentialName: 'Test',
        awsRegion: 'us-east-1',
        accessKeyId: 'AKID',
        encryptedSecretAccessKey: 'enc',
      });

      cred.markValidated('123', 'arn');
      expect(cred.getDomainEvents()).toHaveLength(1);

      cred.clearDomainEvents();
      expect(cred.getDomainEvents()).toHaveLength(0);
    });
  });
});

describe('RdsPostgresqlInstance', () => {
  describe('register', () => {
    it('should create instance with defaults', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      expect(inst.id).toBeDefined();
      expect(inst.dbInstanceStatus).toBe('available');
      expect(inst.storageEncrypted).toBe(false);
      expect(inst.multiAz).toBe(false);
      expect(inst.autoMinorVersionUpgrade).toBe(true);
      expect(inst.deletionProtection).toBe(true);
      expect(inst.backupRetentionPeriod).toBe(0);
      expect(inst.performanceInsightsEnabled).toBe(false);
      expect(inst.enhancedMonitoringEnabled).toBe(false);
      expect(inst.readReplicaIdentifiers).toEqual([]);
      expect(inst.enabledCloudwatchLogsExports).toEqual([]);
      expect(inst.vpcSecurityGroups).toEqual([]);
      expect(inst.awsTags).toEqual([]);
      expect(inst.tags).toEqual({});
      expect(inst.pendingModifiedValues).toBeNull();
      const events = inst.getDomainEvents();
      expect(events).toHaveLength(1);
      expect(events[0]).toHaveProperty('eventName', 'InstanceRegistered');
    });

    it('should create instance with all props', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        workspaceId: 'ws-1',
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        engineVersion: '15.4',
        dbInstanceClass: 'db.m5.large',
        dbInstanceStatus: 'modifying',
        allocatedStorage: 100,
        storageType: 'gp3',
        storageEncrypted: true,
        multiAz: true,
        availabilityZone: 'us-east-1a',
        endpointAddress: 'test-db.xxxxx.rds.amazonaws.com',
        endpointPort: 5432,
        backupRetentionPeriod: 7,
        performanceInsightsEnabled: true,
        enhancedMonitoringEnabled: true,
        readReplicaIdentifiers: ['replica-1'],
        enabledCloudwatchLogsExports: ['postgresql'],
        vpcSecurityGroups: [{ vpcSecurityGroupId: 'sg-1', status: 'active' }],
        awsTags: [{ key: 'env', value: 'prod' }],
        displayName: 'My DB',
        tags: { team: 'backend' },
      });

      expect(inst.engineVersion).toBe('15.4');
      expect(inst.dbInstanceClass).toBe('db.m5.large');
      expect(inst.allocatedStorage).toBe(100);
      expect(inst.storageEncrypted).toBe(true);
      expect(inst.multiAz).toBe(true);
      expect(inst.backupRetentionPeriod).toBe(7);
      expect(inst.performanceInsightsEnabled).toBe(true);
      expect(inst.readReplicaIdentifiers).toEqual(['replica-1']);
      expect(inst.displayName).toBe('My DB');
    });
  });

  describe('reconstitute', () => {
    it('should reconstitute from persistence', () => {
      const date = new Date('2025-01-01');
      const inst = RdsPostgresqlInstance.reconstitute({
        id: 'inst-1',
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: 'available',
        storageEncrypted: true,
        multiAz: true,
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        backupRetentionPeriod: 7,
        performanceInsightsEnabled: true,
        enhancedMonitoringEnabled: false,
        readReplicaIdentifiers: [],
        enabledCloudwatchLogsExports: [],
        pendingModifiedValues: null,
        vpcSecurityGroups: [],
        awsTags: [],
        tags: {},
        createdAt: date,
        updatedAt: date,
      });

      expect(inst.id).toBe('inst-1');
      expect(inst.getDomainEvents()).toEqual([]);
      expect(inst.lastSyncAt).toBeUndefined();
    });

    it('should reconstitute with sync error', () => {
      const inst = RdsPostgresqlInstance.reconstitute({
        id: 'inst-1',
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: 'available',
        storageEncrypted: false,
        multiAz: false,
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        backupRetentionPeriod: 0,
        performanceInsightsEnabled: false,
        enhancedMonitoringEnabled: false,
        readReplicaIdentifiers: [],
        enabledCloudwatchLogsExports: [],
        pendingModifiedValues: null,
        vpcSecurityGroups: [],
        awsTags: [],
        tags: {},
        lastSyncError: 'timeout',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(inst.lastSyncError).toBe('timeout');
    });
  });

  describe('updateStatus', () => {
    it('should transition from available to maintenance', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });
      inst.clearDomainEvents();

      inst.updateStatus('maintenance');

      expect(inst.dbInstanceStatus).toBe('maintenance');
      expect(inst.getDomainEvents()).toHaveLength(1);
      expect(inst.getDomainEvents()[0]).toHaveProperty('eventName', 'InstanceStatusChanged');
    });

    it('should ignore invalid transitions', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });
      inst.clearDomainEvents();

      inst.updateStatus('creating');

      expect(inst.dbInstanceStatus).toBe('available');
      expect(inst.getDomainEvents()).toHaveLength(0);
    });

    it('should not push event for same status', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });
      inst.clearDomainEvents();

      inst.updateStatus('available');

      expect(inst.getDomainEvents()).toHaveLength(0);
    });

    it('should handle valid transitions: available -> stopping -> stopped -> available', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      inst.updateStatus('stopping');
      expect(inst.dbInstanceStatus).toBe('stopping');

      inst.updateStatus('stopped');
      expect(inst.dbInstanceStatus).toBe('stopped');

      inst.updateStatus('available');
      expect(inst.dbInstanceStatus).toBe('available');
    });

    it('should handle unknown -> failed -> deleting transition', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      inst.updateStatus('unknown');
      expect(inst.dbInstanceStatus).toBe('unknown');

      inst.updateStatus('failed');
      expect(inst.dbInstanceStatus).toBe('failed');

      inst.updateStatus('deleting');
      expect(inst.dbInstanceStatus).toBe('deleting');
    });

    it('should handle unknown -> available transition', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      inst.updateStatus('unknown');
      expect(inst.dbInstanceStatus).toBe('unknown');

      inst.updateStatus('available');
      expect(inst.dbInstanceStatus).toBe('available');
    });
  });

  describe('updateFromAws', () => {
    it('should update fields from AWS data', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      inst.updateFromAws({
        engineVersion: '15.5',
        dbInstanceClass: 'db.r5.large',
        allocatedStorage: 200,
        storageType: 'io1',
        multiAz: true,
        availabilityZone: 'us-east-1b',
        endpointAddress: 'new.xxxxx.rds.amazonaws.com',
        endpointPort: 5433,
        backupRetentionPeriod: 14,
        maxAllocatedStorage: 1000,
        readReplicaIdentifiers: ['replica-1'],
        performanceInsightsEnabled: true,
        enhancedMonitoringEnabled: true,
        enabledCloudwatchLogsExports: ['postgresql', 'upgrade'],
        pendingModifiedValues: { port: 5432 },
        vpcSecurityGroups: [{ vpcSecurityGroupId: 'sg-2', status: 'active' }],
        awsTags: [{ key: 'env', value: 'staging' }],
      });

      expect(inst.engineVersion).toBe('15.5');
      expect(inst.dbInstanceClass).toBe('db.r5.large');
      expect(inst.allocatedStorage).toBe(200);
      expect(inst.storageType).toBe('io1');
      expect(inst.multiAz).toBe(true);
      expect(inst.lastSyncAt).toBeInstanceOf(Date);
      expect(inst.lastSyncError).toBeUndefined();
    });

    it('should handle status change via updateFromAws', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });
      inst.clearDomainEvents();

      inst.updateFromAws({ dbInstanceStatus: 'maintenance' });

      expect(inst.dbInstanceStatus).toBe('maintenance');
      expect(inst.getDomainEvents().some(e => (e as any).eventName === 'InstanceStatusChanged')).toBe(true);
    });

    it('should ignore undefined fields', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        engineVersion: '15.4',
      });

      inst.updateFromAws({});

      expect(inst.engineVersion).toBe('15.4');
    });
  });

  describe('recordSyncError', () => {
    it('should record sync error', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      inst.recordSyncError('timeout');

      expect(inst.lastSyncError).toBe('timeout');
      expect(inst.lastSyncAt).toBeInstanceOf(Date);
    });
  });

  describe('deregister', () => {
    it('should soft delete', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      expect(inst.isDeregistered()).toBe(false);

      inst.deregister();

      expect(inst.isDeregistered()).toBe(true);
      expect(inst.dbInstanceStatus).toBe('deleting');
    });
  });

  describe('isReadReplica', () => {
    it('should return true when readReplicaSourceIdentifier is set', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'replica',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        readReplicaSourceIdentifier: 'primary',
      });

      expect(inst.isReadReplica).toBe(true);
    });

    it('should return false when no readReplicaSourceIdentifier', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      expect(inst.isReadReplica).toBe(false);
    });
  });

  describe('hasReplicas', () => {
    it('should return true when readReplicaIdentifiers has items', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        readReplicaIdentifiers: ['replica-1'],
      });

      expect(inst.hasReplicas).toBe(true);
    });

    it('should return false when readReplicaIdentifiers is empty', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      expect(inst.hasReplicas).toBe(false);
    });
  });

  describe('isHealthy', () => {
    const healthyStatuses: InstanceStatus[] = ['available', 'backing-up', 'modifying'];
    const unhealthyStatuses: InstanceStatus[] = ['failed', 'stopped', 'deleting', 'unknown', 'maintenance', 'creating', 'upgrading', 'rebooting', 'restoring', 'stopping', 'starting', 'incompatible-parameters', 'incompatible-restore', 'storage-optimization'];

    it.each(healthyStatuses)('should be healthy for status %s', (status) => {
      const inst = RdsPostgresqlInstance.reconstitute({
        id: 'inst-1',
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: status,
        storageEncrypted: false,
        multiAz: false,
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        backupRetentionPeriod: 0,
        performanceInsightsEnabled: false,
        enhancedMonitoringEnabled: false,
        readReplicaIdentifiers: [],
        enabledCloudwatchLogsExports: [],
        pendingModifiedValues: null,
        vpcSecurityGroups: [],
        awsTags: [],
        tags: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(inst.isHealthy).toBe(true);
    });

    it.each(unhealthyStatuses)('should not be healthy for status %s', (status) => {
      const inst = RdsPostgresqlInstance.reconstitute({
        id: 'inst-1',
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: status,
        storageEncrypted: false,
        multiAz: false,
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        backupRetentionPeriod: 0,
        performanceInsightsEnabled: false,
        enhancedMonitoringEnabled: false,
        readReplicaIdentifiers: [],
        enabledCloudwatchLogsExports: [],
        pendingModifiedValues: null,
        vpcSecurityGroups: [],
        awsTags: [],
        tags: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      expect(inst.isHealthy).toBe(false);
    });
  });

  describe('domain events', () => {
    it('should clear domain events', () => {
      const inst = RdsPostgresqlInstance.register({
        organizationId: SEED_ORG_ID,
        credentialId: 'cred-1',
        dbInstanceIdentifier: 'test-db',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
      });

      expect(inst.getDomainEvents()).toHaveLength(1);
      inst.clearDomainEvents();
      expect(inst.getDomainEvents()).toHaveLength(0);
    });
  });
});

describe('CloudWatchMetric', () => {
  it('should create and check unit types', () => {
    const ts = new Date();
    const metric = new CloudWatchMetric(ts, 'CPUUtilization', 50, 'Percent', 'test-db');

    expect(metric.isPercentage).toBe(true);
    expect(metric.isBytes).toBe(false);
    expect(metric.isRate).toBe(false);
    expect(metric.isTime).toBe(false);
  });

  it('should detect bytes unit', () => {
    const metric = new CloudWatchMetric(new Date(), 'FreeStorageSpace', 100, 'Bytes', 'test-db');
    expect(metric.isBytes).toBe(true);
  });

  it('should detect rate units', () => {
    const rate1 = new CloudWatchMetric(new Date(), 'ReadIOPS', 100, 'Count/Second', 'test-db');
    expect(rate1.isRate).toBe(true);

    const rate2 = new CloudWatchMetric(new Date(), 'Throughput', 100, 'Bytes/Second', 'test-db');
    expect(rate2.isRate).toBe(true);
  });

  it('should detect time unit', () => {
    const metric = new CloudWatchMetric(new Date(), 'Latency', 0.5, 'Seconds', 'test-db');
    expect(metric.isTime).toBe(true);
  });

  it('should convert to metric record', () => {
    const ts = new Date('2025-01-01T00:00:00Z');
    const metric = new CloudWatchMetric(ts, 'CPUUtilization', 50, 'Percent', 'test-db', { inst: 'db-1' });

    const record = metric.toMetricRecord();

    expect(record.timestamp).toBe(ts.toISOString());
    expect(record.metric_name).toBe('CPUUtilization');
    expect(record.value).toBe(50);
    expect(record.unit).toBe('Percent');
    expect(record.instance_identifier).toBe('test-db');
    expect(record.dimensions).toEqual({ inst: 'db-1' });
  });

  it('should create from CloudWatch response with defaults', () => {
    const metric = CloudWatchMetric.fromCloudWatchResponse(new Date(), 42, 'CPUUtilization', 'test-db');

    expect(metric.unit).toBe('None');
    expect(metric.dimensions).toEqual({});
  });

  it('should create from CloudWatch response with all params', () => {
    const metric = CloudWatchMetric.fromCloudWatchResponse(new Date(), 42, 'CPUUtilization', 'test-db', 'Percent', { db: 'mydb' });

    expect(metric.unit).toBe('Percent');
    expect(metric.dimensions).toEqual({ db: 'mydb' });
  });
});

describe('EnhancedMonitoringPayload', () => {
  const basePayload = new EnhancedMonitoringPayload(
    'test-db',
    '2025-01-01T00:00:00Z',
    1, 5, 30, 60, 2, 38, 0.5,
    1024, 2048, 512, 1024, 4608,
    2048, 256, 2304, 11.1,
    0.5, 0.3, 0.1,
    2, 50, 0,
    [{ mountPoint: '/', name: 'xvda', total: 100, used: 50, usedPct: 50 }],
    [{ interface: 'eth0', rx: 1024, tx: 512 }],
    [{ device: 'xvda', readIOsPS: 100, writeIOsPS: 50, readKbPS: 1024, writeKbPS: 512, await: 5, avgQueueLen: 0.5 }],
    [{ name: 'postgres', vss: 1024, rss: 512, pid: 1234, cpuUsed: 5, memoryUsedPct: 10 }],
  );

  it('should compute memoryUtilizationPct', () => {
    expect(basePayload.memoryUtilizationPct).toBeCloseTo((2048 + 512 + 1024) / 4608 * 100, 1);
  });

  it('should compute cpuUtilizationPct', () => {
    expect(basePayload.cpuUtilizationPct).toBe(40);
  });

  it('should compute swapUtilizationPct', () => {
    expect(basePayload.swapUtilizationPct).toBe(11.1);
  });

  it('should compute totalDiskReadKbPS', () => {
    expect(basePayload.totalDiskReadKbPS).toBe(1024);
  });

  it('should compute totalDiskWriteKbPS', () => {
    expect(basePayload.totalDiskWriteKbPS).toBe(512);
  });

  it('should compute totalNetworkRx', () => {
    expect(basePayload.totalNetworkRx).toBe(1024);
  });

  it('should compute totalNetworkTx', () => {
    expect(basePayload.totalNetworkTx).toBe(512);
  });

  it('should handle zero memoryTotal', () => {
    const payload = new EnhancedMonitoringPayload(
      'test-db', 'ts', 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0, 0, 0,
      [], [], [], [],
    );
    expect(payload.memoryUtilizationPct).toBe(0);
  });

  it('should handle empty arrays for disk IO and network', () => {
    const payload = new EnhancedMonitoringPayload(
      'test-db', 'ts', 0, 0, 0, 100, 0, 0, 0,
      0, 0, 0, 0, 0,
      0, 0, 0, 0,
      0, 0, 0, 0, 0, 0,
      [], [], [], [],
    );
    expect(payload.totalDiskReadKbPS).toBe(0);
    expect(payload.totalDiskWriteKbPS).toBe(0);
    expect(payload.totalNetworkRx).toBe(0);
    expect(payload.totalNetworkTx).toBe(0);
  });

  describe('equals', () => {
    it('should be equal when identifier and timestamp match', () => {
      const other = new EnhancedMonitoringPayload(
        'test-db', '2025-01-01T00:00:00Z',
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [], [], [], [],
      );
      expect(basePayload.equals(other)).toBe(true);
    });

    it('should not be equal when identifier differs', () => {
      const other = new EnhancedMonitoringPayload(
        'other-db', '2025-01-01T00:00:00Z',
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, [], [], [], [],
      );
      expect(basePayload.equals(other)).toBe(false);
    });
  });
});

describe('PerformanceInsightsResult', () => {
  it('should compute averageValue', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.wait_event_type', 'CPU', [
      { timestamp: new Date(), value: 2 },
      { timestamp: new Date(), value: 4 },
    ]);

    expect(result.averageValue).toBe(3);
  });

  it('should return 0 averageValue for empty dataPoints', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg');
    expect(result.averageValue).toBe(0);
  });

  it('should compute maxValue', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg', undefined, undefined, [
      { timestamp: new Date(), value: 5 },
      { timestamp: new Date(), value: 10 },
    ]);
    expect(result.maxValue).toBe(10);
  });

  it('should compute minValue', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg', undefined, undefined, [
      { timestamp: new Date(), value: 5 },
      { timestamp: new Date(), value: 10 },
    ]);
    expect(result.minValue).toBe(5);
  });

  it('should compute totalValue', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg', undefined, undefined, [
      { timestamp: new Date(), value: 3 },
      { timestamp: new Date(), value: 7 },
    ]);
    expect(result.totalValue).toBe(10);
  });

  it('should detect hasData', () => {
    const withData = new PerformanceInsightsResult('key1', 'db.load.avg', undefined, undefined, [{ timestamp: new Date(), value: 1 }]);
    const withoutData = new PerformanceInsightsResult('key1', 'db.load.avg');

    expect(withData.hasData).toBe(true);
    expect(withoutData.hasData).toBe(false);
  });

  it('should detect isGrouped', () => {
    const grouped = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.sql');
    const ungrouped = new PerformanceInsightsResult('key1', 'db.load.avg');

    expect(grouped.isGrouped).toBe(true);
    expect(ungrouped.isGrouped).toBe(false);
  });

  it('should detect isSqlGrouped', () => {
    const sql = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.sql');
    const notSql = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.user');

    expect(sql.isSqlGrouped).toBe(true);
    expect(notSql.isSqlGrouped).toBe(false);
  });

  it('should detect isWaitEventGrouped', () => {
    const waitEvent = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.wait_event');
    const waitEventType = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.wait_event_type');
    const notWait = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.sql');

    expect(waitEvent.isWaitEventGrouped).toBe(true);
    expect(waitEventType.isWaitEventGrouped).toBe(true);
    expect(notWait.isWaitEventGrouped).toBe(false);
  });

  it('should return 0 for max/min of empty data', () => {
    const result = new PerformanceInsightsResult('key1', 'db.load.avg');
    expect(result.maxValue).toBe(0);
    expect(result.minValue).toBe(0);
  });

  describe('equals', () => {
    it('should be equal when keys match', () => {
      const a = new PerformanceInsightsResult('key1', 'db.load.avg');
      const b = new PerformanceInsightsResult('key1', 'db.load.avg', 'db.sql');
      expect(a.equals(b)).toBe(true);
    });

    it('should not be equal when keys differ', () => {
      const a = new PerformanceInsightsResult('key1', 'db.load.avg');
      const b = new PerformanceInsightsResult('key2', 'db.load.avg');
      expect(a.equals(b)).toBe(false);
    });
  });
});

describe('PgLogEntry', () => {
  it('should detect error levels', () => {
    const error = new PgLogEntry('ts', 'ERROR', 123, 'err');
    const fatal = new PgLogEntry('ts', 'FATAL', 123, 'fatal');
    const panic = new PgLogEntry('ts', 'PANIC', 123, 'panic');

    expect(error.isError).toBe(true);
    expect(fatal.isError).toBe(true);
    expect(panic.isError).toBe(true);
  });

  it('should not detect error for non-error levels', () => {
    const log = new PgLogEntry('ts', 'LOG', 123, 'msg');
    expect(log.isError).toBe(false);
  });

  it('should detect warning level', () => {
    const warning = new PgLogEntry('ts', 'WARNING', 123, 'warn');
    expect(warning.isWarning).toBe(true);
  });

  it('should detect slow query', () => {
    const slow = Object.assign(new PgLogEntry('ts', 'LOG', 123, 'msg'), { query: 'SELECT 1', durationMs: 1500 });
    expect(slow.query).toBe('SELECT 1');
    expect(slow.durationMs).toBe(1500);
    expect(slow.isSlowQuery).toBe(true);
  });

  it('should not detect slow query when no duration', () => {
    const entry = new PgLogEntry('ts', 'LOG', 123, 'msg');
    expect(entry.isSlowQuery).toBe(false);
  });

  it('should detect hasQuery', () => {
    const withQuery = Object.assign(new PgLogEntry('ts', 'LOG', 123, 'msg'), { query: 'SELECT 1' });
    const withoutQuery = new PgLogEntry('ts', 'LOG', 123, 'msg');

    expect(withQuery.hasQuery).toBe(true);
    expect(withoutQuery.hasQuery).toBe(false);
  });

  it('should compute severity', () => {
    expect(new PgLogEntry('ts', 'PANIC', 1, '').severity).toBe('critical');
    expect(new PgLogEntry('ts', 'FATAL', 1, '').severity).toBe('critical');
    expect(new PgLogEntry('ts', 'ERROR', 1, '').severity).toBe('critical');
    expect(new PgLogEntry('ts', 'WARNING', 1, '').severity).toBe('warning');
    expect(new PgLogEntry('ts', 'LOG', 1, '').severity).toBe('info');
    expect(new PgLogEntry('ts', 'INFO', 1, '').severity).toBe('info');
  });

  it('should convert to insert record', () => {
    const entry = new PgLogEntry('2025-01-01', 'ERROR', 1234, 'error msg', '10.0.0.1', 'mydb', 'admin', 'detail text', 'hint text', 'SELECT 1', 500);
    const record = entry.toInsertRecord('org-1', 'ws-1', 'inst-1');

    expect(record.organization_id).toBe('org-1');
    expect(record.log_level).toBe('ERROR');
    expect(record.pid).toBe(1234);
    expect(record.message).toBe('error msg');
    expect(record.remote_host).toBe('10.0.0.1');
    expect(record.database).toBe('mydb');
    expect(record.user).toBe('admin');
    expect(record.detail).toBe('detail text');
    expect(record.hint).toBe('hint text');
    expect(record.query).toBe('SELECT 1');
    expect(record.duration_ms).toBe(500);
    expect(record.severity).toBe('critical');
  });

  it('should use defaults in insert record for optional fields', () => {
    const entry = new PgLogEntry('2025-01-01', 'LOG', 1234, 'msg');
    const record = entry.toInsertRecord('org-1', 'ws-1', 'inst-1');

    expect(record.remote_host).toBe('');
    expect(record.database).toBe('');
    expect(record.user).toBe('');
    expect(record.detail).toBe('');
    expect(record.hint).toBe('');
    expect(record.query).toBe('');
    expect(record.duration_ms).toBe(0);
  });

  describe('equals', () => {
    it('should be equal when timestamp, pid and message match', () => {
      const a = new PgLogEntry('ts1', 'LOG', 123, 'msg');
      const b = new PgLogEntry('ts1', 'ERROR', 123, 'msg');
      expect(a.equals(b)).toBe(true);
    });

    it('should not be equal when fields differ', () => {
      const a = new PgLogEntry('ts1', 'LOG', 123, 'msg');
      const b = new PgLogEntry('ts2', 'LOG', 123, 'msg');
      expect(a.equals(b)).toBe(false);
    });
  });
});

describe('PgStatStatementsEntry', () => {
  const baseEntry = new PgStatStatementsEntry(
    'q1', 'SELECT 1', 'fp1', 'mydb', 'admin',
    100, 500, 5, 1, 10, 1000,
    800, 200, 10, 20, 5, 10,
    1, 2, 50, 1024, 2048,
    new Date('2025-01-01'),
  );

  it('should compute totalIOTimeMs', () => {
    expect(baseEntry.totalIOTimeMs).toBe(3);
  });

  it('should compute cacheHitRatio', () => {
    expect(baseEntry.cacheHitRatio).toBe(80);
  });

  it('should return 100 cacheHitRatio when no blocks', () => {
    const entry = new PgStatStatementsEntry(
      'q1', 'SELECT 1', 'fp1', 'mydb', 'admin',
      100, 500, 5, 1, 10, 1000,
      0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      new Date('2025-01-01'),
    );
    expect(entry.cacheHitRatio).toBe(100);
  });

  it('should detect slow query', () => {
    expect(baseEntry.isSlow()).toBe(false);
    expect(baseEntry.isSlow(4)).toBe(true);
  });

  it('should compute rowsPerCall', () => {
    expect(baseEntry.rowsPerCall).toBe(10);
  });

  it('should return 0 rowsPerCall with 0 calls', () => {
    const entry = new PgStatStatementsEntry(
      'q1', 'SELECT 1', 'fp1', 'mydb', 'admin',
      0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0, 0,
      0, 0, 0, 0, 0,
      new Date('2025-01-01'),
    );
    expect(entry.rowsPerCall).toBe(0);
  });

  it('should compute callsPerSecond', () => {
    expect(baseEntry.callsPerSecond).toBeCloseTo(100 / 300, 4);
  });

  it('should convert to insert record', () => {
    const record = baseEntry.toInsertRecord('org-1', 'ws-1', 'inst-1');

    expect(record.organization_id).toBe('org-1');
    expect(record.query_id).toBe('q1');
    expect(record.query_text).toBe('SELECT 1');
    expect(record.fingerprint).toBe('fp1');
    expect(record.db_name).toBe('mydb');
    expect(record.user_name).toBe('admin');
    expect(record.calls).toBe(100);
    expect(record.total_exec_time_ms).toBe(500);
    expect(record.rows).toBe(1000);
  });

  describe('equals', () => {
    it('should be equal when queryId and timestamp match', () => {
      const ts = new Date('2025-01-01');
      const a = new PgStatStatementsEntry('q1', 'A', 'fp', 'db', 'u', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, ts);
      const b = new PgStatStatementsEntry('q1', 'B', 'fp2', 'db2', 'u2', 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, ts);
      expect(a.equals(b)).toBe(true);
    });

    it('should not be equal when queryId differs', () => {
      const ts = new Date('2025-01-01');
      const a = new PgStatStatementsEntry('q1', 'A', 'fp', 'db', 'u', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, ts);
      const b = new PgStatStatementsEntry('q2', 'A', 'fp', 'db', 'u', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, ts);
      expect(a.equals(b)).toBe(false);
    });

    it('should not be equal when timestamp differs', () => {
      const a = new PgStatStatementsEntry('q1', 'A', 'fp', 'db', 'u', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, new Date('2025-01-01'));
      const b = new PgStatStatementsEntry('q1', 'A', 'fp', 'db', 'u', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, new Date('2025-01-02'));
      expect(a.equals(b)).toBe(false);
    });
  });
});
