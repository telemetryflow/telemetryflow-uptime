// =============================================================================
// Network Infrastructure Console (NIC) — API client
// Endpoint constants + typed interfaces + functions. Real axios calls to the
// backend; mock data lives strictly behind `if (config.useMock)`.
// =============================================================================
import { iamClient } from './iam';
import { config } from '@/config';

const BASE = '/network-infrastructure';

export const ENDPOINTS = {
  PROBE_TREE: `${BASE}/probe-tree`,
  HEALTH_MAP: `${BASE}/health-map`,
  DEVICES: `${BASE}/devices`,
  SENSOR_TYPES: `${BASE}/sensor-types`,
  DEVICE_TEMPLATES: `${BASE}/device-templates`,
  // Wave 2 — sensors write-path + per-device sensors + time-series
  SENSORS: `${BASE}/sensors`,
  SENSOR: (id: string) => `${BASE}/sensors/${id}`,
  SENSOR_READINGS: (id: string) => `${BASE}/sensors/${id}/readings`,
  DEVICE_SENSORS: (deviceId: string) => `${BASE}/devices/${deviceId}/sensors`,
  // Wave 3 — discovery jobs + device-template CRUD
  DISCOVERY_JOBS: `${BASE}/discovery-jobs`,
  DISCOVERY_JOB: (id: string) => `${BASE}/discovery-jobs/${id}`,
  DEVICE_TEMPLATE: (id: string) => `${BASE}/device-templates/${id}`,
  // Wave 4 — SLA reporting
  DEVICE_SLA: (id: string) => `${BASE}/devices/${id}/sla`,
  GROUP_SLA: (id: string) => `${BASE}/groups/${id}/sla`,
} as const;

// ── Shared status union ──────────────────────────────────────────────────────
export type NicStatus = 'up' | 'degraded' | 'down' | 'unknown';

// ── Probe tree ───────────────────────────────────────────────────────────────
export interface NicProbeTreeDevice {
  id: string;
  name: string;
  ip: string;
  deviceType: string;
  status: NicStatus;
  sensorCount: number;
}

export interface NicProbeTreeGroup {
  id: string;
  name: string;
  status: NicStatus;
  deviceCount: number;
  devices: NicProbeTreeDevice[];
}

export interface NicProbe {
  id: string;
  name: string;
  status: NicStatus;
  groups: NicProbeTreeGroup[];
}

export interface NicProbeTreeResponse {
  probes: NicProbe[];
}

// ── Health map ───────────────────────────────────────────────────────────────
export interface NicHealthSummary {
  total: number;
  up: number;
  degraded: number;
  down: number;
  unknown: number;
  healthPct: number;
}

export interface NicHealthDevice {
  id: string;
  name: string;
  ip: string;
  deviceType: string;
  status: NicStatus;
  activeAlerts: number;
  uptimePct: number;
}

export interface NicHealthMapResponse {
  summary: NicHealthSummary;
  devices: NicHealthDevice[];
}

// ── Device inventory ─────────────────────────────────────────────────────────
export interface NicDevice {
  id: string;
  name: string;
  ip: string;
  hostname: string;
  deviceType: string;
  vendor: string;
  model: string;
  status: NicStatus;
  lastSeenAt: string;
}

export interface NicDeviceListResponse {
  items: NicDevice[];
  total: number;
}

export interface NicDeviceListParams {
  limit?: number;
  offset?: number;
  deviceType?: string;
  status?: string;
  vendor?: string;
  search?: string;
}

// ── Sensor types ─────────────────────────────────────────────────────────────
export interface NicSensorType {
  key: string;
  name: string;
  category: string;
  protocol: string;
  unit: string;
  defaultThresholds: { warning?: number; critical?: number };
  vendors: string[];
}

export interface NicSensorTypeListResponse {
  items: NicSensorType[];
}

export interface NicSensorTypeParams {
  protocol?: string;
  category?: string;
}

// ── Device templates ─────────────────────────────────────────────────────────
export interface NicDeviceTemplate {
  id: string;
  vendor: string;
  modelPattern: string;
  name: string;
  sensorBundle: string[];
}

export interface NicDeviceTemplateListResponse {
  items: NicDeviceTemplate[];
}

// ── Sensors (Wave 2) ─────────────────────────────────────────────────────────
export type NicSensorStatus = 'ok' | 'warning' | 'error' | 'none';
export type NicThresholdDirection = 'above' | 'below';

