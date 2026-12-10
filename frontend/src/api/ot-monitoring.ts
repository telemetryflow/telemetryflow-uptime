// =============================================================================
// OT / Industrial Monitoring (OTM) — Wave 1 API client
// Industrial overview + Devices + Assets + Tag Browser + Alarm Console +
// Purdue zone map. Real axios calls via iamClient; mock data lives strictly
// behind `if (config.useMock)`. Endpoints under /api/v2/ot-monitoring/.
// =============================================================================
import { iamClient } from './iam';
import { config } from '@/config';

const BASE = '/ot-monitoring';

export const ENDPOINTS = {
  OVERVIEW: `${BASE}/overview`,
  DEVICES: `${BASE}/devices`,
  ASSETS: `${BASE}/assets`,
  TAGS: `${BASE}/tags`,
  ALARMS: `${BASE}/alarms`,
  PURDUE_ZONES: `${BASE}/purdue-zones`,
} as const;

// ── Shared unions ────────────────────────────────────────────────────────────
export type OtmProtocol =
  | 'modbus'
  | 'opc-ua'
  | 'profinet'
  | 'bacnet'
  | 'dnp3'
  | 'iec104'
  | 'ethernet-ip'
  | 'sparkplug';
export type OtmDeviceStatus = 'up' | 'degraded' | 'down' | 'unknown';
export type OtmSeverity = 'critical' | 'major' | 'minor' | 'warning' | 'info';
export type OtmAlarmState = 'active' | 'acknowledged' | 'cleared';
export type OtmQuality = 'good' | 'uncertain' | 'bad';
export type OtmPurdueLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const OTM_PROTOCOLS: OtmProtocol[] = [
  'modbus',
  'opc-ua',
  'profinet',
  'bacnet',
  'dnp3',
  'iec104',
  'ethernet-ip',
  'sparkplug',
];
export const OTM_SEVERITY_ORDER: OtmSeverity[] = [
  'critical',
  'major',
  'minor',
  'warning',
  'info',
];
export const OTM_ALARM_STATES: OtmAlarmState[] = ['active', 'acknowledged', 'cleared'];
export const OTM_PURDUE_LEVELS: OtmPurdueLevel[] = [5, 4, 3, 2, 1, 0];

// ── Overview ─────────────────────────────────────────────────────────────────
export interface OtmOverviewSummary {
  devices: number;
  assets: number;
  tags: number;
  activeAlarms: number;
  criticalAlarms: number;
  purdueZones: number;
  crossZoneViolations: number;
  badQualityTags: number;
}

export interface OtmLevelCount {
  level: number;
  count: number;
}

export interface OtmProtocolCount {
  protocol: string;
  count: number;
}

export interface OtmOverviewResponse {
  summary: OtmOverviewSummary;
  byLevel: OtmLevelCount[];
  byProtocol: OtmProtocolCount[];
}

// ── Devices ──────────────────────────────────────────────────────────────────
export interface OtmDevice {
  id: string;
  name: string;
  protocol: OtmProtocol;
  vendor: string;
  model: string;
  ipAddress: string;
  purdueLevel: number;
  status: OtmDeviceStatus;
  lastSeenAt: string;
}

export interface OtmDeviceListResponse {
  items: OtmDevice[];
  total: number;
}

export interface OtmDeviceListParams {
  protocol?: string;
  status?: string;
  purdueLevel?: number;
  search?: string;
  limit?: number;
  offset?: number;
}

// ── Assets ───────────────────────────────────────────────────────────────────
export interface OtmAsset {
  id: string;
  ipAddress: string;
  vendor: string;
  model: string;
  firmware: string;
  protocol: OtmProtocol;
  discoveredVia: string;
  lastSeenAt: string;
}

export interface OtmAssetListResponse {
  items: OtmAsset[];
  total: number;
}

