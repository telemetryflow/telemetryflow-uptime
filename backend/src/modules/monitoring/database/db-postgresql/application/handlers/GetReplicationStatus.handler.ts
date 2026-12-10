import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetReplicationStatusQuery } from '../queries/GetReplicationStatus.query';
import {
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';

export interface ReplicationSlotInfo {
  slotName: string;
  slotType: string;
  active: boolean;
  lagBytes: number;
  lagSeconds: number;
}

export interface ReplicationStatusResult {
  instanceId: string;
  isPrimary: boolean;
  replicationRole: string;
  slots: ReplicationSlotInfo[];
  timestamp: string;
}

@QueryHandler(GetReplicationStatusQuery)
export class GetReplicationStatusHandler
  implements IQueryHandler<GetReplicationStatusQuery, ReplicationStatusResult>
{
  constructor(
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
  ) {}

  async execute(
    query: GetReplicationStatusQuery,
  ): Promise<ReplicationStatusResult> {
    // Fetch latest replication-related metrics
    const metrics = await this.metricsRepo.getLatestValues({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: [
        'db.postgresql.replication.is_primary',
        'db.postgresql.replication.role',
        'db.postgresql.replication.slot_lag_bytes',
        'db.postgresql.replication.slot_lag_seconds',
        'db.postgresql.replication.slot_active',
      ],
      limit: 100,
    });

    // Determine primary status
    const isPrimaryMetric = metrics.find(
      (m) => m.metricName === 'db.postgresql.replication.is_primary',
    );
    const roleMetric = metrics.find(
      (m) => m.metricName === 'db.postgresql.replication.role',
    );

    // Build replication slot info from metrics
    const slotNames = new Set<string>();
    for (const m of metrics) {
      if (m.labels?.slot_name) {
        slotNames.add(m.labels.slot_name);
      }
    }

    const slots: ReplicationSlotInfo[] = [];
    for (const slotName of slotNames) {
      const lagBytes = metrics.find(
        (m) =>
          m.metricName === 'db.postgresql.replication.slot_lag_bytes' &&
          m.labels?.slot_name === slotName,
      );
      const lagSeconds = metrics.find(
        (m) =>
          m.metricName === 'db.postgresql.replication.slot_lag_seconds' &&
          m.labels?.slot_name === slotName,
      );
      const active = metrics.find(
        (m) =>
          m.metricName === 'db.postgresql.replication.slot_active' &&
          m.labels?.slot_name === slotName,
      );

      slots.push({
        slotName,
        slotType: 'logical', // determined by pg metadata, defaulting
        active: active ? active.value > 0 : false,
        lagBytes: lagBytes?.value ?? 0,
        lagSeconds: lagSeconds?.value ?? 0,
      });
    }

    const latestTimestamp =
      metrics.length > 0 ? metrics[0].timestamp : new Date().toISOString();

    return {
      instanceId: query.instanceId,
      isPrimary: isPrimaryMetric ? isPrimaryMetric.value > 0 : true,
      replicationRole: roleMetric?.labels?.role ?? 'unknown',
      slots,
      timestamp: latestTimestamp,
    };
  }
}
