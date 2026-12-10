export interface RemediationStatsDto {
  total: number;
  byStatus: Record<string, number>;
  byTriggerType: Record<string, number>;
  successRate: number;
  pendingApproval: number;
}
