import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { NotFoundException } from '@nestjs/common';
import { GetPerformanceInsightsQuery } from '../get-performance-insights.query';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../../../infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';
import { RdsPostgresqlPiMetricsClickHouseRepository } from '../../../infrastructure/persistence/clickhouse/rds-postgresql-pi-metrics.clickhouse-repository';

@QueryHandler(GetPerformanceInsightsQuery)
export class GetPerformanceInsightsHandler implements IQueryHandler<GetPerformanceInsightsQuery> {
  constructor(
    private readonly instanceRepo: RdsPostgresqlInstanceTypeOrmRepository,
    private readonly piMetricsRepo: RdsPostgresqlPiMetricsClickHouseRepository,
  ) {}

  async execute(query: GetPerformanceInsightsQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId);

    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(
        `Instance '${query.instanceId}' not found for this organization`,
      );
    }

    if (!instance.performanceInsightsEnabled) {
      return {
        instance_id: query.instanceId,
        db_instance_identifier: instance.dbInstanceIdentifier,
        performanceInsightsEnabled: false,
        message: 'Performance Insights is not enabled for this instance',
        dbLoad: [],
        topSql: [],
        waitEvents: [],
        loadByDatabase: [],
      };
    }

    const dbLoad = await this.piMetricsRepo.queryMetrics({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      metricName: 'db.load.avg',
      dimensionGroup: 'db.wait_event_type',
      from: query.from,
      to: query.to,
    });

    const topSql = await this.piMetricsRepo.getTopSQL({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      from: query.from,
      to: query.to,
      limit: 10,
    });

    const waitEvents = await this.piMetricsRepo.getWaitEvents({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      from: query.from,
      to: query.to,
    });

    const loadByDatabase = await this.piMetricsRepo.queryMetrics({
      organizationId: query.organizationId,
      instanceId: query.instanceId,
      metricName: 'db.load.avg',
      dimensionGroup: 'db.database',
      from: query.from,
      to: query.to,
    });

    return {
      instance_id: query.instanceId,
      db_instance_identifier: instance.dbInstanceIdentifier,
      performanceInsightsEnabled: true,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      dbLoad,
      topSql,
      waitEvents,
      loadByDatabase,
    };
  }
}
