import { Injectable, Logger } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { MetricRecord } from '@/shared/clickhouse/clickhouse.service';
import { SyncMongoInstanceCommand } from '@/modules/monitoring/database/db-mongodb-community/application/commands';
import { TypeormMongoInstanceRepository } from '@/modules/monitoring/database/db-mongodb-community/infrastructure/persistence/repositories/MongoInstanceRepository';
import { MongoMetricsRepository } from '@/modules/monitoring/database/db-mongodb-community/infrastructure/persistence/repositories/MongoMetricsRepository';

export const DB_MONGODB_METRIC_PREFIX = 'db.mongodb.';

const REQUIRED_RESOURCE_ATTRS = {
  INSTANCE_ID: 'db.instance.id',
  DB_SYSTEM: 'db.system',
} as const;

const REQUIRED_DB_SYSTEM_VALUE = 'mongodb';

export interface MongodbMetricBatchSplit {
  generic: MetricRecord[];
  dbMongodb: MetricRecord[];
  rejectedCount: number;
  rejectedDetails: Array<{ metricName: string; reason: string }>;
}

/**
 * DbMongodbMetricRouter
 *
 * Inspects OTLP metric records, identifies those with the `db.mongodb.` name
 * prefix, validates required resource attributes, and routes them to the
 * db-mongodb-community module for ingestion into dedicated ClickHouse tables.
 */
@Injectable()
export class DbMongodbMetricRouter {
  private readonly logger = new Logger(DbMongodbMetricRouter.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly instanceRepo: TypeormMongoInstanceRepository,
    private readonly metricsRepo: MongoMetricsRepository,
  ) {}

  splitBatch(records: MetricRecord[]): MongodbMetricBatchSplit {
    const generic: MetricRecord[] = [];
    const dbMongodb: MetricRecord[] = [];
    const rejectedDetails: Array<{ metricName: string; reason: string }> = [];

    for (const record of records) {
      if (!record.metric_name.startsWith(DB_MONGODB_METRIC_PREFIX)) {
        generic.push(record);
        continue;
      }

      const validation = this.validateResourceAttributes(record);
      if (!validation.valid) {
        rejectedDetails.push({ metricName: record.metric_name, reason: validation.reason });
        continue;
      }

      dbMongodb.push(record);
    }

    if (rejectedDetails.length > 0) {
      this.logger.warn(
        `Rejected ${rejectedDetails.length} db.mongodb.* metrics due to missing resource attributes`,
      );
    }

    return { generic, dbMongodb, rejectedCount: rejectedDetails.length, rejectedDetails };
  }

  async routeToDbMonitoring(dbMongodbMetrics: MetricRecord[]): Promise<number> {
    if (dbMongodbMetrics.length === 0) return 0;

    const byInstance = this.groupByInstanceId(dbMongodbMetrics);
    let dispatchedCount = 0;

    for (const [instanceId, metrics] of byInstance.entries()) {
      try {
        const organizationId = metrics[0].organization_id || '';
        if (!organizationId) continue;

        // Resolve or auto-register instance
        await this.resolveOrAutoRegisterInstance(instanceId, organizationId, metrics);

        // Convert and insert metrics into ClickHouse
        const chRecords = metrics.map((m) => this.metricRecordToClickhouse(m, instanceId));
        await this.metricsRepo.insertMetrics(chRecords);

        dispatchedCount += metrics.length;
      } catch (error) {
        this.logger.error(
          `Failed to route ${metrics.length} metrics for instance ${instanceId}: ${error.message}`,
          error.stack,
        );
      }
    }

    this.logger.log(
      `Routed ${dispatchedCount}/${dbMongodbMetrics.length} db.mongodb.* metrics to db-monitoring module`,
    );
    return dispatchedCount;
  }

  private validateResourceAttributes(record: MetricRecord): { valid: boolean; reason?: string } {
    const attrs = record.resource_attributes || {};

    const instanceId = attrs[REQUIRED_RESOURCE_ATTRS.INSTANCE_ID];
    if (!instanceId) {
      return { valid: false, reason: `Missing required resource attribute '${REQUIRED_RESOURCE_ATTRS.INSTANCE_ID}'` };
    }

    const dbSystem = attrs[REQUIRED_RESOURCE_ATTRS.DB_SYSTEM];
    if (dbSystem && dbSystem !== REQUIRED_DB_SYSTEM_VALUE) {
      return { valid: false, reason: `Resource attribute 'db.system' is '${dbSystem}', expected '${REQUIRED_DB_SYSTEM_VALUE}'` };
    }

    return { valid: true };
  }

  private groupByInstanceId(records: MetricRecord[]): Map<string, MetricRecord[]> {
    const groups = new Map<string, MetricRecord[]>();
    for (const record of records) {
      const instanceId = record.resource_attributes?.[REQUIRED_RESOURCE_ATTRS.INSTANCE_ID] as string;
      if (!instanceId) continue;
      if (!groups.has(instanceId)) groups.set(instanceId, []);
      groups.get(instanceId)!.push(record);
    }
    return groups;
  }

  private async resolveOrAutoRegisterInstance(
    instanceId: string,
    organizationId: string,
    metrics: MetricRecord[],
  ): Promise<boolean> {
    const existing = await this.instanceRepo.findById(instanceId, organizationId);
    if (existing) return true;

    const firstMetric = metrics[0];
    const resAttrs = firstMetric.resource_attributes || {};

    await this.commandBus.execute(
      new SyncMongoInstanceCommand(
        organizationId,
        resAttrs['db.instance.host'] || resAttrs['net.host.name'] || `auto-${instanceId.substring(0, 8)}`,
        resAttrs['db.mongodb.replica_set'] as string | undefined,
        resAttrs['db.mongodb.member_state'] as string | undefined,
        resAttrs['db.mongodb.version'] as string | undefined,
        resAttrs['db.mongodb.is_mongos'] === 'true',
        { autoRegistered: true, source: 'otlp-ingestion' },
      ),
    );

    this.logger.log(`Auto-registered MongoDB instance ${instanceId} for org ${organizationId}`);
    return true;
  }

  private metricRecordToClickhouse(record: MetricRecord, instanceId: string) {
    const resAttrs = record.resource_attributes || {};
    return {
      timestamp: typeof record.timestamp === 'string' ? record.timestamp : (record.timestamp as Date).toISOString(),
      organization_id: record.organization_id || '',
      workspace_id: record.workspace_id || '',
      instance_id: instanceId,
      replica_set: (resAttrs['db.mongodb.replica_set'] as string) || '',
      member_state: (resAttrs['db.mongodb.member_state'] as string) || 'UNKNOWN',
      metric_name: record.metric_name,
      metric_value: record.value,
      labels: (record.metric_attributes || record.labels || {}) as Record<string, string>,
    };
  }
}
