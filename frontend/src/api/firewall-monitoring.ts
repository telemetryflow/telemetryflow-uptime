// =============================================================================
// Firewall Monitoring (FWM) — Wave 1 API client
// Security Operations overview + Threat Feed + Rule Analytics.
// Real axios calls via iamClient; mock data lives strictly behind
// `if (config.useMock)`. Endpoints under /api/v2/firewall-monitoring/.
// =============================================================================
import { iamClient } from './iam';
import { config } from '@/config';

const BASE = '/firewall-monitoring';

export const ENDPOINTS = {
  OVERVIEW: `${BASE}/overview`,
  DEVICES: `${BASE}/devices`,
  THREATS: `${BASE}/threats`,
  DEVICE_RULES: (id: string) => `${BASE}/devices/${id}/rules`,
} as const;

// ── Shared unions ────────────────────────────────────────────────────────────
export type FwmSeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type FwmAction = 'allow' | 'deny' | 'drop' | 'block' | 'reset';
export type FwmDeviceStatus = 'up' | 'degraded' | 'down' | 'unknown';
export type FwmRuleAction = 'allow' | 'deny' | 'drop' | 'reject';

// ── Overview ─────────────────────────────────────────────────────────────────
export interface FwmOverviewSummary {
  devices: number;
  threatsToday: number;
  criticalThreats: number;
  blockedToday: number;
  allowedToday: number;
  unusedRules: number;
  permissiveRules: number;
}

export interface FwmThreatTypeCount {
  type: string;
  count: number;
}

export interface FwmSourceCount {
  srcIp: string;
  count: number;
}

export interface FwmOverviewResponse {
  summary: FwmOverviewSummary;
  topThreatTypes: FwmThreatTypeCount[];
  topSources: FwmSourceCount[];
}

// ── Devices ──────────────────────────────────────────────────────────────────
export interface FwmDevice {
  id: string;
  name: string;
  vendor: string;
  model: string;
  mgmtIp: string;
  haStatus: string;
  status: FwmDeviceStatus;
  lastSeenAt: string;
}

export interface FwmDeviceListResponse {
  items: FwmDevice[];
  total: number;
}

