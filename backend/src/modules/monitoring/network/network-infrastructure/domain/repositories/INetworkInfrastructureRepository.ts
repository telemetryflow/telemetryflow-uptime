import {
  ProbeTreeResponse,
  HealthMapResponse,
  InfraDeviceListResponse,
  DeviceTemplateListResponse,
  DeviceSensorsResponse,
  SensorReadingsResponse,
  DiscoveryCandidate,
  DiscoveryJobItem,
  DiscoveryJobDetail,
  DiscoveryJobListResponse,
  SubmitDiscoveryResultsResponse,
  DeviceSlaResponse,
  GroupSlaResponse,
} from '../../presentation/dto/response.dto';

export interface ListInfraDevicesFilters {
  organizationId: string;
  deviceType?: string;
  status?: string;
  vendor?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CreateSensorInput {
  organizationId: string;
  workspaceId?: string;
  deviceId: string;
  probeId: string;
  groupId?: string;
  name: string;
  sensorType: string;
  protocol: string;
  pollingInterval?: number;
  warningThreshold?: number;
  errorThreshold?: number;
  thresholdDirection?: string;
}

export interface UpdateSensorInput {
  name?: string;
  pollingInterval?: number;
  warningThreshold?: number | null;
  errorThreshold?: number | null;
  thresholdDirection?: string | null;
}

export interface SensorReadingsRange {
  organizationId: string;
  sensorId: string;
  from: string;
  to: string;
}

// ── Auto-Discovery (Wave 3) ──────────────────────────────────────────────────
export interface CreateDiscoveryJobInput {
  organizationId: string;
  workspaceId?: string;
  probeId: string;
  cidrRange: string;
  protocols: string[];
  autoRegister?: boolean;
}

export interface ListDiscoveryJobsFilters {
  organizationId: string;
  status?: string;
  limit?: number;
  offset?: number;
}

export interface SubmitDiscoveryResultsInput {
  hostsScanned: number;
  candidates: DiscoveryCandidate[];
}

// ── SLA / Availability (Wave 4) ──────────────────────────────────────────────
export interface RecordAvailabilityTransitionInput {
  organizationId: string;
  deviceId: string;
  status: string;
  workspaceId?: string;
}

export interface DeviceSlaRange {
  organizationId: string;
  deviceId: string;
  from: string;
  to: string;
  slaTarget: number;
}

export interface GroupSlaRange {
  organizationId: string;
  groupId: string;
  from: string;
  to: string;
  slaTarget: number;
}

// ── Device Templates (Wave 3 CRUD) ───────────────────────────────────────────
export interface SensorBundleItem {
  sensorType: string;
  protocol: string;
  warningThreshold?: number;
  errorThreshold?: number;
  thresholdDirection?: string;
}

export interface CreateDeviceTemplateInput {
  organizationId: string;
  vendor: string;
  modelPattern: string;
  name: string;
  sensorBundle: SensorBundleItem[];
}

export interface UpdateDeviceTemplateInput {
  vendor?: string;
  modelPattern?: string;
  name?: string;
  sensorBundle?: SensorBundleItem[];
}

export interface INetworkInfrastructureRepository {
  getProbeTree(organizationId: string): Promise<ProbeTreeResponse>;
  getHealthMap(organizationId: string): Promise<HealthMapResponse>;
  listDevices(filters: ListInfraDevicesFilters): Promise<InfraDeviceListResponse>;
  listDeviceTemplates(organizationId: string): Promise<DeviceTemplateListResponse>;

  // ── Sensor CRUD + time-series (Wave 2) ─────────────────────────────────────
  listDeviceSensors(organizationId: string, deviceId: string): Promise<DeviceSensorsResponse>;
  createSensor(input: CreateSensorInput): Promise<{ id: string }>;
  updateSensor(id: string, organizationId: string, patch: UpdateSensorInput): Promise<{ id: string } | null>;
  deleteSensor(id: string, organizationId: string): Promise<boolean>;
  getSensorReadings(range: SensorReadingsRange): Promise<SensorReadingsResponse>;

  // ── Auto-Discovery (Wave 3) ────────────────────────────────────────────────
  createDiscoveryJob(input: CreateDiscoveryJobInput): Promise<DiscoveryJobItem>;
  listDiscoveryJobs(filters: ListDiscoveryJobsFilters): Promise<DiscoveryJobListResponse>;
  getDiscoveryJob(organizationId: string, id: string): Promise<DiscoveryJobDetail | null>;
  submitDiscoveryResults(
    organizationId: string,
    jobId: string,
    input: SubmitDiscoveryResultsInput,
  ): Promise<SubmitDiscoveryResultsResponse | null>;

  // ── SLA / Availability (Wave 4) ────────────────────────────────────────────
  recordAvailabilityTransition(input: RecordAvailabilityTransitionInput): Promise<void>;
  getDeviceSla(range: DeviceSlaRange): Promise<DeviceSlaResponse>;
  getGroupSla(range: GroupSlaRange): Promise<GroupSlaResponse>;

  // ── Device Templates (Wave 3 CRUD) ─────────────────────────────────────────
  createDeviceTemplate(input: CreateDeviceTemplateInput): Promise<{ id: string }>;
  updateDeviceTemplate(
    id: string,
    organizationId: string,
    patch: UpdateDeviceTemplateInput,
  ): Promise<{ id: string } | null>;
  deleteDeviceTemplate(id: string, organizationId: string): Promise<boolean>;
}

export const NETWORK_INFRASTRUCTURE_REPOSITORY = 'INetworkInfrastructureRepository';
