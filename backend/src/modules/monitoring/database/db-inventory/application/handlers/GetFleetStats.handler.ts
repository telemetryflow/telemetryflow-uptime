import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import {
  GetFleetStatsQuery,
  GetFleetStatsByTypeQuery,
  GetFleetStatsByProviderQuery,
  GetFleetStatsByStatusQuery,
} from "../queries/GetFleetStats.query";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../domain/repositories/IDatabaseInstanceRepository";
import {
  IMonitoringRuleRepository,
  MONITORING_RULE_REPOSITORY,
} from "../../domain/repositories/IMonitoringRuleRepository";

@QueryHandler(GetFleetStatsQuery)
export class GetFleetStatsHandler implements IQueryHandler<GetFleetStatsQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
    @Inject(MONITORING_RULE_REPOSITORY)
    private readonly ruleRepo: IMonitoringRuleRepository,
  ) {}

  async execute(query: GetFleetStatsQuery) {
    const [byStatus, byType, byProvider, rules] = await Promise.all([
      this.repo.countByStatus(query.orgId),
      this.repo.countByType(query.orgId),
      this.repo.countByProvider(query.orgId),
      this.ruleRepo.findEnabledByOrganization(query.orgId),
    ]);

    const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
    return {
      total,
      online: byStatus["online"] ?? 0,
      offline: byStatus["offline"] ?? 0,
      degraded: byStatus["degraded"] ?? 0,
      maintenance: byStatus["maintenance"] ?? 0,
      unknown: byStatus["unknown"] ?? 0,
      typeCount: Object.keys(byType).length,
      providerCount: Object.keys(byProvider).length,
      activeRules: rules.length,
    };
  }
}

@QueryHandler(GetFleetStatsByTypeQuery)
export class GetFleetStatsByTypeHandler implements IQueryHandler<GetFleetStatsByTypeQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: GetFleetStatsByTypeQuery) {
    return this.repo.countByType(query.orgId);
  }
}

@QueryHandler(GetFleetStatsByProviderQuery)
export class GetFleetStatsByProviderHandler implements IQueryHandler<GetFleetStatsByProviderQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: GetFleetStatsByProviderQuery) {
    return this.repo.countByProvider(query.orgId);
  }
}

@QueryHandler(GetFleetStatsByStatusQuery)
export class GetFleetStatsByStatusHandler implements IQueryHandler<GetFleetStatsByStatusQuery> {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly repo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: GetFleetStatsByStatusQuery) {
    return this.repo.countByStatus(query.orgId);
  }
}
