/**
 * IDetectionRuleRepository
 * Domain repository interface for DetectionRule aggregate
 */
import type { DetectionRule } from "../aggregates/DetectionRule";

export const DETECTION_RULE_REPOSITORY = Symbol("DETECTION_RULE_REPOSITORY");

export interface IDetectionRuleRepository {
  findById(id: string, organizationId: string): Promise<DetectionRule | null>;
  findAll(
    organizationId: string,
    page?: number,
    pageSize?: number,
    search?: string,
    state?: string,
  ): Promise<{ items: DetectionRule[]; total: number }>;
  findEnabled(organizationId?: string): Promise<DetectionRule[]>;
  findStaleBaselines(): Promise<DetectionRule[]>;
  save(rule: DetectionRule): Promise<DetectionRule>;
  update(rule: DetectionRule): Promise<DetectionRule>;
  delete(id: string, organizationId: string): Promise<void>;
}