export interface FwmDeviceListParams {
  vendor?: string;
  status?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

// ── Threats ──────────────────────────────────────────────────────────────────
export interface FwmThreat {
  timestamp: string;
  deviceId: string;
  vendor: string;
  severity: FwmSeverity;
  threatType: string;
  srcIp: string;
  srcPort: number;
  dstIp: string;
  dstPort: number;
  protocol: string;
  application: string;
  urlCategory: string;
  action: FwmAction;
  ruleName: string;
  threatId: string;
  threatName: string;
  mitreTechnique: string;
  repeatCount: number;
}

export interface FwmThreatListResponse {
  items: FwmThreat[];
  total: number;
}

export interface FwmThreatListParams {
  from?: string;
  to?: string;
  severity?: string;
  threatType?: string;
  srcIp?: string;
  dstIp?: string;
  deviceId?: string;
  mitreTechnique?: string;
  limit?: number;
  offset?: number;
}

// ── Rules ────────────────────────────────────────────────────────────────────
export interface FwmRule {
  id: string;
  ruleName: string;
  seq: number;
  source: string;
  destination: string;
  service: string;
  action: FwmRuleAction;
  hitCount: number;
  unused: boolean;
  shadowed: boolean;
  shadowedBy?: string | null;
  permissive: boolean;
  duplicate: boolean;
}

export interface FwmRuleListResponse {
  items: FwmRule[];
}

// =============================================================================
// Mock data (used ONLY when config.useMock is true)
// =============================================================================
const nowIso = () => new Date().toISOString();
const minutesAgoIso = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const MOCK_OVERVIEW: FwmOverviewResponse = {
  summary: {
    devices: 6,
    threatsToday: 1284,
    criticalThreats: 37,
    blockedToday: 1102,
    allowedToday: 182,
    unusedRules: 44,
    permissiveRules: 12,
  },
  topThreatTypes: [
    { type: 'vulnerability', count: 421 },
    { type: 'spyware', count: 318 },
    { type: 'virus', count: 244 },
    { type: 'command-and-control', count: 156 },
    { type: 'dos', count: 89 },
    { type: 'brute-force', count: 56 },
  ],
  topSources: [
    { srcIp: '185.220.101.34', count: 312 },
    { srcIp: '45.155.205.211', count: 274 },
    { srcIp: '193.106.191.19', count: 201 },
    { srcIp: '91.240.118.172', count: 158 },
    { srcIp: '5.188.206.18', count: 122 },
    { srcIp: '104.244.76.13', count: 97 },
  ],
};

const MOCK_DEVICES: FwmDevice[] = [
  { id: 'fw-1', name: 'pan-edge-01', vendor: 'Palo Alto', model: 'PA-5220', mgmtIp: '10.0.0.4', haStatus: 'active', status: 'up', lastSeenAt: nowIso() },
  { id: 'fw-2', name: 'pan-edge-02', vendor: 'Palo Alto', model: 'PA-5220', mgmtIp: '10.0.0.5', haStatus: 'passive', status: 'up', lastSeenAt: nowIso() },
  { id: 'fw-3', name: 'forti-dc-01', vendor: 'Fortinet', model: 'FortiGate 600F', mgmtIp: '10.1.0.4', haStatus: 'active', status: 'degraded', lastSeenAt: minutesAgoIso(3) },
  { id: 'fw-4', name: 'forti-dc-02', vendor: 'Fortinet', model: 'FortiGate 600F', mgmtIp: '10.1.0.5', haStatus: 'passive', status: 'up', lastSeenAt: nowIso() },
  { id: 'fw-5', name: 'checkpoint-hq', vendor: 'Check Point', model: 'CP 6600', mgmtIp: '10.2.0.4', haStatus: 'standalone', status: 'up', lastSeenAt: nowIso() },
  { id: 'fw-6', name: 'cisco-ftd-01', vendor: 'Cisco', model: 'Firepower 2130', mgmtIp: '10.3.0.4', haStatus: 'standalone', status: 'down', lastSeenAt: minutesAgoIso(42) },
];

const THREAT_TYPES = ['vulnerability', 'spyware', 'virus', 'command-and-control', 'dos', 'brute-force'];
const SEVERITIES: FwmSeverity[] = ['critical', 'high', 'medium', 'low', 'info'];
const MITRE = ['T1190', 'T1071', 'T1059', 'T1110', 'T1046', 'T1499'];
const ACTIONS: FwmAction[] = ['block', 'deny', 'drop', 'allow', 'reset'];

const MOCK_THREATS: FwmThreat[] = Array.from({ length: 60 }, (_, i) => {
  const sev = SEVERITIES[i % SEVERITIES.length];
  return {
    timestamp: minutesAgoIso(i * 7),
    deviceId: MOCK_DEVICES[i % MOCK_DEVICES.length].id,
    vendor: MOCK_DEVICES[i % MOCK_DEVICES.length].vendor,
    severity: sev,
    threatType: THREAT_TYPES[i % THREAT_TYPES.length],
    srcIp: MOCK_OVERVIEW.topSources[i % MOCK_OVERVIEW.topSources.length].srcIp,
    srcPort: 1024 + (i % 40000),
    dstIp: `10.${i % 4}.0.${10 + (i % 40)}`,
    dstPort: [443, 80, 22, 3389, 53][i % 5],
    protocol: ['tcp', 'udp', 'icmp'][i % 3],
    application: ['web-browsing', 'ssl', 'dns', 'ssh', 'ms-rdp'][i % 5],
    urlCategory: ['malware', 'command-and-control', 'phishing', 'unknown', 'business'][i % 5],
    action: sev === 'critical' || sev === 'high' ? 'block' : ACTIONS[i % ACTIONS.length],
    ruleName: ['deny-inbound-threats', 'allow-web', 'block-c2', 'default-deny'][i % 4],
    threatId: `TID-${10000 + i}`,
    threatName: `${THREAT_TYPES[i % THREAT_TYPES.length]}-signature-${i}`,
    mitreTechnique: MITRE[i % MITRE.length],
    repeatCount: 1 + (i % 12),
  };
});

const MOCK_RULES: Record<string, FwmRule[]> = {
  'fw-1': [
    { id: 'r-1', ruleName: 'allow-dns', seq: 1, source: '10.0.0.0/8', destination: 'any', service: 'dns/53', action: 'allow', hitCount: 82344, unused: false, shadowed: false, shadowedBy: null, permissive: false, duplicate: false },
    { id: 'r-2', ruleName: 'permit-any-any', seq: 2, source: 'any', destination: 'any', service: 'any', action: 'allow', hitCount: 12, unused: false, shadowed: false, shadowedBy: null, permissive: true, duplicate: false },
    { id: 'r-3', ruleName: 'block-c2', seq: 3, source: 'any', destination: 'threat-feed', service: 'any', action: 'deny', hitCount: 4211, unused: false, shadowed: false, shadowedBy: null, permissive: false, duplicate: false },
    { id: 'r-4', ruleName: 'legacy-vpn-allow', seq: 4, source: '192.168.5.0/24', destination: 'any', service: 'ipsec', action: 'allow', hitCount: 0, unused: true, shadowed: false, shadowedBy: null, permissive: false, duplicate: false },
    { id: 'r-5', ruleName: 'shadowed-web', seq: 5, source: '10.0.0.0/8', destination: 'any', service: 'https/443', action: 'allow', hitCount: 0, unused: true, shadowed: true, shadowedBy: 'permit-any-any', permissive: false, duplicate: false },
    { id: 'r-6', ruleName: 'dup-dns', seq: 6, source: '10.0.0.0/8', destination: 'any', service: 'dns/53', action: 'allow', hitCount: 5, unused: false, shadowed: false, shadowedBy: null, permissive: false, duplicate: true },
  ],
};

// =============================================================================
// Functions
// =============================================================================
export async function getFirewallOverview(): Promise<FwmOverviewResponse> {
  if (config.useMock) return MOCK_OVERVIEW;
  return iamClient.get<FwmOverviewResponse>(ENDPOINTS.OVERVIEW);
}

export async function listFirewallDevices(
  params?: FwmDeviceListParams,
): Promise<FwmDeviceListResponse> {
  if (config.useMock) {
    let items = [...MOCK_DEVICES];
    if (params?.vendor) items = items.filter((d) => d.vendor === params.vendor);
    if (params?.status) items = items.filter((d) => d.status === params.status);
    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.mgmtIp.includes(q) ||
          d.vendor.toLowerCase().includes(q) ||
          d.model.toLowerCase().includes(q),
      );
    }
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 50;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<FwmDeviceListResponse>(ENDPOINTS.DEVICES, { params });
}