export interface NicSensor {
  id: string;
  deviceId: string;
  probeId: string;
  groupId?: string | null;
  name: string;
  sensorType: string;
  protocol: string;
  pollingInterval: number;
  lastValue?: number | null;
  lastStatus: NicSensorStatus;
  lastError?: string | null;
  warningThreshold?: number | null;
  errorThreshold?: number | null;
  thresholdDirection?: NicThresholdDirection | null;
  unit?: string | null;
  updatedAt?: string;
}

export interface NicDeviceSensorsResponse {
  items: NicSensor[];
}

export interface NicCreateSensorPayload {
  deviceId: string;
  probeId: string;
  groupId?: string;
  name: string;
  sensorType: string;
  protocol: string;
  pollingInterval?: number;
  warningThreshold?: number;
  errorThreshold?: number;
  thresholdDirection?: NicThresholdDirection;
}

export type NicUpdateSensorPayload = Partial<
  Pick<
    NicCreateSensorPayload,
    'name' | 'pollingInterval' | 'warningThreshold' | 'errorThreshold' | 'thresholdDirection'
  >
>;

export interface NicSensorReadingPoint {
  timestamp: string;
  value: number;
}

export interface NicSensorReadingsResponse {
  points: NicSensorReadingPoint[];
}

// ── Discovery (Wave 3) ───────────────────────────────────────────────────────
export type NicDiscoveryStatus = 'pending' | 'running' | 'completed' | 'failed';
export type NicCandidateDedup = 'new' | 'existing';

export interface NicDiscoveryCandidate {
  ip: string;
  hostname?: string | null;
  vendor?: string | null;
  model?: string | null;
  deviceType?: string | null;
  sysObjectId?: string | null;
  sysDescr?: string | null;
  dedupStatus?: NicCandidateDedup;
}

