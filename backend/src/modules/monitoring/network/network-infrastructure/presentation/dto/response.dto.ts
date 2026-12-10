// ── Probe Tree ───────────────────────────────────────────────────────────────
export interface ProbeTreeDeviceNode {
  id: string;
  name: string;
  ip: string;
  deviceType: string;
  status: string;
  sensorCount: number;
}

export interface ProbeTreeGroupNode {
  id: string;
  name: string;
  status: string;
  deviceCount: number;
  devices: ProbeTreeDeviceNode[];
}

export interface ProbeTreeProbeNode {
  id: string;
  name: string;
  status: string;
  groups: ProbeTreeGroupNode[];
}

export interface ProbeTreeResponse {
  probes: ProbeTreeProbeNode[];
}

// ── Health Map ───────────────────────────────────────────────────────────────
export interface HealthMapSummary {
  total: number;
  up: number;
  degraded: number;
  down: number;
  unknown: number;
  healthPct: number;
}

export interface HealthMapDevice {
  id: string;
  name: string;
  ip: string;
  deviceType: string;
  status: string;
  activeAlerts: number;
  uptimePct: number;
}

export interface HealthMapResponse {
  summary: HealthMapSummary;
  devices: HealthMapDevice[];
}

// ── Devices ──────────────────────────────────────────────────────────────────
export interface InfraDeviceItem {
  id: string;
  name: string;
  ip: string;
  hostname?: string;
  deviceType: string;
  vendor: string;
  model?: string;
  status: string;
  lastSeenAt?: Date;
}

export interface InfraDeviceListResponse {
  items: InfraDeviceItem[];
  total: number;
}

// ── Sensor Types ─────────────────────────────────────────────────────────────
export interface SensorTypeItem {
  key: string;
  name: string;
  category: string;
  protocol: string;
  unit: string;
  defaultThresholds?: { warning?: number; error?: number; direction?: 'above' | 'below' };
  vendors: string[];
}

export interface SensorTypeListResponse {
  items: SensorTypeItem[];
}

// ── Device Templates ─────────────────────────────────────────────────────────
export interface DeviceTemplateItem {
  id: string;
  vendor: string;
  modelPattern: string;
  name: string;
  sensorBundle: unknown[];
}

export interface DeviceTemplateListResponse {
  items: DeviceTemplateItem[];
}

// ── Sensors (CRUD + readings) ────────────────────────────────────────────────
export interface DeviceSensorItem {
  id: string;
  deviceId: string;
  name: string;
  sensorType: string;
  protocol: string;
  pollingInterval: number;
  lastValue?: number;
  lastStatus: string;
  lastError?: string;
  warningThreshold?: number;
  errorThreshold?: number;
  thresholdDirection?: string;
}

export interface DeviceSensorsResponse {
  items: DeviceSensorItem[];
}

export interface SensorMutationResponse {
  id: string;
}

export interface SensorReadingPoint {
  timestamp: string;
  value: number;
}

export interface SensorReadingsResponse {
  points: SensorReadingPoint[];
}

// ── Auto-Discovery (Wave 3) ──────────────────────────────────────────────────
export interface DiscoveryCandidate {
  ip: string;
  hostname?: string;
  sysObjectId?: string;
  sysDescr?: string;
  vendor?: string;
  model?: string;
  deviceType?: string;
  /** Set by the results-ingestion dedup pass. */
  dedupStatus?: 'existing' | 'new';
  /** Populated when auto-register created a device for a 'new' candidate. */
  deviceId?: string;
  /** Number of sensors applied from a matching device template (auto-register). */
  sensorsApplied?: number;
}

export interface DiscoveryJobItem {
  id: string;
  probeId: string;
  cidrRange: string;
  protocols: string[];
  status: string;
  autoRegister: boolean;
  hostsScanned: number;
  hostsFound: number;
  devicesCreated: number;
  startedAt?: Date;
  completedAt?: Date;
  error?: string;
  createdAt: Date;
}

export interface DiscoveryJobDetail extends DiscoveryJobItem {
  candidates: DiscoveryCandidate[];
}

export interface DiscoveryJobListResponse {
  items: DiscoveryJobItem[];
  total: number;
}

export interface SubmitDiscoveryResultsResponse {
  devicesCreated: number;
  candidates: DiscoveryCandidate[];
}

// ── Device Templates (Wave 3 CRUD) ───────────────────────────────────────────
export interface TemplateMutationResponse {
  id: string;
}

// ── SLA / Availability (Wave 4) ──────────────────────────────────────────────
export interface DeviceSlaResponse {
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

export interface GroupSlaDeviceEntry {
  deviceId: string;
  uptimePct: number;
  breached: boolean;
}

export interface GroupSlaResponse {
  deviceCount: number;
  avgUptimePct: number;
  worstUptimePct: number;
  totalDowntimeSeconds: number;
  breachedDeviceCount: number;
  slaTarget: number;
  devices: GroupSlaDeviceEntry[];
}
