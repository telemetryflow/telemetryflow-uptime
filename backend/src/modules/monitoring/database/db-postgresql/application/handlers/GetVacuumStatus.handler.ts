import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetVacuumStatusQuery } from '../queries/GetVacuumStatus.query';
import {
  POSTGRES_METRICS_REPOSITORY,
  IPostgresMetricsRepository,
} from '../../domain/repositories';

export interface VacuumStatusResult {
  instanceId: string;
  xidAge: number;
  xidAgePct: number;
  deadTuples: number;
  workersActive: number;
  tablesNeedingVacuum: number;
  timestamp: string;
}

@QueryHandler(GetVacuumStatusQuery)
export class GetVacuumStatusHandler
  implements IQueryHandler<GetVacuumStatusQuery, VacuumStatusResult[]>
{
  constructor(
    @Inject(POSTGRES_METRICS_REPOSITORY)
    private readonly metricsRepo: IPostgresMetricsRepository,
  ) {}

  async execute(query: GetVacuumStatusQuery): Promise<VacuumStatusResult[]> {
    // Query vacuum-related metrics from ClickHouse
    const metrics = await this.metricsRepo.getTimeSeries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      metricNames: [
        'db.postgresql.transactions.xid_age',
        'db.postgresql.transactions.xid_age_pct',
        'db.postgresql.transactions.dead_tuples',
        'db.postgresql.bgwriter.vacuum_workers_active',
      ],
      startTime: new Date(Date.now() - 60 * 60 * 1000), // last hour
      endTime: new Date(),
    });

    // Group metrics by timestamp
    const byTimestamp = new Map<
      string,
      Map<string, number>
    >();
    for (const m of metrics) {
      if (!byTimestamp.has(m.timestamp)) {
        byTimestamp.set(m.timestamp, new Map());
      }
      byTimestamp.get(m.timestamp)!.set(m.metricName, m.value);
    }

    // Build vacuum status snapshots
    const results: VacuumStatusResult[] = [];
    for (const [timestamp, values] of byTimestamp) {
      results.push({
        instanceId: query.instanceId,
        xidAge: values.get('db.postgresql.transactions.xid_age') ?? 0,
        xidAgePct: values.get('db.postgresql.transactions.xid_age_pct') ?? 0,
        deadTuples: values.get('db.postgresql.transactions.dead_tuples') ?? 0,
        workersActive:
          values.get('db.postgresql.bgwriter.vacuum_workers_active') ?? 0,
        tablesNeedingVacuum: 0, // requires table-level aggregation
        timestamp,
      });
    }

    // Sort by timestamp descending (latest first)
    results.sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    );

    return results;
  }
}
