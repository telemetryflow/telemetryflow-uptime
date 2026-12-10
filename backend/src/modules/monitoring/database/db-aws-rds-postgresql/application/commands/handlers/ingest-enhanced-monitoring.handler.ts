import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestEnhancedMonitoringCommand } from '../ingest-enhanced-monitoring.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';
import { EnhancedMonitoringService } from '../../../infrastructure/aws/enhanced-monitoring.service';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLMetricInsert } from '../../../domain/repositories/rds-postgresql-metrics.repository.interface';

@CommandHandler(IngestEnhancedMonitoringCommand)
export class IngestEnhancedMonitoringHandler implements ICommandHandler<IngestEnhancedMonitoringCommand> {
  private readonly logger = new Logger(IngestEnhancedMonitoringHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
    private readonly enhancedMonitoringService: EnhancedMonitoringService,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: IngestEnhancedMonitoringCommand): Promise<{ inserted: number }> {
    try {
      const instance = await this.instanceRepo.findById(command.instanceId);

      if (!instance || instance.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      if (!instance.enhancedMonitoringEnabled) {
        return { inserted: 0 };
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

      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 60_000);

      const payloads = await this.enhancedMonitoringService.fetchEnhancedMetrics(
        credentialConfig,
        instance.dbInstanceIdentifier,
        startTime,
        endTime,
      );

      if (payloads.length === 0) {
        return { inserted: 0 };
      }

      const records: RDSPostgreSQLMetricInsert[] = [];

      for (const payload of payloads) {
        const ts = payload.timestamp;
        const base = {
          timestamp: ts,
          organization_id: command.organizationId,
          workspace_id: instance.workspaceId ?? '',
          instance_id: command.instanceId,
          db_instance_identifier: instance.dbInstanceIdentifier,
          source: 'enhanced_monitoring' as const,
          dimensions: {},
        };

        records.push({ ...base, metric_name: 'em.cpu.guest', metric_category: 'cpu', value: payload.cpuUtilization.guest, unit: 'percent' });
        records.push({ ...base, metric_name: 'em.cpu.system', metric_category: 'cpu', value: payload.cpuUtilization.system, unit: 'percent' });
        records.push({ ...base, metric_name: 'em.cpu.user', metric_category: 'cpu', value: payload.cpuUtilization.user, unit: 'percent' });
        records.push({ ...base, metric_name: 'em.cpu.total', metric_category: 'cpu', value: payload.cpuUtilization.total, unit: 'percent' });
        records.push({ ...base, metric_name: 'em.memory.free', metric_category: 'memory', value: payload.memory.free, unit: 'bytes' });
        records.push({ ...base, metric_name: 'em.memory.used', metric_category: 'memory', value: payload.memory.used, unit: 'bytes' });
        records.push({ ...base, metric_name: 'em.memory.cached', metric_category: 'memory', value: payload.memory.cached, unit: 'bytes' });
        records.push({ ...base, metric_name: 'em.swap.used', metric_category: 'swap', value: payload.swap.used, unit: 'bytes' });
        records.push({ ...base, metric_name: 'em.swap.used_pct', metric_category: 'swap', value: payload.swap.usedPct, unit: 'percent' });
        records.push({ ...base, metric_name: 'em.load.one', metric_category: 'load', value: payload.loadAverageMinute.one, unit: 'count' });
        records.push({ ...base, metric_name: 'em.load.five', metric_category: 'load', value: payload.loadAverageMinute.five, unit: 'count' });
        records.push({ ...base, metric_name: 'em.tasks.running', metric_category: 'tasks', value: payload.tasks.running, unit: 'count' });
      }

      await this.metricsRepo.insertBatch(records);

      this.logger.log(
        `Ingested ${records.length} Enhanced Monitoring metrics for '${instance.dbInstanceIdentifier}'`,
      );

      return { inserted: records.length };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest Enhanced Monitoring for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