export async function listFirewallThreats(
  params?: FwmThreatListParams,
): Promise<FwmThreatListResponse> {
  if (config.useMock) {
    let items = [...MOCK_THREATS];
    if (params?.severity) items = items.filter((t) => t.severity === params.severity);
    if (params?.threatType) items = items.filter((t) => t.threatType === params.threatType);
    if (params?.deviceId) items = items.filter((t) => t.deviceId === params.deviceId);
    if (params?.srcIp) items = items.filter((t) => t.srcIp.includes(params.srcIp!));
    if (params?.dstIp) items = items.filter((t) => t.dstIp.includes(params.dstIp!));
    if (params?.mitreTechnique)
      items = items.filter((t) => t.mitreTechnique === params.mitreTechnique);
    const total = items.length;
    const offset = params?.offset ?? 0;
    const limit = params?.limit ?? 100;
    return { items: items.slice(offset, offset + limit), total };
  }
  return iamClient.get<FwmThreatListResponse>(ENDPOINTS.THREATS, { params });
}

export async function getDeviceRules(deviceId: string): Promise<FwmRuleListResponse> {
  if (config.useMock) return { items: MOCK_RULES[deviceId] ?? MOCK_RULES['fw-1'] };
  return iamClient.get<FwmRuleListResponse>(ENDPOINTS.DEVICE_RULES(deviceId));
}
