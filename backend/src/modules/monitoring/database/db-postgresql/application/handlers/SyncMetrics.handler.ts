import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException, Logger } from '@nestjs/common';
import { SyncMetricsCommand } from '../commands/SyncMetrics.command';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
  POSTGRES_QUERY_REPOSITORY,
  IPostgresQueryRepository,
  POSTGRES_TABLE_STATS_REPOSITORY,
  IPostgresTableStatsRepository,
} from '../../domain/repositories';
import { InstanceStatus } from '../../domain/value-objects/InstanceStatus';
import {
  ReplicationLagCriticalEvent,
  XIDWraparoundWarningEvent,
} from '../../domain/events';

@CommandHandler(SyncMetricsCommand)
export class SyncMetricsHandler
  implements ICommandHandler<SyncMetricsCommand, void>
{
  private readonly logger = new Logger(SyncMetricsHandler.name);

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
    @Inject(POSTGRES_QUERY_REPOSITORY)
    private readonly queryRepo: IPostgresQueryRepository,
    @Inject(POSTGRES_TABLE_STATS_REPOSITORY)
    private readonly tableStatsRepo: IPostgresTableStatsRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: SyncMetricsCommand): Promise<void> {
    const { instanceId, metrics, queries, tableStats } = command;

    // Look up instance — use the first metric's organizationId for scoping
    const organizationId =
      metrics[0]?.organizationId ??
      queries[0]?.organizationId ??
      tableStats[0]?.organizationId;

    if (!organizationId) {
      this.logger.warn(
        `SyncMetrics: no organizationId found in payload for instance ${instanceId}, skipping`,
      );
      return;
    }

    const instance = await this.instanceRepo.findById(
      instanceId,
      organizationId,
    );
    if (!instance) {
      throw new NotFoundException(
        `PostgreSQL instance '${instanceId}' not found for org '${organizationId}'`,
      );
    }

    // 1. Batch insert metrics into ClickHouse
    if (metrics.length > 0) {
      await this.metricsRepo.insertBatch(metrics);
    }

    // 2. Batch insert query stats into ClickHouse
    if (queries.length > 0) {
      await this.queryRepo.insertBatch(queries);
    }

    // 3. Batch insert table stats into ClickHouse
    if (tableStats.length > 0) {
      await this.tableStatsRepo.insertBatch(tableStats);
    }

    // 4. Update instance status and last_seen_at
    instance.updateLastSeen();
    instance.updateStatus(InstanceStatus.HEALTHY);

    // 5. Evaluate alert thresholds from the metrics payload
    this.evaluateAlertThresholds(instanceId, organizationId, metrics);

    // 6. Persist updated instance state
    await this.instanceRepo.save(instance);

    // 7. Publish domain events (from aggregate + from threshold evaluation)
    const events = instance.getDomainEvents();
    for (const event of events) {
      this.eventBus.publish(event);
    }
    instance.clearDomainEvents();

    this.logger.log(
      `SyncMetrics: ingested ${metrics.length} metrics, ${queries.length} queries, ${tableStats.length} table stats for instance ${instanceId}`,
    );
  }

  /**
   * Evaluate alert thresholds from raw metric data points.
   * Publishes domain events for breached thresholds.
   *
   * Thresholds (from shared/constants DEFAULT_THRESHOLDS):
   *  - Buffer cache hit ratio < 95%
   *  - XID age > 50% of wraparound (warn at 50%, critical at higher)
   *  - Replication lag > 30 seconds
   *  - Connection utilization > 80%
   */
  private evaluateAlertThresholds(
    instanceId: string,
    organizationId: string,
    metrics: Array<{ metricName: string; value: number; labels?: Record<string, string> }>,
  ): void {
    for (const metric of metrics) {
      const name = metric.metricName;

      // Cache hit ratio < 95%
      if (
        name.includes('buffers') &&
        name.includes('hit_ratio') &&
        metric.value < 95
      ) {
        this.logger.warn(
          `Alert: Buffer cache hit ratio ${metric.value.toFixed(1)}% is below 95% threshold for instance ${instanceId}`,
        );
      }

      // XID age percentage > 50%
      if (
        name.includes('xid') &&
        name.includes('age_pct') &&
        metric.value > 50
      ) {
        this.eventBus.publish(
          new XIDWraparoundWarningEvent(
            instanceId,
            organizationId,
            0, // exact xidAge not in metric value
            metric.value,
          ),
        );
        this.logger.warn(
          `Alert: XID age at ${metric.value.toFixed(1)}% for instance ${instanceId}`,
        );
      }

      // Replication lag > 30 seconds
      if (
        name.includes('replication') &&
        name.includes('lag') &&
        name.includes('seconds') &&
        metric.value > 30
      ) {
        this.eventBus.publish(
          new ReplicationLagCriticalEvent(
            instanceId,
            organizationId,
            metric.labels?.slot_name ?? 'unknown',
            metric.value,
            0, // lagBytes not available in metric value
          ),
        );
        this.logger.warn(
          `Alert: Replication lag ${metric.value.toFixed(1)}s exceeds 30s threshold for instance ${instanceId}`,
        );
      }

      // Connection utilization > 80%
      if (
        name.includes('connections') &&
        name.includes('utilization') &&
        metric.value > 80
      ) {
        this.logger.warn(
          `Alert: Connection utilization ${metric.value.toFixed(1)}% exceeds 80% threshold for instance ${instanceId}`,
        );
      }
    }
  }
}
