import { iamClient } from './iam';
import { config } from '@/config';

const BASE = '/network-monitoring/inventory';

export const ENDPOINTS = {
  LIST: BASE,
  GET: (id: string) => `${BASE}/${id}`,
  CREATE: BASE,
  UPDATE: (id: string) => `${BASE}/${id}`,
  DELETE: (id: string) => `${BASE}/${id}`,
  STATS: `${BASE}/stats`,
  TEST_REACHABILITY: (id: string) => `${BASE}/${id}/test-reachability`,
  BULK: `${BASE}/bulk`,
  TAGS: (id: string) => `${BASE}/${id}/tags`,
} as const;

export interface NetworkInventoryDevice {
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
  lastSeenAt?: string;
  lastError?: string;
  errorCount: number;
  agentId?: string;
  tags: { key: string; value: string }[];
  organizationId: string;
  createdAt: string;
  updatedAt: string;
}

export interface NetworkInventoryStats {
  total: number;
  online: number;
  offline: number;
  degraded: number;
  maintenance: number;
  unknown: number;
  byType: Record<string, number>;
  bySite: Record<string, number>;
}

export interface NetworkInventoryListResponse {
  items: NetworkInventoryDevice[];
  total: number;
}

const MOCK_DEVICES: NetworkInventoryDevice[] = [
  { id: '1', name: 'core-sw-01', displayName: 'Core Switch 01', type: 'switch', vendor: 'Cisco', model: 'Catalyst 9300', ipAddress: '10.0.0.1', connectionProtocol: 'snmp-v3', site: 'HQ', environment: 'production', status: 'online', errorCount: 0, tags: [{ key: 'tier', value: 'core' }], organizationId: 'org-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: '2', name: 'fw-edge-01', displayName: 'Edge Firewall 01', type: 'firewall', vendor: 'Palo Alto', model: 'PA-5220', ipAddress: '10.0.0.2', connectionProtocol: 'api', site: 'HQ', environment: 'production', status: 'online', errorCount: 0, tags: [], organizationId: 'org-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: '3', name: 'rtr-wan-01', displayName: 'WAN Router 01', type: 'router', vendor: 'Juniper', model: 'MX204', ipAddress: '10.0.0.3', connectionProtocol: 'snmp-v2c', site: 'DC1', environment: 'production', status: 'degraded', errorCount: 3, tags: [{ key: 'role', value: 'wan' }], organizationId: 'org-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: '4', name: 'lb-app-01', displayName: 'App Load Balancer', type: 'load-balancer', vendor: 'F5', model: 'BIG-IP 2000s', ipAddress: '10.0.0.4', connectionProtocol: 'api', site: 'DC1', environment: 'staging', status: 'offline', errorCount: 12, tags: [], organizationId: 'org-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: '5', name: 'ap-floor2-01', displayName: 'Floor 2 AP', type: 'access-point', vendor: 'Arista', model: 'AP-655', ipAddress: '192.168.1.50', connectionProtocol: 'snmp-v2c', site: 'HQ', environment: 'production', status: 'online', errorCount: 0, tags: [], organizationId: 'org-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
];

const MOCK_STATS: NetworkInventoryStats = {
  total: 5, online: 3, offline: 1, degraded: 1, maintenance: 0, unknown: 0,
  byType: { switch: 1, firewall: 1, router: 1, 'load-balancer': 1, 'access-point': 1 },
  bySite: { HQ: 3, DC1: 2 },
};

export async function listNetworkInventory(params?: {
  type?: string; status?: string; site?: string; search?: string;
  page?: number; pageSize?: number;
}): Promise<NetworkInventoryListResponse> {
  if (config.useMock) {
    let items = [...MOCK_DEVICES];
    if (params?.type) items = items.filter(d => d.type === params.type);
    if (params?.status) items = items.filter(d => d.status === params.status);
    if (params?.site) items = items.filter(d => d.site === params.site);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(d =>
        d.name.toLowerCase().includes(q) || d.ipAddress.includes(q) || d.vendor.toLowerCase().includes(q),
      );
    }
    const page = params?.page ?? 1;
    const pageSize = params?.pageSize ?? 50;
    const total = items.length;
    return { items: items.slice((page - 1) * pageSize, page * pageSize), total };
  }
  return iamClient.get<NetworkInventoryListResponse>(ENDPOINTS.LIST, { params });
}

export async function getNetworkInventoryDevice(id: string): Promise<NetworkInventoryDevice> {
  if (config.useMock) {
    const d = MOCK_DEVICES.find(d => d.id === id);
    if (!d) throw new Error('Device not found');
    return d;
  }
  return iamClient.get<NetworkInventoryDevice>(ENDPOINTS.GET(id));
}

export async function registerNetworkDevice(data: Partial<NetworkInventoryDevice>): Promise<NetworkInventoryDevice> {
  if (config.useMock) {
    return { ...MOCK_DEVICES[0], ...data, id: String(Date.now()), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as NetworkInventoryDevice;
  }
  return iamClient.post<NetworkInventoryDevice>(ENDPOINTS.CREATE, data);
}

export async function updateNetworkDevice(id: string, data: Partial<NetworkInventoryDevice>): Promise<NetworkInventoryDevice> {
  if (config.useMock) {
    const d = MOCK_DEVICES.find(d => d.id === id);
    return { ...d, ...data } as NetworkInventoryDevice;
  }
  return iamClient.patch<NetworkInventoryDevice>(ENDPOINTS.UPDATE(id), data);
}

export async function deleteNetworkDevice(id: string): Promise<void> {
  if (config.useMock) return;
  await iamClient.delete(ENDPOINTS.DELETE(id));
}

export async function getNetworkInventoryStats(): Promise<NetworkInventoryStats> {
  if (config.useMock) return MOCK_STATS;
  return iamClient.get<NetworkInventoryStats>(ENDPOINTS.STATS);
}

export async function testDeviceReachability(id: string): Promise<{ reachable: boolean; latencyMs?: number }> {
  if (config.useMock) return { reachable: true, latencyMs: 12 };
  return iamClient.post<{ reachable: boolean; latencyMs?: number }>(ENDPOINTS.TEST_REACHABILITY(id));
}

export async function bulkNetworkOperation(ids: string[], operation: string): Promise<void> {
  if (config.useMock) return;
  await iamClient.post(ENDPOINTS.BULK, { ids, operation });
}

export async function manageDeviceTags(id: string, tags: { key: string; value: string }[]): Promise<void> {
  if (config.useMock) return;
  await iamClient.put(ENDPOINTS.TAGS(id), { tags });
}
