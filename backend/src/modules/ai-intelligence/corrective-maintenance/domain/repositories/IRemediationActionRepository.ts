import type { RemediationAction } from "../entities/RemediationAction";

export const REMEDIATION_ACTION_REPOSITORY = "REMEDIATION_ACTION_REPOSITORY";

export interface IRemediationActionRepository {
  findByPlanId(planId: string): Promise<RemediationAction[]>;
  findById(id: string): Promise<RemediationAction | null>;
  saveMany(actions: RemediationAction[]): Promise<RemediationAction[]>;
  update(action: RemediationAction): Promise<RemediationAction>;
}
