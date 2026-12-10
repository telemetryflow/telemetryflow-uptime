export interface RemediationActionDto {
  id: string;
  planId: string;
  sequenceOrder: number;
  actionType: string;
  title: string;
  description?: string;
  parameters?: Record<string, unknown>;
  status: string;
  startedAt?: string;
  completedAt?: string;
  failureReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RemediationPlanDto {
  id: string;
  organizationId: string;
  workspaceId?: string;
  triggerType: string;
  triggerSourceId?: string;
  triggerContext?: Record<string, unknown>;
  title: string;
  description?: string;
  rootCauseHypothesis?: string;
  riskLevel: string;
  status: string;
  llmProviderId?: string;
  llmModel?: string;
  llmTokensUsed?: number;
  llmLatencyMs?: number;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  completedAt?: string;
  failedAt?: string;
  failureReason?: string;
  notifyOnCreate: boolean;
  actions?: RemediationActionDto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ListRemediationPlansDto {
  data: RemediationPlanDto[];
  total: number;
  page: number;
  pageSize: number;
}
