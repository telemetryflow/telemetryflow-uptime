/**
 * RDS PostgreSQL PostgreSQL Seed
 *
 * Seeds demo AWS credentials and RDS PostgreSQL instances into PostgreSQL.
 *
 * Credential:
 *   1. AWS access_key type credential, us-east-1
 *
 * Instances:
 *   1. Primary (db.r6g.xlarge, PostgreSQL 16.4, Multi-AZ, PI enabled)
 *   2. Read Replica (db.r6g.large, PostgreSQL 16.4, replica of primary)
 *   3. Small dev (db.t3.medium, PostgreSQL 15.8, single-AZ)
 */

import { DataSource } from 'typeorm';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { v4 as uuidv4 } from 'uuid';

// Static UUIDs -- matches platform default org
const DEFAULT_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const DEFAULT_WORKSPACE_ID = 'a0000000-0000-0000-0000-000000000010';

// Static IDs for deterministic referencing by AlertRuleSeed and ClickHouse seed
export const CREDENTIAL_IDS = {
  defaultCredential: 'd1000000-0000-0000-0000-000000000001',
};

export const INSTANCE_IDS = {
  primary: 'd0000000-0000-0000-0000-000000000001',
  readReplica: 'd0000000-0000-0000-0000-000000000002',
  small: 'd0000000-0000-0000-0000-000000000003',
};

export class DbAwsRdsPostgresqlPostgresSeed extends BaseSeed {
  name = 'DbAwsRdsPostgresqlPostgresSeed';
  moduleName = 'monitoring-db-aws-rds-postgresql';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log('Seeding RDS PostgreSQL credentials and instances...');

    await this.seedCredential(dataSource);
    await this.seedInstances(dataSource);