export interface OtmAssetListParams {
  vendor?: string;
  protocol?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

// ── Tags ─────────────────────────────────────────────────────────────────────
export interface OtmTag {
  id: string;
  deviceId: string;
  tagName: string;
  address: string;
  dataType: string;
  unit: string;
  lastValue: string;
  lastQuality: OtmQuality;
  updatedAt: string;
}

export interface OtmTagListResponse {
  items: OtmTag[];
  total: number;
}

export interface OtmTagListParams {
  deviceId?: string;
  quality?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

// ── Alarms ───────────────────────────────────────────────────────────────────
export interface OtmAlarm {
  timestamp: string;
  deviceId: string;
  deviceName: string;
  severity: OtmSeverity;
  alarmType: string;
  tagName: string;
  message: string;
  state: OtmAlarmState;
  purdueLevel: number;
}

export interface OtmAlarmListResponse {
  items: OtmAlarm[];
  total: number;
}

export interface OtmAlarmListParams {
  from?: string;
  to?: string;
  severity?: string;
  deviceId?: string;
  state?: string;
  limit?: number;
  offset?: number;
}

// ── Purdue zones ─────────────────────────────────────────────────────────────
export interface OtmPurdueZone {
  id: string;
  name: string;
  level: number;
  policy: string;
  deviceCount: number;
}

export interface OtmPurdueLink {
  fromZone: string;
  toZone: string;
  allowed: boolean;
  violationCount: number;
}

export interface OtmPurdueZonesResponse {
  zones: OtmPurdueZone[];
  links: OtmPurdueLink[];
}

// =============================================================================
// Mock data (used ONLY when config.useMock is true)
// =============================================================================
const nowIso = () => new Date().toISOString();
const minutesAgoIso = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const MOCK_OVERVIEW: OtmOverviewResponse = {
  summary: {
    devices: 42,
    assets: 58,
    tags: 1_284,
    activeAlarms: 27,
    criticalAlarms: 5,
    purdueZones: 6,
    crossZoneViolations: 3,
    badQualityTags: 18,
  },
  byLevel: [
    { level: 5, count: 4 },
    { level: 4, count: 6 },
    { level: 3, count: 9 },
    { level: 2, count: 12 },
    { level: 1, count: 8 },
    { level: 0, count: 3 },
  ],
  byProtocol: [
    { protocol: 'modbus', count: 14 },
    { protocol: 'opc-ua', count: 9 },
    { protocol: 'profinet', count: 7 },
    { protocol: 'ethernet-ip', count: 5 },
    { protocol: 'dnp3', count: 3 },
    { protocol: 'bacnet', count: 4 },
  ],
};

const VENDORS = ['Siemens', 'Rockwell', 'Schneider', 'ABB', 'Honeywell', 'Emerson'];
const MODELS = ['S7-1500', 'ControlLogix', 'Modicon M580', 'AC800M', 'ControlEdge', 'DeltaV'];

const MOCK_DEVICES: OtmDevice[] = Array.from({ length: 42 }, (_, i) => {
  const protocol = OTM_PROTOCOLS[i % OTM_PROTOCOLS.length];
  const status: OtmDeviceStatus =
    i % 11 === 0 ? 'down' : i % 7 === 0 ? 'degraded' : i % 13 === 0 ? 'unknown' : 'up';
  return {
    id: `otd-${i + 1}`,
    name: `plc-line-${String(i + 1).padStart(2, '0')}`,
    protocol,
    vendor: VENDORS[i % VENDORS.length],
    model: MODELS[i % MODELS.length],
    ipAddress: `10.40.${i % 6}.${20 + (i % 60)}`,
    purdueLevel: [0, 1, 1, 2, 2, 2, 3, 3, 4, 5][i % 10],
    status,
    lastSeenAt: status === 'down' ? minutesAgoIso(30 + i) : nowIso(),
  };
});

const DISCOVERY = ['passive-scan', 'active-poll', 'span-port', 'netflow'];

const MOCK_ASSETS: OtmAsset[] = Array.from({ length: 58 }, (_, i) => ({
  id: `ota-${i + 1}`,
  ipAddress: `10.40.${i % 6}.${20 + (i % 60)}`,
  vendor: VENDORS[i % VENDORS.length],
  model: MODELS[i % MODELS.length],
  firmware: `v${1 + (i % 4)}.${i % 10}.${i % 6}`,
  protocol: OTM_PROTOCOLS[i % OTM_PROTOCOLS.length],
  discoveredVia: DISCOVERY[i % DISCOVERY.length],
  lastSeenAt: minutesAgoIso(i * 3),
}));

const DATA_TYPES = ['float', 'int32', 'bool', 'uint16', 'string'];
const UNITS = ['°C', 'bar', 'rpm', 'kW', '%', 'L/min'];
const QUALITIES: OtmQuality[] = ['good', 'good', 'good', 'uncertain', 'bad'];

const MOCK_TAGS: OtmTag[] = Array.from({ length: 120 }, (_, i) => {
  const quality = QUALITIES[i % QUALITIES.length];
  const dataType = DATA_TYPES[i % DATA_TYPES.length];
  return {
    id: `ott-${i + 1}`,
    deviceId: MOCK_DEVICES[i % MOCK_DEVICES.length].id,
    tagName: `tag.line${(i % 12) + 1}.${['temp', 'pressure', 'speed', 'power', 'level', 'flow'][i % 6]}`,
    address: `40${String(1000 + i).slice(-4)}`,
    dataType,
    unit: dataType === 'bool' ? '' : UNITS[i % UNITS.length],
    lastValue:
      dataType === 'bool'
        ? i % 2 === 0
          ? 'true'
          : 'false'
        : (10 + (i % 90) + (i % 10) / 10).toFixed(1),
    lastQuality: quality,
    updatedAt: minutesAgoIso(i % 30),
  };
});

const ALARM_TYPES = ['high-high', 'high', 'low', 'low-low', 'deviation', 'rate-of-change', 'comm-loss'];

const MOCK_ALARMS: OtmAlarm[] = Array.from({ length: 60 }, (_, i) => {
  const severity = OTM_SEVERITY_ORDER[i % OTM_SEVERITY_ORDER.length];
  const device = MOCK_DEVICES[i % MOCK_DEVICES.length];
  const state: OtmAlarmState =
    i % 5 === 0 ? 'cleared' : i % 3 === 0 ? 'acknowledged' : 'active';
  return {
    timestamp: minutesAgoIso(i * 6),
    deviceId: device.id,
    deviceName: device.name,
    severity,
    alarmType: ALARM_TYPES[i % ALARM_TYPES.length],
    tagName: MOCK_TAGS[i % MOCK_TAGS.length].tagName,
    message: `${ALARM_TYPES[i % ALARM_TYPES.length]} threshold breached on ${device.name}`,
    state,
    purdueLevel: device.purdueLevel,
  };
});

const MOCK_PURDUE: OtmPurdueZonesResponse = {
  zones: [
    { id: 'z-l5', name: 'Enterprise Network', level: 5, policy: 'restricted', deviceCount: 4 },
    { id: 'z-l4', name: 'Site Business Planning', level: 4, policy: 'restricted', deviceCount: 6 },
    { id: 'z-l3', name: 'Site Operations', level: 3, policy: 'controlled', deviceCount: 9 },
    { id: 'z-l2', name: 'Area Supervisory Control', level: 2, policy: 'controlled', deviceCount: 12 },
    { id: 'z-l1', name: 'Basic Control', level: 1, policy: 'trusted', deviceCount: 8 },
    { id: 'z-l0', name: 'Physical Process', level: 0, policy: 'trusted', deviceCount: 3 },
  ],
  links: [
    { fromZone: 'z-l5', toZone: 'z-l4', allowed: true, violationCount: 0 },
    { fromZone: 'z-l4', toZone: 'z-l3', allowed: true, violationCount: 0 },
    { fromZone: 'z-l3', toZone: 'z-l2', allowed: true, violationCount: 0 },
    { fromZone: 'z-l2', toZone: 'z-l1', allowed: true, violationCount: 0 },
    { fromZone: 'z-l1', toZone: 'z-l0', allowed: true, violationCount: 0 },
    { fromZone: 'z-l5', toZone: 'z-l2', allowed: false, violationCount: 2 },
    { fromZone: 'z-l4', toZone: 'z-l1', allowed: false, violationCount: 1 },
  ],
};

// =============================================================================
// Functions
// =============================================================================
export async function getOtmOverview(): Promise<OtmOverviewResponse> {
  if (config.useMock) return MOCK_OVERVIEW;
  return iamClient.get<OtmOverviewResponse>(ENDPOINTS.OVERVIEW);
}

export async function listOtmDevices(
  params?: OtmDeviceListParams,
): Promise<OtmDeviceListResponse> {
  if (config.useMock) {
    let items = [...MOCK_DEVICES];
    if (params?.protocol) items = items.filter((d) => d.protocol === params.protocol);
    if (params?.status) items = items.filter((d) => d.status === params.status);
    if (params?.purdueLevel != null)
      items = items.filter((d) => d.purdueLevel === params.purdueLevel);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.ipAddress.includes(q) ||
          d.vendor.toLowerCase().includes(q) ||
          d.model.toLowerCase().includes(q),
      );
    }
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<OtmDeviceListResponse>(ENDPOINTS.DEVICES, { params });
}

export async function listOtmAssets(
  params?: OtmAssetListParams,
): Promise<OtmAssetListResponse> {
  if (config.useMock) {
    let items = [...MOCK_ASSETS];
    if (params?.vendor) items = items.filter((a) => a.vendor === params.vendor);
    if (params?.protocol) items = items.filter((a) => a.protocol === params.protocol);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (a) =>
          a.ipAddress.includes(q) ||
          a.vendor.toLowerCase().includes(q) ||
          a.model.toLowerCase().includes(q) ||
          a.firmware.toLowerCase().includes(q),
      );
    }
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<OtmAssetListResponse>(ENDPOINTS.ASSETS, { params });
}

