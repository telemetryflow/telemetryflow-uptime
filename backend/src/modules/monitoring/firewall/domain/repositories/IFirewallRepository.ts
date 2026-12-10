/**
 * Firewall repository contract (Wave 1).
 *
 * Reads device/rule state from PostgreSQL and threat/session telemetry from
 * ClickHouse. All operations are organization-scoped.
 */

export const FIREWALL_REPOSITORY = Symbol('FIREWALL_REPOSITORY');

export type FirewallHaStatus = 'active' | 'passive' | 'standalone' | 'unknown';
export type FirewallDeviceStatus = 'up' | 'degraded' | 'down' | 'unknown';
export type FirewallRuleAction = 'allow' | 'deny' | 'drop';

export interface FirewallDeviceItem {
  id: string;
  name: string;
  vendor: string;
  model?: string;
  mgmtIp: string;
  haStatus: FirewallHaStatus;
  status: FirewallDeviceStatus;
  lastSeenAt?: string;
}

export interface ListDevicesQuery {
  organizationId: string;
  vendor?: string;
  status?: string;
  search?: string;
  limit: number;
  offset: number;
}

export interface FirewallRuleItem {
  id: string;
  deviceId: string;
  ruleName: string;
  seq: number;
  source: string;
  destination: string;
  service: string;
  action: FirewallRuleAction;
  enabled: boolean;
  hitCount: number;
  unused: boolean;
  shadowed: boolean;
  shadowedBy?: string;
  permissive: boolean;
  duplicate: boolean;
  lastHitAt?: string;
}

export interface ThreatEventItem {
  timestamp: string;
  organizationId: string;
  tenantId: string;
  deviceId: string;
  vendor: string;
  severity: number;
  threatType: string;
  srcIp: string;
  srcPort: number;
  dstIp: string;
  dstPort: number;
  protocol: string;
  application: string;
  urlCategory: string;
  action: string;
  ruleName: string;
  threatId: string;
  threatName: string;
  mitreTechnique: string;
  repeatCount: number;
}

export interface ListThreatsQuery {
  organizationId: string;
  from?: string;
  to?: string;
  severity?: number;
  threatType?: string;
  srcIp?: string;
  dstIp?: string;
  deviceId?: string;
  mitreTechnique?: string;
  limit: number;
  offset: number;
}

export interface FirewallOverviewSummary {
  devices: number;
  threatsToday: number;
  criticalThreats: number;
  blockedToday: number;
  allowedToday: number;
  unusedRules: number;
  permissiveRules: number;
}

export interface FirewallOverview {
  summary: FirewallOverviewSummary;
  topThreatTypes: Array<{ type: string; count: number }>;
  topSources: Array<{ srcIp: string; count: number }>;
}

export interface IFirewallRepository {
  listDevices(
    query: ListDevicesQuery,
  ): Promise<{ items: FirewallDeviceItem[]; total: number }>;

  listRulesForDevice(
    organizationId: string,
    deviceId: string,
  ): Promise<{ items: FirewallRuleItem[] }>;

  listThreats(
    query: ListThreatsQuery,
  ): Promise<{ items: ThreatEventItem[]; total: number }>;

  getOverview(organizationId: string): Promise<FirewallOverview>;
}
