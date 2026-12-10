/**
 * OT (Operational Technology / Industrial) monitoring repository contract
 * (Wave 1). Reads device/tag/asset/zone state from PostgreSQL and tag
 * telemetry / alarms from ClickHouse. All operations are organization-scoped.
 */

export const OT_REPOSITORY = Symbol('OT_REPOSITORY');

export type OtProtocol =
  | 'modbus' | 'opcua' | 'profinet' | 'bacnet' | 'dnp3'
  | 'iec104' | 'sparkplug' | 'ethernetip' | 'other';
export type OtDeviceStatus = 'up' | 'degraded' | 'down' | 'unknown';
export type OtTagQuality = 'good' | 'bad' | 'uncertain';

// ── Overview ────────────────────────────────────────────────────────────────
export interface OtOverviewSummary {
  devices: number;
  assets: number;
  tags: number;
  activeAlarms: number;
  criticalAlarms: number;
  purdueZones: number;
  crossZoneViolations: number;
  badQualityTags: number;
}

export interface OtOverview {
  summary: OtOverviewSummary;
  byLevel: Array<{ level: number; count: number }>;
  byProtocol: Array<{ protocol: string; count: number }>;
}

// ── Devices ─────────────────────────────────────────────────────────────────
export interface OtDeviceItem {
  id: string;
  name: string;
  protocol: string;
  vendor?: string;
  model?: string;
  ipAddress: string;
  purdueLevel: number;
  status: OtDeviceStatus;
  lastSeenAt?: string;
}

export interface ListDevicesQuery {
  organizationId: string;
  protocol?: string;
  status?: string;
  purdueLevel?: number;
  search?: string;
  limit: number;
  offset: number;
}

// ── Assets ──────────────────────────────────────────────────────────────────
export interface OtAssetItem {
  id: string;
  deviceId?: string;
  ipAddress: string;
  vendor?: string;
  model?: string;
  firmware?: string;
  protocol?: string;
  discoveredVia?: string;
  firstSeenAt?: string;
  lastSeenAt?: string;
}

export interface ListAssetsQuery {
  organizationId: string;
  vendor?: string;
  protocol?: string;
  search?: string;
  limit: number;
  offset: number;
}

// ── Tags ────────────────────────────────────────────────────────────────────
export interface OtTagItem {
  id: string;
  deviceId: string;
  tagName: string;
  address: string;
  dataType: string;
  unit?: string;
  lastValue?: number;
  lastQuality: OtTagQuality;
  updatedAt?: string;
}

export interface ListTagsQuery {
  organizationId: string;
  deviceId?: string;
  quality?: string;
  search?: string;
  limit: number;
  offset: number;
}

export interface OtTagValuePoint {
  timestamp: string;
  value: number;
  quality: string;
}

export interface GetTagValuesQuery {
  organizationId: string;
  tagId: string;
  from?: string;
  to?: string;
}

// ── Alarms ──────────────────────────────────────────────────────────────────
export interface OtAlarmItem {
  timestamp: string;
  organizationId: string;
  deviceId: string;
  deviceName: string;
  severity: number;
  alarmType: string;
  tagName: string;
  message: string;
  state: string;
  purdueLevel: number;
  repeatCount: number;
}

export interface ListAlarmsQuery {
  organizationId: string;
  from?: string;
  to?: string;
  severity?: number;
  deviceId?: string;
  state?: string;
  limit: number;
  offset: number;
}

// ── Purdue zones ────────────────────────────────────────────────────────────
export interface OtPurdueZoneItem {
  id: string;
  name: string;
  level: number;
  policy: Record<string, any>;
  deviceCount: number;
}

export interface OtPurdueZoneLink {
  fromZone: string;
  toZone: string;
  allowed: boolean;
  violationCount: number;
}

export interface OtPurdueZonesResult {
  zones: OtPurdueZoneItem[];
  links: OtPurdueZoneLink[];
}

export interface IOtRepository {
  getOverview(organizationId: string): Promise<OtOverview>;
  listDevices(query: ListDevicesQuery): Promise<{ items: OtDeviceItem[]; total: number }>;
  listAssets(query: ListAssetsQuery): Promise<{ items: OtAssetItem[]; total: number }>;
  listTags(query: ListTagsQuery): Promise<{ items: OtTagItem[]; total: number }>;
  getTagValues(query: GetTagValuesQuery): Promise<{ points: OtTagValuePoint[] }>;
  listAlarms(query: ListAlarmsQuery): Promise<{ items: OtAlarmItem[]; total: number }>;
  getPurdueZones(organizationId: string): Promise<OtPurdueZonesResult>;
}