    this.log('RDS PostgreSQL PostgreSQL seed completed');
  }

  // ===========================================================================
  // Credentials
  // ===========================================================================

  private async seedCredential(dataSource: DataSource): Promise<void> {
    const exists = await this.recordExists(dataSource, 'rds_pg_aws_credentials', {
      organization_id: DEFAULT_ORG_ID,
      credential_name: 'AWS Production (us-east-1)',
    });

    if (exists) {
      this.logSkip('Credential already exists: AWS Production (us-east-1)');
      return;
    }

    // Insert a demo credential with a placeholder encrypted secret
    await dataSource.query(
      `INSERT INTO "rds_pg_aws_credentials" (
        "id", "organization_id", "workspace_id", "credential_name",
        "aws_region", "access_key_id", "encrypted_secret_access_key",
        "role_arn", "external_id",
        "is_valid", "last_validated_at", "aws_account_id", "aws_user_arn",
        "is_default", "tags",
        "created_at", "updated_at"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        CREDENTIAL_IDS.defaultCredential,
        DEFAULT_ORG_ID,
        DEFAULT_WORKSPACE_ID,
        'AWS Production (us-east-1)',
        'us-east-1',
        '***REDACTED-AWS-KEY***',
        'encrypted:WcVZ/J8N1TQm3ZCR3+TSwTqO=:dGVzdA==', // placeholder
        'arn:aws:iam::123456789012:role/TelemetryFlowRDSReadOnly',
        'tf-external-id',
        true,
        new Date(),
        '123456789012',
        'arn:aws:iam::123456789012:user/telemetryflow-monitoring',
        true,
        JSON.stringify({ environment: 'production', team: 'database' }),
        new Date(),
        new Date(),
      ],
    );

    this.logSuccess('Created credential: AWS Production (us-east-1)');
  }

  // ===========================================================================
  // Instances
  // ===========================================================================

  private async seedInstances(dataSource: DataSource): Promise<void> {
    const instances = [
      {
        id: INSTANCE_IDS.primary,
        dbInstanceIdentifier: 'prod-pg-primary-01',
        displayName: 'Production Primary',
        dbInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:prod-pg-primary-01',
        engine: 'postgres',
        engineVersion: '16.4',
        dbInstanceClass: 'db.r6g.xlarge',
        dbInstanceStatus: 'available',
        allocatedStorage: 500,
        storageType: 'gp3',
        storageEncrypted: true,
        multiAz: true,
        availabilityZone: 'us-east-1a',
        endpointAddress: 'prod-pg-primary-01.c1abc2def3gh.us-east-1.rds.amazonaws.com',
        endpointPort: 5432,
        dbParameterGroup: 'default.postgres16',
        backupRetentionPeriod: 7,
        preferredBackupWindow: '03:00-04:00',
        preferredMaintenanceWindow: 'sun:04:00-sun:05:00',
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        maxAllocatedStorage: 1000,
        storageThroughput: 125,
        readReplicaSourceIdentifier: null,
        readReplicaIdentifiers: JSON.stringify(['prod-pg-replica-01']),
        performanceInsightsEnabled: true,
        performanceInsightsRetentionDays: 7,
        enhancedMonitoringEnabled: true,
        enabledCloudwatchLogsExports: JSON.stringify(['postgresql', 'upgrade']),
        instanceCreateTime: new Date('2025-06-15T10:30:00Z'),
        pendingModifiedValues: null,
        vpcSecurityGroups: JSON.stringify([
          { vpcSecurityGroupId: 'sg-0abc1234def56789a', status: 'active' },
        ]),
        awsTags: JSON.stringify([
          { key: 'Environment', value: 'production' },
          { key: 'Team', value: 'backend' },
          { key: 'Application', value: 'api-service' },
        ]),
        tags: JSON.stringify({ env: 'production', role: 'primary' }),
      },
      {
        id: INSTANCE_IDS.readReplica,
        dbInstanceIdentifier: 'prod-pg-replica-01',
        displayName: 'Production Read Replica',
        dbInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:prod-pg-replica-01',
        engine: 'postgres',
        engineVersion: '16.4',
        dbInstanceClass: 'db.r6g.large',
        dbInstanceStatus: 'available',
        allocatedStorage: 500,
        storageType: 'gp3',
        storageEncrypted: true,
        multiAz: false,
        availabilityZone: 'us-east-1b',
        endpointAddress: 'prod-pg-replica-01.c1abc2def3gh.us-east-1.rds.amazonaws.com',
        endpointPort: 5432,
        dbParameterGroup: 'default.postgres16',
        backupRetentionPeriod: 0,
        preferredBackupWindow: null,
        preferredMaintenanceWindow: 'sun:04:00-sun:05:00',
        autoMinorVersionUpgrade: true,
        deletionProtection: true,
        maxAllocatedStorage: 500,
        storageThroughput: 125,
        readReplicaSourceIdentifier: 'prod-pg-primary-01',
        readReplicaIdentifiers: JSON.stringify([]),
        performanceInsightsEnabled: true,
        performanceInsightsRetentionDays: 7,
        enhancedMonitoringEnabled: true,
        enabledCloudwatchLogsExports: JSON.stringify(['postgresql']),
        instanceCreateTime: new Date('2025-06-20T14:00:00Z'),
        pendingModifiedValues: null,
        vpcSecurityGroups: JSON.stringify([
          { vpcSecurityGroupId: 'sg-0abc1234def56789a', status: 'active' },
        ]),
        awsTags: JSON.stringify([
          { key: 'Environment', value: 'production' },
          { key: 'Team', value: 'backend' },
          { key: 'Role', value: 'read-replica' },
        ]),
        tags: JSON.stringify({ env: 'production', role: 'replica' }),
      },
      {
        id: INSTANCE_IDS.small,
        dbInstanceIdentifier: 'dev-pg-small-01',
        displayName: 'Development PostgreSQL',
        dbInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:dev-pg-small-01',
        engine: 'postgres',
        engineVersion: '15.8',
        dbInstanceClass: 'db.t3.medium',
        dbInstanceStatus: 'available',
        allocatedStorage: 100,
        storageType: 'gp3',
        storageEncrypted: false,
        multiAz: false,
        availabilityZone: 'us-east-1c',
        endpointAddress: 'dev-pg-small-01.c1abc2def3gh.us-east-1.rds.amazonaws.com',
        endpointPort: 5432,
        dbParameterGroup: 'default.postgres15',
        backupRetentionPeriod: 1,
        preferredBackupWindow: '05:00-06:00',
        preferredMaintenanceWindow: 'sat:06:00-sat:07:00',
        autoMinorVersionUpgrade: true,
        deletionProtection: false,
        maxAllocatedStorage: 200,
        storageThroughput: null,
        readReplicaSourceIdentifier: null,
        readReplicaIdentifiers: JSON.stringify([]),
        performanceInsightsEnabled: false,
        performanceInsightsRetentionDays: null,
        enhancedMonitoringEnabled: false,
        enabledCloudwatchLogsExports: JSON.stringify([]),
        instanceCreateTime: new Date('2025-09-01T08:00:00Z'),
        pendingModifiedValues: null,
        vpcSecurityGroups: JSON.stringify([
          { vpcSecurityGroupId: 'sg-0def56789abc01234', status: 'active' },
        ]),
        awsTags: JSON.stringify([
          { key: 'Environment', value: 'development' },
          { key: 'Team', value: 'devops' },
        ]),
        tags: JSON.stringify({ env: 'development', role: 'standalone' }),
      },
    ];

    for (const instance of instances) {
      const exists = await this.recordExists(dataSource, 'db_monitoring_rds_postgresql_instances', {
        organization_id: DEFAULT_ORG_ID,
        db_instance_identifier: instance.dbInstanceIdentifier,
      });

      if (exists) {
        this.logSkip(`Instance already exists: ${instance.dbInstanceIdentifier}`);
        continue;
      }

      await dataSource.query(
        `INSERT INTO "db_monitoring_rds_postgresql_instances" (
          "id", "organization_id", "workspace_id", "credential_id",
          "db_instance_identifier", "display_name", "db_instance_arn",
          "engine", "engine_version", "db_instance_class", "db_instance_status",
          "allocated_storage", "storage_type", "storage_encrypted", "multi_az",
          "availability_zone", "endpoint_address", "endpoint_port",
          "db_parameter_group", "backup_retention_period",
          "preferred_backup_window", "preferred_maintenance_window",
          "auto_minor_version_upgrade", "deletion_protection",
          "max_allocated_storage", "storage_throughput",
          "read_replica_source_identifier", "read_replica_identifiers",
          "performance_insights_enabled", "performance_insights_retention_days",
          "enhanced_monitoring_enabled", "enabled_cloudwatch_logs_exports",
          "instance_create_time", "pending_modified_values",
          "vpc_security_groups", "aws_tags",
          "last_sync_at", "display_name_custom", "tags",
          "created_at", "updated_at"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40,$41)`,
        [
          instance.id,
          DEFAULT_ORG_ID,
          DEFAULT_WORKSPACE_ID,
          CREDENTIAL_IDS.defaultCredential,
          instance.dbInstanceIdentifier,
          instance.displayName,
          instance.dbInstanceArn,
          instance.engine,
          instance.engineVersion,
          instance.dbInstanceClass,
          instance.dbInstanceStatus,
          instance.allocatedStorage,
          instance.storageType,
          instance.storageEncrypted,
          instance.multiAz,
          instance.availabilityZone,
          instance.endpointAddress,
          instance.endpointPort,
          instance.dbParameterGroup,
          instance.backupRetentionPeriod,
          instance.preferredBackupWindow,
          instance.preferredMaintenanceWindow,
          instance.autoMinorVersionUpgrade,
          instance.deletionProtection,
          instance.maxAllocatedStorage,
          instance.storageThroughput,
          instance.readReplicaSourceIdentifier,
          instance.readReplicaIdentifiers,
          instance.performanceInsightsEnabled,
          instance.performanceInsightsRetentionDays,
          instance.enhancedMonitoringEnabled,
          instance.enabledCloudwatchLogsExports,
          instance.instanceCreateTime,
          instance.pendingModifiedValues,
          instance.vpcSecurityGroups,
          instance.awsTags,
          new Date(),
          instance.displayName,
          instance.tags,
          new Date(),
          new Date(),
        ],
      );

      this.logSuccess(`Created instance: ${instance.dbInstanceIdentifier}`);
    }
  }
}
