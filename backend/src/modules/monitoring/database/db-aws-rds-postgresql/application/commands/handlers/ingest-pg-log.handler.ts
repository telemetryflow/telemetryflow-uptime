import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestPgLogCommand } from '../ingest-pg-log.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlQueriesClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-queries.clickhouse-repository';
import { RdsApiService } from '../../../infrastructure/aws/rds-api.service';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLQueryInsert } from '../../../domain/repositories/rds-postgresql-queries.repository.interface';

@CommandHandler(IngestPgLogCommand)
export class IngestPgLogHandler implements ICommandHandler<IngestPgLogCommand> {
  private readonly logger = new Logger(IngestPgLogHandler.name);
  private static readonly SLOW_QUERY_THRESHOLD_MS = 1000;

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly queriesRepo: RdsPostgresqlQueriesClickHouseRepository,
    private readonly rdsApiService: RdsApiService,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: IngestPgLogCommand): Promise<{ inserted: number; slowQueriesDetected: number }> {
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

      const logFiles = await this.rdsApiService.listLogFiles(
        credentialConfig,
        instance.dbInstanceIdentifier,
      );

      if (logFiles.length === 0) {
        return { inserted: 0, slowQueriesDetected: 0 };
      }

      const latestLogFile = logFiles[logFiles.length - 1];

      const logContent = await this.rdsApiService.downloadLogFile(
        credentialConfig,
        instance.dbInstanceIdentifier,
        latestLogFile.logFileName,
      );

      if (!logContent.logFileData || logContent.logFileData.length === 0) {
        return { inserted: 0, slowQueriesDetected: 0 };
      }

      const parsedEntries = this.rdsApiService.parsePostgresLog(logContent.logFileData);

      if (parsedEntries.length === 0) {
        return { inserted: 0, slowQueriesDetected: 0 };
      }

      const slowQueries = parsedEntries.filter(
        (e) => e.durationMs && e.durationMs >= IngestPgLogHandler.SLOW_QUERY_THRESHOLD_MS,
      );

      const errors = parsedEntries.filter(
        (e) => ['ERROR', 'FATAL', 'PANIC'].includes(e.logLevel),
      );

      const relevantEntries = [...slowQueries, ...errors];
      const uniqueEntries = relevantEntries.filter(
        (entry, index, self) => index === self.findIndex((e) => e.timestamp === entry.timestamp && e.query === entry.query),
      );

      if (uniqueEntries.length === 0) {
        return { inserted: 0, slowQueriesDetected: 0 };
      }

      const now = new Date().toISOString();
      const records: RDSPostgreSQLQueryInsert[] = uniqueEntries.map((entry) => ({
        timestamp: entry.timestamp ?? now,
        organization_id: command.organizationId,
        workspace_id: instance.workspaceId ?? '',
        instance_id: command.instanceId,
        db_instance_identifier: instance.dbInstanceIdentifier,
        query_id: '',
        query_text: entry.query ?? '',
        fingerprint: '',
        db_name: entry.database ?? '',
        user_name: entry.user ?? '',
        calls: 1,
        total_exec_time_ms: entry.durationMs ?? 0,
        mean_exec_time_ms: entry.durationMs ?? 0,
        min_exec_time_ms: entry.durationMs ?? 0,
        max_exec_time_ms: entry.durationMs ?? 0,
        rows: 0,
        shared_blks_hit: 0,
        shared_blks_read: 0,
        shared_blks_dirtied: 0,
        shared_blks_written: 0,
        temp_blks_read: 0,
        temp_blks_written: 0,
        blk_read_time_ms: 0,
        blk_write_time_ms: 0,
        wal_records: 0,
        wal_fpi: 0,
        wal_bytes: 0,
      }));

      await this.queriesRepo.insertBatch(records);

      this.logger.log(
        `Ingested ${records.length} PostgreSQL log entries (${slowQueries.length} slow queries) for '${instance.dbInstanceIdentifier}'`,
      );

      return { inserted: records.length, slowQueriesDetected: slowQueries.length };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest PG logs for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
