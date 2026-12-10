import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Logger, NotFoundException } from '@nestjs/common';
import { IngestPerformanceInsightsCommand } from '../ingest-performance-insights.command';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlPiMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-pi-metrics.clickhouse-repository';
import { PerformanceInsightsService, PIMetricQuery, POSTGRESQL_DIMENSIONS } from '../../../infrastructure/aws/performance-insights.service';
import { AwsCredentialTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/aws-credential.typeorm-repository';
import { CredentialEncryptionService } from '../../../infrastructure/encryption/credential-encryption.service';
import { RDSPostgreSQLPIMetricInsert } from '../../../domain/repositories/rds-postgresql-pi-metrics.repository.interface';

@CommandHandler(IngestPerformanceInsightsCommand)
export class IngestPerformanceInsightsHandler implements ICommandHandler<IngestPerformanceInsightsCommand> {
  private readonly logger = new Logger(IngestPerformanceInsightsHandler.name);

  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly piMetricsRepo: RdsPostgresqlPiMetricsClickHouseRepository,
    private readonly piService: PerformanceInsightsService,
    private readonly credentialRepo: AwsCredentialTypeOrmRepository,
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  async execute(command: IngestPerformanceInsightsCommand): Promise<{ inserted: number }> {
    try {
      const instance = await this.instanceRepo.findById(command.instanceId);

      if (!instance || instance.organizationId !== command.organizationId) {
        throw new NotFoundException(
          `Instance '${command.instanceId}' not found for this organization`,
        );
      }

      if (!instance.performanceInsightsEnabled) {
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

      const resourceArn = instance.dbInstanceArn;

      const endTime = new Date();
      const startTime = new Date(endTime.getTime() - 60_000);

      const metricQueries: PIMetricQuery[] = [
        { metric: 'db.load.avg' },
        { metric: 'db.load.avg', groupBy: POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE },
        { metric: 'db.load.avg', groupBy: POSTGRESQL_DIMENSIONS.SQL },
        { metric: 'db.load.avg', groupBy: POSTGRESQL_DIMENSIONS.USER },
        { metric: 'db.load.avg', groupBy: POSTGRESQL_DIMENSIONS.HOST },
        { metric: 'db.load.avg', groupBy: POSTGRESQL_DIMENSIONS.DATABASE },
      ];

      const piData = await this.piService.getResourceMetrics(
        credentialConfig,
        resourceArn,
        metricQueries,
        startTime,
        endTime,
      );

      if (piData.length === 0) {
        return { inserted: 0 };
      }

      const records: RDSPostgreSQLPIMetricInsert[] = [];

      for (const d of piData) {
        for (const dp of d.dataPoints) {
          records.push({
            timestamp: dp.timestamp.toISOString(),
            organization_id: command.organizationId,
            workspace_id: instance.workspaceId ?? '',
            instance_id: command.instanceId,
            db_instance_identifier: instance.dbInstanceIdentifier,
            metric_name: d.metricName,
            dimension_group: d.dimensionGroup ?? '',
            dimension_value: d.dimensionValue ?? '',
            value: dp.value,
            dimensions: {},
          });
        }
      }

      await this.piMetricsRepo.insertBatch(records);

      this.logger.log(
        `Ingested ${records.length} Performance Insights data points for '${instance.dbInstanceIdentifier}'`,
      );

      return { inserted: records.length };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.logger.error(
        `Failed to ingest PI for instance '${command.instanceId}': ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