export async function listOtmTags(params?: OtmTagListParams): Promise<OtmTagListResponse> {
  if (config.useMock) {
    let items = [...MOCK_TAGS];
    if (params?.deviceId) items = items.filter((t) => t.deviceId === params.deviceId);
    if (params?.quality) items = items.filter((t) => t.lastQuality === params.quality);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (t) =>
          t.tagName.toLowerCase().includes(q) ||
          t.address.toLowerCase().includes(q) ||
          t.dataType.toLowerCase().includes(q),
      );
    }
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 200;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<OtmTagListResponse>(ENDPOINTS.TAGS, { params });
}

export async function listOtmAlarms(
  params?: OtmAlarmListParams,
): Promise<OtmAlarmListResponse> {
  if (config.useMock) {
    let items = [...MOCK_ALARMS];
    if (params?.severity) items = items.filter((a) => a.severity === params.severity);
    if (params?.deviceId) items = items.filter((a) => a.deviceId === params.deviceId);
    if (params?.state) items = items.filter((a) => a.state === params.state);
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 100;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<OtmAlarmListResponse>(ENDPOINTS.ALARMS, { params });
}

export async function getOtmPurdueZones(): Promise<OtmPurdueZonesResponse> {
  if (config.useMock) return MOCK_PURDUE;
  return iamClient.get<OtmPurdueZonesResponse>(ENDPOINTS.PURDUE_ZONES);
}
