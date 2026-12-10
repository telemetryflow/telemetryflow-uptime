import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestRdsEventsCommand } from '../ingest-rds-events.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlEventsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-events.clickhouse-repository';
import { RdsApiService } from '../../../infrastructure/aws/rds-api.service';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLEventInsert } from '../../../domain/repositories/rds-postgresql-events.repository.interface';

interface RdsEvent {
  timestamp: string;
  message: string;
  sourceType: string;
}

@CommandHandler(IngestRdsEventsCommand)
export class IngestRdsEventsHandler implements ICommandHandler<IngestRdsEventsCommand> {
  private readonly logger = new Logger(IngestRdsEventsHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly eventsRepo: RdsPostgresqlEventsClickHouseRepository,
    private readonly rdsApiService: RdsApiService,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: IngestRdsEventsCommand): Promise<{ inserted: number }> {
    try {
      const instance = await this.instanceRepo.findById(command.instanceId);

      if (!instance || instance.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      const credential = await this.credentialRepo.findById(instance.credentialId);
      if (!credential) {
        throw new NotFoundException(`Credential '${instance.credentialId}' not found`);
      }

      const credentialConfig = {
        region: credential.awsRegion,
        accessKeyId: credential.accessKeyId,
        secretAccessKey: this.encryptionService.decrypt(credential.encryptedSecretAccessKey),
        roleArn: credential.roleArn,
        externalId: credential.externalId,
      };

      const events = await this.rdsApiService.describeEvents(
        credentialConfig,
        instance.dbInstanceIdentifier,
        command.startTime,
        command.endTime,
      );

      if (events.length === 0) {
        return { inserted: 0 };
      }

      const records: RDSPostgreSQLEventInsert[] = events.map((e: RdsEvent) => ({
        timestamp: e.timestamp,
        organization_id: command.organizationId,
        workspace_id: instance.workspaceId ?? '',
        instance_id: command.instanceId,
        db_instance_identifier: instance.dbInstanceIdentifier,
        event_type: this.categorizeEvent(e.message),
        message: e.message,
        source: 'rds_api',
        severity: this.determineSeverity(e.message),
        metadata: {},
      }));

      await this.eventsRepo.insertBatch(records);

      this.logger.log(
        `Ingested ${records.length} RDS events for '${instance.dbInstanceIdentifier}'`,
      );

      return { inserted: records.length };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest RDS events for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private categorizeEvent(message: string): string {
    const lower = message.toLowerCase();
    if (lower.includes('backup') || lower.includes('snapshot')) return 'backup';
    if (lower.includes('failover') || lower.includes('switchover')) return 'failover';
    if (lower.includes('parameter') || lower.includes('option group') || lower.includes('configuration')) return 'configuration_change';
    if (lower.includes('maintenance') || lower.includes('patch')) return 'maintenance';
    if (lower.includes('upgrade') || lower.includes('version')) return 'version_change';
    if (lower.includes('recovery') || lower.includes('restore')) return 'recovery';
    if (lower.includes('storage') || lower.includes('scaling')) return 'storage';
    if (lower.includes('replica') || lower.includes('replication')) return 'replication';
    return 'general';
  }

  private determineSeverity(message: string): 'info' | 'warning' | 'critical' {
    const lower = message.toLowerCase();
    if (lower.includes('failover') || lower.includes('error') || lower.includes('failed')) return 'critical';
    if (lower.includes('degraded') || lower.includes('warning') || lower.includes('storage')) return 'warning';
    return 'info';
  }
}
