import { DataSource } from "typeorm";
import type { PostgresSeed } from "@/database/shared/interfaces";

export class RdsMysqlSeed implements PostgresSeed {
  name = "RdsMysqlSeed";
  order = 100;
  moduleName = "monitoring-db-aws-rds-mysql";
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();

    try {
      const orgId = "a0000000-0000-0000-0000-000000000001";

      // Seed AWS credential
      const existingCred = await queryRunner.query(
        `SELECT id FROM aws_credentials WHERE id = $1 AND organization_id = $2`,
        ["seed-cred-001", orgId],
      );

      if (existingCred.length === 0) {
        await queryRunner.query(
          `INSERT INTO aws_credentials (
            id, organization_id, name, credential_type, access_key_id,
            encrypted_secret_key, region, is_valid, last_validated_at,
            created_at, updated_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            "seed-cred-001", orgId, "Production AWS (Seed)",
            "access_key", "***REDACTED-AWS-KEY***", "",
            "us-east-1", true, new Date().toISOString(),
            new Date().toISOString(), new Date().toISOString(),
          ],
        );
      }

      // Seed RDS MySQL instances
      const instances = [
        {
          id: "seed-inst-001",
          dbInstanceIdentifier: "tf-prod-mysql-primary",
          displayName: "Production MySQL Primary",
          engine: "mysql",
          engineVersion: "8.0.35",
          dbInstanceClass: "db.r6g.xlarge",
          storageType: "gp3",
          allocatedStorage: 500,
          maxAllocatedStorage: 1000,
          storageEncrypted: true,
          multiAz: true,
          availabilityZone: "us-east-1a",
          endpointAddress: "tf-prod-mysql-primary.abcdefghijkl.us-east-1.rds.amazonaws.com",
          endpointPort: 3306,
          vpcId: "vpc-0abcdef",
          parameterGroup: "tf-prod-mysql-params",
          dbStatus: "available",
          performanceInsightsEnabled: true,
          enhancedMonitoringEnabled: true,
          enhancedMonitoringInterval: 60,
          isReadReplica: false,
          readReplicaIdentifiers: JSON.stringify(["tf-prod-mysql-replica-1"]),
          backupRetentionPeriod: 7,
          preferredBackupWindow: "03:00-04:00",
          preferredMaintenanceWindow: "sun:04:00-sun:05:00",
          collectionEnabled: true,
        },
        {
          id: "seed-inst-002",
          dbInstanceIdentifier: "tf-prod-mysql-replica-1",
          displayName: "Production MySQL Replica",
          engine: "mysql",
          engineVersion: "8.0.35",
          dbInstanceClass: "db.r6g.large",
          storageType: "gp3",
          allocatedStorage: 500,
          maxAllocatedStorage: null,
          storageEncrypted: true,
          multiAz: false,
          availabilityZone: "us-east-1b",
          endpointAddress: "tf-prod-mysql-replica-1.abcdefghijkl.us-east-1.rds.amazonaws.com",
          endpointPort: 3306,
          vpcId: null,
          parameterGroup: null,
          dbStatus: "available",
          performanceInsightsEnabled: false,
          enhancedMonitoringEnabled: false,
          enhancedMonitoringInterval: null,
          isReadReplica: true,
          sourceDbIdentifier: "tf-prod-mysql-primary",
          readReplicaIdentifiers: JSON.stringify([]),
          backupRetentionPeriod: null,
          preferredBackupWindow: null,
          preferredMaintenanceWindow: null,
          collectionEnabled: true,
        },
        {
          id: "seed-inst-003",
          dbInstanceIdentifier: "tf-staging-mariadb",
          displayName: "Staging MariaDB",
          engine: "mariadb",
          engineVersion: "10.6.12",
          dbInstanceClass: "db.t3.medium",
          storageType: "gp2",
          allocatedStorage: 100,
          maxAllocatedStorage: null,
          storageEncrypted: false,
          multiAz: false,
          availabilityZone: "us-east-1c",
          endpointAddress: "tf-staging-mariadb.abcdefghijkl.us-east-1.rds.amazonaws.com",
          endpointPort: 3306,
          vpcId: null,
          parameterGroup: null,
          dbStatus: "available",
          performanceInsightsEnabled: false,
          enhancedMonitoringEnabled: false,
          enhancedMonitoringInterval: null,
          isReadReplica: false,
          readReplicaIdentifiers: JSON.stringify([]),
          backupRetentionPeriod: null,
          preferredBackupWindow: null,
          preferredMaintenanceWindow: null,
          collectionEnabled: true,
        },
      ];

      for (const inst of instances) {
        const existing = await queryRunner.query(
          `SELECT id FROM rds_mysql_instances WHERE id = $1 AND organization_id = $2`,
          [inst.id, orgId],
        );

        if (existing.length === 0) {
          await queryRunner.query(
            `INSERT INTO rds_mysql_instances (
              id, organization_id, credential_id, db_instance_identifier, display_name,
              engine, engine_version, db_instance_class, storage_type, allocated_storage,
              max_allocated_storage, storage_encrypted, multi_az, availability_zone,
              endpoint_address, endpoint_port, vpc_id, parameter_group, db_status,
              performance_insights_enabled, enhanced_monitoring_enabled,
              enhanced_monitoring_interval, is_read_replica, source_db_identifier,
              read_replica_identifiers, backup_retention_period,
              preferred_backup_window, preferred_maintenance_window, collection_enabled,
              created_at, updated_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31)`,
            [
              inst.id, orgId, "seed-cred-001",
              inst.dbInstanceIdentifier, inst.displayName, inst.engine, inst.engineVersion,
              inst.dbInstanceClass, inst.storageType, inst.allocatedStorage,
              inst.maxAllocatedStorage, inst.storageEncrypted, inst.multiAz,
              inst.availabilityZone, inst.endpointAddress, inst.endpointPort,
              inst.vpcId, inst.parameterGroup, inst.dbStatus,
              inst.performanceInsightsEnabled, inst.enhancedMonitoringEnabled,
              inst.enhancedMonitoringInterval, inst.isReadReplica, inst.sourceDbIdentifier || null,
              inst.readReplicaIdentifiers, inst.backupRetentionPeriod,
              inst.preferredBackupWindow, inst.preferredMaintenanceWindow,
              inst.collectionEnabled,
              new Date().toISOString(), new Date().toISOString(),
            ],
          );
        }
      }
    } finally {
      await queryRunner.release();
    }
  }
}

export const RdsMysqlPostgresSeed = RdsMysqlSeed;

export const rdsMysqlSeedData = {
  credentials: [
    {
      id: "seed-cred-001",
      organizationId: "a0000000-0000-0000-0000-000000000001",
      name: "Production AWS (Seed)",
      credentialType: "access_key",
      accessKeyId: "***REDACTED-AWS-KEY***",
      encryptedSecretKey: "",
      region: "us-east-1",
      isValid: true,
      lastValidatedAt: new Date(),
    },
  ],
  instances: [
    {
      id: "seed-inst-001",
      organizationId: "a0000000-0000-0000-0000-000000000001",
      credentialId: "seed-cred-001",
      dbInstanceIdentifier: "tf-prod-mysql-primary",
      displayName: "Production MySQL Primary",
      engine: "mysql",
      engineVersion: "8.0.35",
      dbInstanceClass: "db.r6g.xlarge",
      storageType: "gp3",
      allocatedStorage: 500,
      maxAllocatedStorage: 1000,
      storageEncrypted: true,
      multiAz: true,
      availabilityZone: "us-east-1a",
      endpointAddress: "tf-prod-mysql-primary.abcdefghijkl.us-east-1.rds.amazonaws.com",
      endpointPort: 3306,
      vpcId: "vpc-0abcdef",
      parameterGroup: "tf-prod-mysql-params",
      dbStatus: "available",
      performanceInsightsEnabled: true,
      enhancedMonitoringEnabled: true,
      enhancedMonitoringInterval: 60,
      isReadReplica: false,
      readReplicaIdentifiers: ["tf-prod-mysql-replica-1"],
      backupRetentionPeriod: 7,
      preferredBackupWindow: "03:00-04:00",
      preferredMaintenanceWindow: "sun:04:00-sun:05:00",
      collectionEnabled: true,
    },
    {
      id: "seed-inst-002",
      organizationId: "a0000000-0000-0000-0000-000000000001",
      credentialId: "seed-cred-001",
      dbInstanceIdentifier: "tf-prod-mysql-replica-1",
      displayName: "Production MySQL Replica",
      engine: "mysql",
      engineVersion: "8.0.35",
      dbInstanceClass: "db.r6g.large",
      storageType: "gp3",
      allocatedStorage: 500,
      storageEncrypted: true,
      multiAz: false,
      availabilityZone: "us-east-1b",
      endpointAddress: "tf-prod-mysql-replica-1.abcdefghijkl.us-east-1.rds.amazonaws.com",
      endpointPort: 3306,
      dbStatus: "available",
      performanceInsightsEnabled: false,
      enhancedMonitoringEnabled: false,
      isReadReplica: true,
      sourceDbIdentifier: "tf-prod-mysql-primary",
      readReplicaIdentifiers: [],
      collectionEnabled: true,
    },
    {
      id: "seed-inst-003",
      organizationId: "a0000000-0000-0000-0000-000000000001",
      credentialId: "seed-cred-001",
      dbInstanceIdentifier: "tf-staging-mariadb",
      displayName: "Staging MariaDB",
      engine: "mariadb",
      engineVersion: "10.6.12",
      dbInstanceClass: "db.t3.medium",
      storageType: "gp2",
      allocatedStorage: 100,
      storageEncrypted: false,
      multiAz: false,
      availabilityZone: "us-east-1c",
      endpointAddress: "tf-staging-mariadb.abcdefghijkl.us-east-1.rds.amazonaws.com",
      endpointPort: 3306,
      dbStatus: "available",
      performanceInsightsEnabled: false,
      enhancedMonitoringEnabled: false,
      isReadReplica: false,
      readReplicaIdentifiers: [],
      collectionEnabled: true,
    },
  ],
};