export interface NicDiscoveryJob {
  id: string;
  probeId: string;
  cidrRange: string;
  protocols: string[];
  autoRegister: boolean;
  status: NicDiscoveryStatus;
  hostsScanned: number;
  hostsFound: number;
  devicesCreated: number;
  candidates?: NicDiscoveryCandidate[];
  startedAt?: string | null;
  completedAt?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface NicCreateDiscoveryJobPayload {
  probeId: string;
  cidrRange: string;
  protocols: string[];
  autoRegister?: boolean;
}

export interface NicDiscoveryJobListResponse {
  items: NicDiscoveryJob[];
  total: number;
}

export interface NicDiscoveryJobListParams {
  status?: NicDiscoveryStatus;
  limit?: number;
  offset?: number;
}

export interface NicTemplateSensorSpec {
  sensorType: string;
  protocol: string;
  warningThreshold?: number;
  errorThreshold?: number;
  thresholdDirection?: NicThresholdDirection;
}

export interface NicCreateTemplatePayload {
  vendor: string;
  modelPattern: string;
  name: string;
  sensorBundle: NicTemplateSensorSpec[];
}

export type NicUpdateTemplatePayload = Partial<NicCreateTemplatePayload>;

// ── SLA (Wave 4) ─────────────────────────────────────────────────────────────
export interface NicDeviceSla {
  uptimeSeconds: number;
  downtimeSeconds: number;
  uptimePct: number;
  incidentCount: number;
  mttrSeconds: number;
  slaTarget: number;
  breached: boolean;
  windowFrom: string;
  windowTo: string;
}

export interface NicGroupSlaDevice {
  deviceId: string;
  uptimePct: number;
  breached: boolean;
}

export interface NicGroupSla {
  deviceCount: number;
  avgUptimePct: number;
  worstUptimePct: number;
  totalDowntimeSeconds: number;
  breachedDeviceCount: number;
  slaTarget: number;
  devices: NicGroupSlaDevice[];
}

export interface NicSlaParams {
  from: string;
  to: string;
  slaTarget?: number;
}

// =============================================================================
// Mock data (used ONLY when config.useMock is true)
// =============================================================================
const nowIso = () => new Date().toISOString();

const MOCK_PROBE_TREE: NicProbeTreeResponse = {
  probes: [
    {
      id: 'probe-hq',
      name: 'HQ Local Probe',
      status: 'up',
      groups: [
        {
          id: 'grp-core',
          name: 'Core Network',
          status: 'up',
          deviceCount: 3,
          devices: [
            { id: 'dev-1', name: 'core-sw-01', ip: '10.0.0.1', deviceType: 'switch', status: 'up', sensorCount: 24 },
            { id: 'dev-2', name: 'core-sw-02', ip: '10.0.0.2', deviceType: 'switch', status: 'up', sensorCount: 24 },
            { id: 'dev-3', name: 'rtr-core-01', ip: '10.0.0.3', deviceType: 'router', status: 'degraded', sensorCount: 18 },
          ],
        },
        {
          id: 'grp-edge',
          name: 'Edge & Security',
          status: 'degraded',
          deviceCount: 2,
          devices: [
            { id: 'dev-4', name: 'fw-edge-01', ip: '10.0.0.4', deviceType: 'firewall', status: 'up', sensorCount: 30 },
            { id: 'dev-5', name: 'fw-edge-02', ip: '10.0.0.5', deviceType: 'firewall', status: 'down', sensorCount: 30 },
          ],
        },
      ],
    },
    {
      id: 'probe-dc1',
      name: 'DC1 Remote Probe',
      status: 'up',
      groups: [
        {
          id: 'grp-dc-access',
          name: 'Access Layer',
          status: 'up',
          deviceCount: 2,
          devices: [
            { id: 'dev-6', name: 'acc-sw-11', ip: '10.1.0.11', deviceType: 'switch', status: 'up', sensorCount: 16 },
            { id: 'dev-7', name: 'acc-sw-12', ip: '10.1.0.12', deviceType: 'switch', status: 'unknown', sensorCount: 16 },
          ],
        },
      ],
    },
  ],
};

const MOCK_HEALTH_MAP: NicHealthMapResponse = {
  summary: { total: 7, up: 4, degraded: 1, down: 1, unknown: 1, healthPct: 57.1 },
  devices: [
    { id: 'dev-1', name: 'core-sw-01', ip: '10.0.0.1', deviceType: 'switch', status: 'up', activeAlerts: 0, uptimePct: 99.98 },
    { id: 'dev-2', name: 'core-sw-02', ip: '10.0.0.2', deviceType: 'switch', status: 'up', activeAlerts: 0, uptimePct: 99.95 },
    { id: 'dev-3', name: 'rtr-core-01', ip: '10.0.0.3', deviceType: 'router', status: 'degraded', activeAlerts: 2, uptimePct: 98.42 },
    { id: 'dev-4', name: 'fw-edge-01', ip: '10.0.0.4', deviceType: 'firewall', status: 'up', activeAlerts: 0, uptimePct: 99.99 },
    { id: 'dev-5', name: 'fw-edge-02', ip: '10.0.0.5', deviceType: 'firewall', status: 'down', activeAlerts: 5, uptimePct: 82.10 },
    { id: 'dev-6', name: 'acc-sw-11', ip: '10.1.0.11', deviceType: 'switch', status: 'up', activeAlerts: 0, uptimePct: 99.90 },
    { id: 'dev-7', name: 'acc-sw-12', ip: '10.1.0.12', deviceType: 'switch', status: 'unknown', activeAlerts: 1, uptimePct: 0 },
  ],
};

const MOCK_DEVICES: NicDevice[] = [
  { id: 'dev-1', name: 'core-sw-01', ip: '10.0.0.1', hostname: 'core-sw-01.hq.local', deviceType: 'switch', vendor: 'Cisco', model: 'Catalyst 9300', status: 'up', lastSeenAt: nowIso() },
  { id: 'dev-2', name: 'core-sw-02', ip: '10.0.0.2', hostname: 'core-sw-02.hq.local', deviceType: 'switch', vendor: 'Cisco', model: 'Catalyst 9300', status: 'up', lastSeenAt: nowIso() },
  { id: 'dev-3', name: 'rtr-core-01', ip: '10.0.0.3', hostname: 'rtr-core-01.hq.local', deviceType: 'router', vendor: 'Juniper', model: 'MX204', status: 'degraded', lastSeenAt: nowIso() },
  { id: 'dev-4', name: 'fw-edge-01', ip: '10.0.0.4', hostname: 'fw-edge-01.hq.local', deviceType: 'firewall', vendor: 'Palo Alto', model: 'PA-5220', status: 'up', lastSeenAt: nowIso() },
  { id: 'dev-5', name: 'fw-edge-02', ip: '10.0.0.5', hostname: 'fw-edge-02.hq.local', deviceType: 'firewall', vendor: 'Palo Alto', model: 'PA-5220', status: 'down', lastSeenAt: nowIso() },
  { id: 'dev-6', name: 'acc-sw-11', ip: '10.1.0.11', hostname: 'acc-sw-11.dc1.local', deviceType: 'switch', vendor: 'Arista', model: '7050X3', status: 'up', lastSeenAt: nowIso() },
  { id: 'dev-7', name: 'acc-sw-12', ip: '10.1.0.12', hostname: 'acc-sw-12.dc1.local', deviceType: 'switch', vendor: 'Arista', model: '7050X3', status: 'unknown', lastSeenAt: nowIso() },
];

const MOCK_SENSOR_TYPES: NicSensorType[] = [
  { key: 'ping', name: 'Ping', category: 'Availability', protocol: 'icmp', unit: 'ms', defaultThresholds: { warning: 100, critical: 300 }, vendors: ['*'] },
  { key: 'snmp-traffic', name: 'SNMP Traffic', category: 'Traffic', protocol: 'snmp', unit: 'Mbit/s', defaultThresholds: { warning: 800, critical: 950 }, vendors: ['Cisco', 'Juniper', 'Arista'] },
  { key: 'snmp-cpu', name: 'SNMP CPU Load', category: 'Health', protocol: 'snmp', unit: '%', defaultThresholds: { warning: 80, critical: 95 }, vendors: ['Cisco', 'Juniper'] },
  { key: 'snmp-memory', name: 'SNMP Memory', category: 'Health', protocol: 'snmp', unit: '%', defaultThresholds: { warning: 85, critical: 95 }, vendors: ['Cisco', 'Juniper'] },
  { key: 'http', name: 'HTTP', category: 'Availability', protocol: 'http', unit: 'ms', defaultThresholds: { warning: 500, critical: 2000 }, vendors: ['*'] },
  { key: 'port', name: 'TCP Port', category: 'Availability', protocol: 'tcp', unit: 'ms', defaultThresholds: { warning: 200, critical: 1000 }, vendors: ['*'] },
  { key: 'netflow', name: 'NetFlow', category: 'Traffic', protocol: 'netflow', unit: 'flows/s', defaultThresholds: {}, vendors: ['Cisco', 'Palo Alto'] },
  { key: 'syslog', name: 'Syslog Receiver', category: 'Events', protocol: 'syslog', unit: 'msg/s', defaultThresholds: {}, vendors: ['*'] },
  { key: 'snmp-trap', name: 'SNMP Trap Receiver', category: 'Events', protocol: 'snmp', unit: 'traps/s', defaultThresholds: {}, vendors: ['*'] },
];

const MOCK_DEVICE_TEMPLATES: NicDeviceTemplate[] = [
  { id: 'tpl-cisco-cat', vendor: 'Cisco', modelPattern: 'Catalyst 9*', name: 'Cisco Catalyst Switch', sensorBundle: ['ping', 'snmp-traffic', 'snmp-cpu', 'snmp-memory'] },
  { id: 'tpl-juniper-mx', vendor: 'Juniper', modelPattern: 'MX*', name: 'Juniper MX Router', sensorBundle: ['ping', 'snmp-traffic', 'snmp-cpu'] },
  { id: 'tpl-pan-fw', vendor: 'Palo Alto', modelPattern: 'PA-*', name: 'Palo Alto Firewall', sensorBundle: ['ping', 'http', 'netflow', 'syslog'] },
];

// =============================================================================
// Functions
// =============================================================================
export async function getProbeTree(): Promise<NicProbeTreeResponse> {
  if (config.useMock) return MOCK_PROBE_TREE;
  return iamClient.get<NicProbeTreeResponse>(ENDPOINTS.PROBE_TREE);
}

export async function getHealthMap(): Promise<NicHealthMapResponse> {
  if (config.useMock) return MOCK_HEALTH_MAP;
  return iamClient.get<NicHealthMapResponse>(ENDPOINTS.HEALTH_MAP);
}

export async function listDevices(params?: NicDeviceListParams): Promise<NicDeviceListResponse> {
  if (config.useMock) {
    let items = [...MOCK_DEVICES];
    if (params?.deviceType) items = items.filter((d) => d.deviceType === params.deviceType);
    if (params?.status) items = items.filter((d) => d.status === params.status);
    if (params?.vendor) items = items.filter((d) => d.vendor === params.vendor);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.ip.includes(q) ||
          d.hostname.toLowerCase().includes(q) ||
          d.vendor.toLowerCase().includes(q),
      );
    }
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<NicDeviceListResponse>(ENDPOINTS.DEVICES, { params });
}

