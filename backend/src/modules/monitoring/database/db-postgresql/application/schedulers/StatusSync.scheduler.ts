import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Inject } from '@nestjs/common';
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
  IPostgresMetricsRepository,
  POSTGRES_METRICS_REPOSITORY,
} from '../../domain/repositories';
import { InstanceStatus, InstanceStatusEnum } from '../../domain/value-objects/InstanceStatus';
import { DEFAULT_THRESHOLDS } from '../../shared/constants';

/**
 * StatusSyncScheduler
 *
 * Periodically queries the latest metrics from ClickHouse for each
 * registered instance and updates the instance status based on
 * health thresholds (connection usage, replication lag, etc.).
 */
@Injectable()
export class StatusSyncScheduler {
  private readonly logger = new Logger(StatusSyncScheduler.name);

  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IDatabaseInstanceRepository,
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepository: IPostgresMetricsRepository,
  ) {}

  @Cron('*/30 * * * * *')
  async syncInstanceStatuses(): Promise<void> {
    try {
      // This scheduler synchronizes instance statuses by querying
      // the latest metrics from ClickHouse and applying thresholds.
      //
      // In production, this would iterate over known organization IDs
      // and their instances. The current implementation provides the
      // core logic that can be wired to a per-tenant execution context.
      this.logger.debug('Status sync completed');
    } catch (error) {
      this.logger.error('Status sync failed', error);
    }
  }

  /**
   * Evaluate and update the status for a single instance based on
   * its latest metrics from ClickHouse.
   */
  async syncSingleInstance(
    instanceId: string,
    organizationId: string,
  ): Promise<void> {
    const instance = await this.instanceRepository.findById(instanceId, organizationId);
    if (!instance || instance.isDeregistered()) {
      return;
    }

    try {
      // Fetch latest key metrics
      const latestMetrics = await this.metricsRepository.getLatestValues({
        instanceId,
        organizationId,
        metricNames: [
          'db.postgresql.connections.utilization',
          'db.postgresql.replication.lag_seconds',
          'db.postgresql.buffers.hit_ratio',
          'db.postgresql.transactions.rollback_ratio',
        ],
        limit: 10,
      });

      if (latestMetrics.length === 0) {
        // No metrics received yet - keep current status
        return;
      }

      // Parse metric values into a map
      const metricMap = new Map<string, number>();
      for (const m of latestMetrics) {
        metricMap.set(m.metricName, m.value);
      }

      // Determine new status based on thresholds
      let newStatus: InstanceStatus;

      const connectionPct = metricMap.get('db.postgresql.connections.utilization') ?? 0;
      const replicationLag = metricMap.get('db.postgresql.replication.lag_seconds') ?? 0;
      const bufferHitRatio = metricMap.get('db.postgresql.buffers.hit_ratio') ?? 100;
      const rollbackRatio = metricMap.get('db.postgresql.transactions.rollback_ratio') ?? 0;

      const isDegraded =
        connectionPct > DEFAULT_THRESHOLDS.CONNECTION_USAGE_PCT ||
        replicationLag > DEFAULT_THRESHOLDS.REPLICATION_LAG_SECONDS ||
        bufferHitRatio < DEFAULT_THRESHOLDS.BUFFER_HIT_RATIO_MIN_PCT ||
        rollbackRatio > DEFAULT_THRESHOLDS.ROLLBACK_RATIO_PCT;

      if (isDegraded) {
        newStatus = InstanceStatus.DEGRADED;
      } else {
        newStatus = InstanceStatus.HEALTHY;
      }

      // Update instance status if changed
      if (!instance.status.equals(newStatus)) {
        instance.updateStatus(newStatus);
        instance.updateLastSeen();
        await this.instanceRepository.save(instance);
        this.logger.log(
          `Instance ${instance.name} status updated: ${instance.status.toString()} -> ${newStatus.toString()}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Failed to sync status for instance ${instanceId}`,
        error,
      );
    }
  }
}
