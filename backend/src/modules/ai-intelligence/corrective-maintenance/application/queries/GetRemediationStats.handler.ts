import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { GetRemediationStatsQuery } from "./GetRemediationStats.query";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { PlanStatus } from "../../domain/value-objects/PlanStatus";

@QueryHandler(GetRemediationStatsQuery)
export class GetRemediationStatsHandler implements IQueryHandler<GetRemediationStatsQuery> {
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async execute(query: GetRemediationStatsQuery) {
    const { items } = await this.planRepo.findAll(query.organizationId, { pageSize: 1000 });

    const byStatus: Record<string, number> = {};
    const byTriggerType: Record<string, number> = {};

    for (const plan of items) {
      byStatus[plan.status] = (byStatus[plan.status] ?? 0) + 1;
      byTriggerType[plan.triggerType] = (byTriggerType[plan.triggerType] ?? 0) + 1;
    }

    const total = items.length;
    const completed = byStatus[PlanStatus.COMPLETED] ?? 0;
    const failed = byStatus[PlanStatus.FAILED] ?? 0;
    const terminal = completed + failed;
    const successRate = terminal > 0 ? Math.round((completed / terminal) * 100) : 0;
    const pendingApproval = byStatus[PlanStatus.PROPOSED] ?? 0;

    return { total, byStatus, byTriggerType, successRate, pendingApproval };
  }
}