export async function listSensorTypes(params?: NicSensorTypeParams): Promise<NicSensorTypeListResponse> {
  if (config.useMock) {
    let items = [...MOCK_SENSOR_TYPES];
    if (params?.protocol) items = items.filter((s) => s.protocol === params.protocol);
    if (params?.category) items = items.filter((s) => s.category === params.category);
    return { items };
  }
  return iamClient.get<NicSensorTypeListResponse>(ENDPOINTS.SENSOR_TYPES, { params });
}

export async function listDeviceTemplates(): Promise<NicDeviceTemplateListResponse> {
  if (config.useMock) return { items: MOCK_DEVICE_TEMPLATES };
  return iamClient.get<NicDeviceTemplateListResponse>(ENDPOINTS.DEVICE_TEMPLATES);
}

// ── Sensors (Wave 2) ─────────────────────────────────────────────────────────

export async function getDeviceSensors(deviceId: string): Promise<NicDeviceSensorsResponse> {
  if (config.useMock) {
    return {
      items: MOCK_SENSOR_TYPES.slice(0, 6).map((s, i) => ({
        id: `mock-sensor-${i}`,
        deviceId,
        probeId: 'mock-probe',
        groupId: null,
        name: s.name,
        sensorType: s.key,
        protocol: s.protocol,
        pollingInterval: 60,
        lastValue: Math.round(Math.max(0, 100 - i * 13)),
        lastStatus: i === 0 ? 'error' : i === 1 ? 'warning' : 'ok',
        lastError: i === 0 ? 'Threshold exceeded' : null,
        warningThreshold: s.defaultThresholds.warning ?? null,
        errorThreshold: s.defaultThresholds.critical ?? null,
        thresholdDirection: 'above',
        unit: s.unit,
        updatedAt: new Date().toISOString(),
      })),
    };
  }
  return iamClient.get<NicDeviceSensorsResponse>(ENDPOINTS.DEVICE_SENSORS(deviceId));
}

