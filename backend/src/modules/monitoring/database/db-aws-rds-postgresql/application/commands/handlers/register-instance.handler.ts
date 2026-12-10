import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, ConflictException, NotFoundException } from '@nestjs/common';
import { RegisterInstanceCommand } from '../register-instance.command';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsApiService } from '../../../infrastructure/aws/rds-api.service';
import { RdsPostgresqlInstance } from '../../../domain/entities/rds-postgresql-instance.entity';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';

@CommandHandler(RegisterInstanceCommand)
export class RegisterInstanceHandler implements ICommandHandler<RegisterInstanceCommand> {
  private readonly logger = new Logger(RegisterInstanceHandler.name);

  constructor(
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly rdsApiService: RdsApiService,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: RegisterInstanceCommand): Promise<{ id: string }> {
    try {
      const credential = await this.credentialRepo.findById(command.credentialId);
      if (!credential || credential.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Credential '${command.credentialId}' not found for this organization`,
        );
      }

      const existing = await this.instanceRepo.findByOrgAndIdentifier(
        command.organizationId,
        command.dbInstanceIdentifier,
      );

      if (existing) {
        throw new ConflictException(
          `RDS instance '${command.dbInstanceIdentifier}' is already registered`,
        );
      }

      const credentialConfig = {
        region: credential.awsRegion,
        accessKeyId: credential.accessKeyId,
        secretAccessKey: this.encryptionService.decrypt(credential.encryptedSecretAccessKey),
        roleArn: credential.roleArn,
        externalId: credential.externalId,
      };

      let metadata: Awaited<ReturnType<typeof this.rdsApiService.describeInstance>> = null;
      try {
        metadata = await this.rdsApiService.describeInstance(
          credentialConfig,
          command.dbInstanceIdentifier,
        );
      } catch (err) {
        this.logger.warn(
          `Could not fetch metadata for '${command.dbInstanceIdentifier}': ${err.message}. Registering with minimal info.`,
        );
      }

      const instance = RdsPostgresqlInstance.register({
        organizationId: command.organizationId,
        workspaceId: command.workspaceId,
        credentialId: command.credentialId,
        dbInstanceIdentifier: command.dbInstanceIdentifier,
        dbInstanceArn: metadata?.dbInstanceArn ?? `arn:aws:rds:us-east-1:unknown:db:${command.dbInstanceIdentifier}`,
        displayName: command.displayName ?? command.dbInstanceIdentifier,
        engine: metadata?.engine ?? 'postgres',
        engineVersion: metadata?.engineVersion ?? undefined,
        dbInstanceClass: metadata?.dbInstanceClass ?? undefined,
        dbInstanceStatus: (metadata?.dbInstanceStatus ?? 'unknown') as 'available' | 'creating' | 'deleting' | 'failed' | 'backing-up' | 'maintenance' | 'modifying' | 'upgrading' | 'rebooting' | 'restoring' | 'incompatible-parameters' | 'incompatible-restore' | 'storage-optimization' | 'stopped' | 'stopping' | 'unknown',
        storageType: metadata?.storageType ?? undefined,
        allocatedStorage: metadata?.allocatedStorage ?? undefined,
        maxAllocatedStorage: metadata?.maxAllocatedStorage ?? undefined,
        multiAz: metadata?.multiAZ ?? false,
        availabilityZone: metadata?.availabilityZone ?? undefined,
        endpointAddress: metadata?.endpoint?.address ?? undefined,
        endpointPort: metadata?.endpoint?.port ?? 5432,
        dbParameterGroup: metadata?.dbParameterGroups?.[0]?.dbParameterGroupName ?? undefined,
        performanceInsightsEnabled: metadata?.performanceInsightsEnabled ?? false,
        enhancedMonitoringEnabled: metadata?.enabledCloudwatchLogsExports?.length ? true : false,
        deletionProtection: metadata?.deletionProtection ?? false,
        autoMinorVersionUpgrade: metadata?.autoMinorVersionUpgrade ?? true,
        storageEncrypted: metadata?.storageEncrypted ?? false,
        backupRetentionPeriod: metadata?.backupRetentionPeriod ?? undefined,
        preferredBackupWindow: metadata?.preferredBackupWindow ?? undefined,
        preferredMaintenanceWindow: metadata?.preferredMaintenanceWindow ?? undefined,
        readReplicaSourceIdentifier: metadata?.readReplicaSourceDBInstanceIdentifier ?? undefined,
        readReplicaIdentifiers: metadata?.readReplicaDBInstanceIdentifiers ?? undefined,
        pendingModifiedValues: undefined,
      });

      const saved = await this.instanceRepo.save(instance);

      this.logger.log(
        `Registered RDS PostgreSQL instance '${command.dbInstanceIdentifier}' (id=${saved.id}) for org=${command.organizationId}`,
      );

      return { id: saved.id };
    } catch (error) {
      if (error instanceof ConflictException || error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to register instance '${command.dbInstanceIdentifier}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
