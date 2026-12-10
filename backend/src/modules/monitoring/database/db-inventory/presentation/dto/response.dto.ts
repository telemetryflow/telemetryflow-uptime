export class TagDto {
  id: string;
  instanceId: string;
  key: string;
  value: string;
}

export class MonitoringRuleResponseDto {
  id: string;
  instanceId: string;
  instanceName?: string;
  metricName: string;
  operator: string;
  threshold: number;
  durationSeconds: number;
  severity: string;
  enabled: boolean;
  notificationChannelIds: string[];
  cooldownSeconds: number;
  description?: string;
  lastTriggeredAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export class InstanceResponseDto {
  id: string;
  name: string;
  displayName?: string;
  type: string;
  host: string;
  port: number;
  databaseName?: string;
  version?: string;
  provider: string;
  region?: string;
  environment?: string;
  status: string;
  connectionConfig: Record<string, unknown>;
  collectionConfig: Record<string, unknown>;
  metadata: Record<string, unknown>;
  lastSeenAt?: Date;
  lastError?: string;
  errorCount: number;
  maintenanceUntil?: Date;
  agentId?: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export class InstanceDetailDto extends InstanceResponseDto {
  tags: TagDto[];
  rules: MonitoringRuleResponseDto[];
}

export class FleetStatsDto {
  total: number;
  online: number;
  offline: number;
  degraded: number;
  maintenance: number;
  unknown: number;
  typeCount: number;
  providerCount: number;
  activeRules: number;
}

export class FleetStatsByTypeDto {
  type: string;
  total: number;
  online: number;
  offline: number;
  degraded: number;
  maintenance: number;
}

export class FleetStatsByProviderDto {
  provider: string;
  total: number;
  online: number;
  offline: number;
  degraded: number;
  maintenance: number;
}

export class FleetStatsByStatusDto {
  status: string;
  total: number;
  types: Record<string, number>;
}

export class TestConnectionResultDto {
  success: boolean;
  latencyMs: number;
  version?: string;
  serverInfo?: Record<string, unknown>;
  error?: string;
}

export class BulkOperationResultDto {
  operation: string;
  total: number;
  succeeded: number;
  failed: number;
  errors: Array<{ instanceId: string; error: string }>;
}

export class DatabaseTypeMetadataDto {
  type: string;
  label: string;
  category: string;
  providers: string[];
  defaultPort: number;
  agentRequired: boolean;
  metricPrefix: string;
  connectionSchema: Record<string, unknown>;
  collectionSchema: Record<string, unknown>;
}

export class ProviderDto {
  value: string;
  label: string;
  cloudProvider?: string;
}

export class PaginatedResponseDto<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