export async function getSensorReadings(
  sensorId: string,
  from: string,
  to: string,
): Promise<NicSensorReadingsResponse> {
  if (config.useMock) return { points: [] };
  return iamClient.get<NicSensorReadingsResponse>(ENDPOINTS.SENSOR_READINGS(sensorId), {
    params: { from, to },
  });
}

export async function createSensor(payload: NicCreateSensorPayload): Promise<NicSensor> {
  return iamClient.post<NicSensor>(ENDPOINTS.SENSORS, payload);
}

export async function updateSensor(
  id: string,
  payload: NicUpdateSensorPayload,
): Promise<NicSensor> {
  return iamClient.put<NicSensor>(ENDPOINTS.SENSOR(id), payload);
}

export async function deleteSensor(id: string): Promise<void> {
  return iamClient.delete<void>(ENDPOINTS.SENSOR(id));
}

// ── Discovery + device templates (Wave 3) ────────────────────────────────────

// Seed-consistent discovery job history (CIDR ranges match the fleet in
// network-monitoring mock devices: 10.0.x.0/24 + a DMZ + an OT segment).
function buildMockDiscoveryJobs(): NicDiscoveryJob[] {
  const now = Date.now();
  const min = 60_000;
  const seeds: Array<{
    cidr: string; protocols: string[]; status: NicDiscoveryStatus;
    scanned: number; found: number; created: number; auto: boolean;
    startedMinAgo: number; durationMin: number;
  }> = [
    { cidr: "10.0.10.0/24", protocols: ["snmp-v2c", "icmp"], status: "completed", scanned: 254, found: 18, created: 18, auto: true, startedMinAgo: 180, durationMin: 4 },
    { cidr: "10.0.20.0/24", protocols: ["snmp-v3", "icmp"], status: "completed", scanned: 254, found: 11, created: 9, auto: false, startedMinAgo: 95, durationMin: 3 },
    { cidr: "10.0.50.0/24", protocols: ["snmp-v2c"], status: "running", scanned: 142, found: 6, created: 0, auto: false, startedMinAgo: 2, durationMin: 0 },
    { cidr: "192.168.5.0/24", protocols: ["icmp"], status: "completed", scanned: 254, found: 4, created: 4, auto: true, startedMinAgo: 1440, durationMin: 6 },
    { cidr: "172.16.30.0/24", protocols: ["snmp-v2c", "modbus"], status: "failed", scanned: 60, found: 0, created: 0, auto: false, startedMinAgo: 320, durationMin: 1 },
    { cidr: "10.0.60.0/24", protocols: ["snmp-v3", "icmp"], status: "pending", scanned: 0, found: 0, created: 0, auto: true, startedMinAgo: 0, durationMin: 0 },
  ];
  return seeds.map((s, i) => {
    const startedAt = s.status === "pending" ? null : new Date(now - s.startedMinAgo * min).toISOString();
    const completedAt = s.status === "completed" || s.status === "failed"
      ? new Date(now - (s.startedMinAgo - s.durationMin) * min).toISOString() : null;
    return {
      id: `disc-job-${i + 1}`,
      probeId: `probe-${(i % 3) + 1}`,
      cidrRange: s.cidr,
      protocols: s.protocols,
      autoRegister: s.auto,
      status: s.status,
      hostsScanned: s.scanned,
      hostsFound: s.found,
      devicesCreated: s.created,
      startedAt,
      completedAt,
      error: s.status === "failed" ? "SNMP timeout — no responding hosts in range" : null,
      createdAt: new Date(now - (s.startedMinAgo + 1) * min).toISOString(),
    } satisfies NicDiscoveryJob;
  });
}

