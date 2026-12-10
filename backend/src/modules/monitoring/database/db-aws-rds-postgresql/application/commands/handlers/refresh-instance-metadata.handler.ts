import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { RefreshInstanceMetadataCommand } from '../refresh-instance-metadata.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsApiService } from '../../../infrastructure/aws/rds-api.service';
import { RdsPostgresqlEventsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-events.clickhouse-repository';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLEventInsert } from '../../../domain/repositories/rds-postgresql-events.repository.interface';
import { InstanceStatus } from '../../../domain/entities/rds-postgresql-instance.entity';

@CommandHandler(RefreshInstanceMetadataCommand)
export class RefreshInstanceMetadataHandler implements ICommandHandler<RefreshInstanceMetadataCommand> {
  private readonly logger = new Logger(RefreshInstanceMetadataHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly rdsApiService: RdsApiService,
    private readonly eventsRepo: RdsPostgresqlEventsClickHouseRepository,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: RefreshInstanceMetadataCommand): Promise<{ updated: boolean; changesDetected: string[] }> {
    try {
      const existing = await this.instanceRepo.findById(command.instanceId);

      if (!existing || existing.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      const credential = await this.credentialRepo.findById(existing.credentialId);
      if (!credential) {
        throw new NotFoundException(`Credential '${existing.credentialId}' not found`);
      }

      const credentialConfig = {
        region: credential.awsRegion,
        accessKeyId: credential.accessKeyId,
        secretAccessKey: this.encryptionService.decrypt(credential.encryptedSecretAccessKey),
        roleArn: credential.roleArn,
        externalId: credential.externalId,
      };

      const metadata = await this.rdsApiService.describeInstance(
        credentialConfig,
        existing.dbInstanceIdentifier,
      );

      if (!metadata) {
        this.logger.warn(`Could not fetch metadata for '${existing.dbInstanceIdentifier}'`);
        return { updated: false, changesDetected: [] };
      }

      const changesDetected: string[] = [];

      const newStatus = (metadata.dbInstanceStatus ?? existing.dbInstanceStatus) as InstanceStatus;
      if (newStatus !== existing.dbInstanceStatus) {
        changesDetected.push(`status: ${existing.dbInstanceStatus} -> ${newStatus}`);
      }

      const newAllocated = metadata.allocatedStorage ?? existing.allocatedStorage;
      if (newAllocated && existing.allocatedStorage && newAllocated > existing.allocatedStorage) {
        changesDetected.push(`storage_autoscale: ${existing.allocatedStorage}GB -> ${newAllocated}GB`);
      }

      const newVersion = metadata.engineVersion ?? existing.engineVersion;
      if (newVersion && existing.engineVersion && newVersion !== existing.engineVersion) {
        changesDetected.push(`engine_version: ${existing.engineVersion} -> ${newVersion}`);
      }

      existing.updateFromAws({
        engineVersion: newVersion,
        dbInstanceClass: metadata.dbInstanceClass ?? existing.dbInstanceClass,
        dbInstanceStatus: newStatus,
        allocatedStorage: newAllocated,
        maxAllocatedStorage: metadata.maxAllocatedStorage ?? existing.maxAllocatedStorage,
        multiAz: metadata.multiAZ ?? existing.multiAz,
        endpointAddress: metadata.endpoint?.address ?? existing.endpointAddress,
        endpointPort: metadata.endpoint?.port ?? existing.endpointPort,
        storageType: metadata.storageType ?? existing.storageType,
        readReplicaIdentifiers: metadata.readReplicaDBInstanceIdentifiers ?? existing.readReplicaIdentifiers,
        readReplicaSourceIdentifier: metadata.readReplicaSourceDBInstanceIdentifier ?? existing.readReplicaSourceIdentifier,
        performanceInsightsEnabled: metadata.performanceInsightsEnabled ?? existing.performanceInsightsEnabled,
        enhancedMonitoringEnabled: metadata.enabledCloudwatchLogsExports?.length ? existing.enhancedMonitoringEnabled : existing.enhancedMonitoringEnabled,
        backupRetentionPeriod: metadata.backupRetentionPeriod ?? existing.backupRetentionPeriod,
        preferredBackupWindow: metadata.preferredBackupWindow ?? existing.preferredBackupWindow,
        preferredMaintenanceWindow: metadata.preferredMaintenanceWindow ?? existing.preferredMaintenanceWindow,
        vpcSecurityGroups: metadata.vpcSecurityGroups ?? existing.vpcSecurityGroups,
        awsTags: metadata.tags ?? existing.awsTags,
      });

      await this.instanceRepo.save(existing);

      if (changesDetected.length > 0) {
        const now = new Date().toISOString();
        const eventRecord: RDSPostgreSQLEventInsert = {
          timestamp: now,
          organization_id: command.organizationId,
          workspace_id: existing.workspaceId ?? '',
          instance_id: command.instanceId,
          db_instance_identifier: existing.dbInstanceIdentifier,
          event_type: 'metadata_change',
          message: changesDetected.join('; '),
          source: 'rds_api',
          severity: changesDetected.some(c => c.includes('storage_autoscale') || c.includes('engine_version'))
            ? 'warning'
            : 'info',
          metadata: {},
        };
        await this.eventsRepo.insertBatch([eventRecord]);

        this.logger.log(
          `Metadata refresh for '${existing.dbInstanceIdentifier}': ${changesDetected.join(', ')}`,
        );
      }

      return { updated: true, changesDetected };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to refresh metadata for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
