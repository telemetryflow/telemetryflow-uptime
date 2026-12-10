import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import { ListRemediationPlansQuery } from "./ListRemediationPlans.query";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";

@QueryHandler(ListRemediationPlansQuery)
export class ListRemediationPlansHandler
  implements IQueryHandler<ListRemediationPlansQuery>
{
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async execute(query: ListRemediationPlansQuery) {
    const { items, total } = await this.planRepo.findAll(query.organizationId, {
      status: query.status,
      triggerType: query.triggerType,
      riskLevel: query.riskLevel,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    });

    return {
      data: items.map((p) => p.toProps()),
      total,
      page: query.page ?? 1,
      pageSize: query.pageSize ?? 20,
    };
  }
}
