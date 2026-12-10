import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { GetRemediationPlanQuery } from "./GetRemediationPlan.query";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";

@QueryHandler(GetRemediationPlanQuery)
export class GetRemediationPlanHandler implements IQueryHandler<GetRemediationPlanQuery> {
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async execute(query: GetRemediationPlanQuery) {
    const plan = await this.planRepo.findById(query.planId, query.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${query.planId} not found`);
    const props = plan.toProps();
    return {
      ...props,
      actions: plan.actions.map((a) => a.toProps()),
    };
  }
}
