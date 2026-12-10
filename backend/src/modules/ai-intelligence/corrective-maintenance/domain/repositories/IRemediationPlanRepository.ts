import type { RemediationPlan } from "../aggregates/RemediationPlan";

export const REMEDIATION_PLAN_REPOSITORY = "REMEDIATION_PLAN_REPOSITORY";

export interface RemediationPlanFilter {
  status?: string;
  triggerType?: string;
  riskLevel?: string;
  from?: Date;
  to?: Date;
  page?: number;
  pageSize?: number;
}

export interface IRemediationPlanRepository {
  findById(id: string, organizationId: string): Promise<RemediationPlan | null>;
  findAll(
    organizationId: string,
    filter?: RemediationPlanFilter,
  ): Promise<{ items: RemediationPlan[]; total: number }>;
  findPendingByTriggerSource(
    organizationId: string,
    triggerSourceId: string,
  ): Promise<RemediationPlan | null>;
  save(plan: RemediationPlan): Promise<RemediationPlan>;
  update(plan: RemediationPlan): Promise<RemediationPlan>;
}
