import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetLockInfoQuery } from '../queries/GetLockInfo.query';
import {
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';

export interface LockEntry {
  lockType: string;
  dbname: string;
  relation: string;
  mode: string;
  granted: boolean;
  waiting: boolean;
  pid: number;
  queryStart: string;
}

export interface LockInfoResult {
  instanceId: string;
  locks: LockEntry[];
  timestamp: string;
}

@QueryHandler(GetLockInfoQuery)
export class GetLockInfoHandler
  implements IQueryHandler<GetLockInfoQuery, LockInfoResult>
{
  constructor(
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
  ) {}

  async execute(query: GetLockInfoQuery): Promise<LockInfoResult> {
    // Fetch latest lock-related metrics
    const metrics = await this.metricsRepo.getLatestValues({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: [
        'db.postgresql.locks.count',
        'db.postgresql.locks.deadlocks',
        'db.postgresql.locks.waiting',
      ],
      limit: 50,
    });

    // Build lock entries from metric labels
    const locks: LockEntry[] = [];
    const seenPids = new Set<number>();

    for (const m of metrics) {
      if (m.labels?.pid && !seenPids.has(Number(m.labels.pid))) {
        seenPids.add(Number(m.labels.pid));
        locks.push({
          lockType: m.labels.lock_type ?? 'unknown',
          dbname: m.labels.dbname ?? '',
          relation: m.labels.relation ?? '',
          mode: m.labels.mode ?? 'unknown',
          granted: m.labels.granted === 'true',
          waiting: m.metricName === 'db.postgresql.locks.waiting' && m.value > 0,
          pid: Number(m.labels.pid),
          queryStart: m.labels.query_start ?? '',
        });
      }
    }

    const latestTimestamp =
      metrics.length > 0 ? metrics[0].timestamp : new Date().toISOString();

    return {
      instanceId: query.instanceId,
      locks,
      timestamp: latestTimestamp,
    };
  }
}
