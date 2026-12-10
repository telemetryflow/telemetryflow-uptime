/**
 * IBaselineRepository
 * Domain repository interface for anomaly baselines (ClickHouse)
 */
export const BASELINE_REPOSITORY = Symbol("BASELINE_REPOSITORY");

export interface BaselineSegment {
  organizationId: string;
  detectionRuleId: string;
  metricName: string;
  dayOfWeek: number;
  hourOfDay: number;
  mean: number;
  stddev: number;
  median: number;
  p05: number;
  p95: number;
  iqr: number;
  sampleCount: number;
  computedAt: Date;
}

export interface IBaselineRepository {
  findSegment(
    organizationId: string,
    detectionRuleId: string,
    dayOfWeek: number,
    hourOfDay: number,
  ): Promise<BaselineSegment | null>;
  findAllForRule(
    organizationId: string,
    detectionRuleId: string,
  ): Promise<BaselineSegment[]>;
  saveSegments(segments: BaselineSegment[]): Promise<void>;
  deleteForRule(organizationId: string, detectionRuleId: string): Promise<void>;
}
