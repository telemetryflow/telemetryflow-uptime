import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestCloudwatchMetricsCommand } from '../ingest-cloudwatch-metrics.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';
import { CloudWatchMetricsService } from '../../../infrastructure/aws/cloudwatch-metrics.service';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLMetricInsert } from '../../../domain/repositories/rds-postgresql-metrics.repository.interface';

@CommandHandler(IngestCloudwatchMetricsCommand)
export class IngestCloudwatchMetricsHandler implements ICommandHandler<IngestCloudwatchMetricsCommand> {
  private readonly logger = new Logger(IngestCloudwatchMetricsHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly metricsRepo: RdsPostgresqlMetricsClickHouseRepository,
    private readonly cloudwatchService: CloudWatchMetricsService,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: IngestCloudwatchMetricsCommand): Promise<{ inserted: number }> {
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

      const metrics = await this.cloudwatchService.fetchAllMetrics(
        credentialConfig,
        instance.dbInstanceIdentifier,
        command.startTime,
        command.endTime,
      );

      if (metrics.length === 0) {
        return { inserted: 0 };
      }

      const records: RDSPostgreSQLMetricInsert[] = [];

      for (const m of metrics) {
        for (const v of m.values) {
          const metricCategory = this.categorizeMetric(m.metricName);
          records.push({
            timestamp: v.timestamp.toISOString(),
            organization_id: command.organizationId,
            workspace_id: instance.workspaceId ?? '',
            instance_id: command.instanceId,
            db_instance_identifier: instance.dbInstanceIdentifier,
            metric_name: m.metricName,
            metric_category: metricCategory,
            value: v.value,
            unit: '',
            source: 'cloudwatch',
            dimensions: {},
          });
        }
      }

      await this.metricsRepo.insertBatch(records);

      this.logger.log(
        `Ingested ${records.length} CloudWatch metrics for '${instance.dbInstanceIdentifier}'`,
      );

      return { inserted: records.length };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest CloudWatch metrics for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  private categorizeMetric(metricName: string): string {
    if (metricName.includes('CPU') || metricName.includes('cpu')) return 'compute';
    if (metricName.includes('IOPS') || metricName.includes('Latency') || metricName.includes('Throughput') || metricName.includes('DiskQueue')) return 'io';
    if (metricName.includes('Memory') || metricName.includes('Swap')) return 'memory';
    if (metricName.includes('Storage')) return 'storage';
    if (metricName.includes('Connection')) return 'connections';
    if (metricName.includes('Network')) return 'network';
    if (metricName.includes('Transaction') || metricName.includes('Login')) return 'transactions';
    if (metricName.includes('Replica')) return 'replication';
    return 'general';
  }
}