export async function listDiscoveryJobs(
  params?: NicDiscoveryJobListParams,
): Promise<NicDiscoveryJobListResponse> {
  if (config.useMock) {
    let items = buildMockDiscoveryJobs();
    if (params?.status) items = items.filter((j) => j.status === params.status);
    return { items, total: items.length };
  }
  return iamClient.get<NicDiscoveryJobListResponse>(ENDPOINTS.DISCOVERY_JOBS, { params });
}

export async function getDiscoveryJob(id: string): Promise<NicDiscoveryJob> {
  return iamClient.get<NicDiscoveryJob>(ENDPOINTS.DISCOVERY_JOB(id));
}

export async function createDiscoveryJob(
  payload: NicCreateDiscoveryJobPayload,
): Promise<NicDiscoveryJob> {
  return iamClient.post<NicDiscoveryJob>(ENDPOINTS.DISCOVERY_JOBS, payload);
}

export async function createDeviceTemplate(
  payload: NicCreateTemplatePayload,
): Promise<NicDeviceTemplate> {
  return iamClient.post<NicDeviceTemplate>(ENDPOINTS.DEVICE_TEMPLATES, payload);
}

export async function updateDeviceTemplate(
  id: string,
  payload: NicUpdateTemplatePayload,
): Promise<NicDeviceTemplate> {
  return iamClient.put<NicDeviceTemplate>(ENDPOINTS.DEVICE_TEMPLATE(id), payload);
}

export async function deleteDeviceTemplate(id: string): Promise<void> {
  return iamClient.delete<void>(ENDPOINTS.DEVICE_TEMPLATE(id));
}

// ── SLA (Wave 4) ─────────────────────────────────────────────────────────────

export async function getDeviceSla(
  deviceId: string,
  params: NicSlaParams,
): Promise<NicDeviceSla> {
  if (config.useMock) {
    // Deterministic per-device SLA so the report is stable + realistic.
    const h = Array.from(deviceId).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const from = new Date(params.from).getTime();
    const to = new Date(params.to).getTime();
    const windowSec = Math.max(3600, Math.round((to - from) / 1000));
    const uptimePct = 99 + (h % 1000) / 1000; // 99.000–99.999%
    const downtimeSeconds = Math.round(windowSec * (1 - uptimePct / 100));
    const incidentCount = (h % 5) + 1;
    const mttrSeconds = 300 + (h % 12) * 150;
    const slaTarget = params.slaTarget ?? 99.9;
    return {
      uptimeSeconds: windowSec - downtimeSeconds,
      downtimeSeconds,
      uptimePct,
      incidentCount,
      mttrSeconds,
      slaTarget,
      breached: uptimePct < slaTarget,
      windowFrom: params.from,
      windowTo: params.to,
    };
  }
  return iamClient.get<NicDeviceSla>(ENDPOINTS.DEVICE_SLA(deviceId), { params });
}

export async function getGroupSla(
  groupId: string,
  params: NicSlaParams,
): Promise<NicGroupSla> {
  return iamClient.get<NicGroupSla>(ENDPOINTS.GROUP_SLA(groupId), { params });
}
