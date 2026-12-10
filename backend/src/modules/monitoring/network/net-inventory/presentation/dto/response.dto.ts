export interface DeviceTagResponse {
  id: string;
  key: string;
  value: string;
}

export interface MonitoringRuleResponse {
  id: string;
  deviceId: string;
  metric: string;
  operator: string;
  threshold: number;
  severity: string;
  enabled: boolean;
}

export interface NetworkDeviceResponse {
  id: string;
  name: string;
  displayName?: string;
  type: string;
  vendor: string;
  model?: string;
  firmwareVersion?: string;
  serialNumber?: string;
  ipAddress: string;
  managementIp?: string;
  hostname?: string;
  connectionProtocol: string;
  port?: number;
  location?: string;
  site?: string;
  rack?: string;
  environment?: string;
  provider?: string;
  region?: string;
  status: string;
  collectionConfig: Record<string, unknown>;
  metadata: Record<string, unknown>;
  lastSeenAt?: Date;
  lastError?: string;
  errorCount: number;
  maintenanceUntil?: Date;
  agentId?: string;
  tags: DeviceTagResponse[];
  rules: MonitoringRuleResponse[];
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeviceListResponse {
  items: NetworkDeviceResponse[];
  total: number;
  page: number;
  limit: number;
}

export interface FleetStatsResponse {
  total: number;
  byStatus: Record<string, number>;
  byType: Record<string, number>;
}
