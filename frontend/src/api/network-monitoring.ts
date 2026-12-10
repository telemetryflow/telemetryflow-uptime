/**
 * Network Monitoring API client — NWM + FWM + OTM modules.
 * All functions use config.useMock branching identical to other API files.
 */

import { collectorClient } from './collector';
import { config } from '@/config';

// ── Types ──────────────────────────────────────────────────────────────────

export type DeviceStatus = 'up' | 'down' | 'degraded' | 'maintenance' | 'unknown';
export type DeviceClass = 'switch' | 'router' | 'firewall' | 'load_balancer' | 'access_point' | 'server' | 'ups' | 'pdu' | 'iot_sensor' | 'industrial_plc';
export type TrapSeverity = 'critical' | 'major' | 'minor' | 'warning' | 'info';
export type TunnelStatus = 'up' | 'down' | 'degraded';
export type OTProtocol = 'modbus' | 'opc-ua' | 'profinet' | 'bacnet' | 'dnp3' | 'iec104' | 'sparkplug' | 'ethernet-ip';
export type AlarmSeverity = 'critical' | 'major' | 'minor' | 'warning' | 'info';

export interface NetworkDevice {
  id: string;
  name: string;
  host: string;
  vendor: string;
  model: string;
  deviceClass: DeviceClass;
  status: DeviceStatus;
  uptime: number;
  osVersion: string;
  snmpVersion: 'v1' | 'v2c' | 'v3';
  site: string;
  tags: string[];
  cpu: number;
  memory: number;
  temperature: number;
  interfaceCount: number;
  interfacesDown: number;
  lastPolled: string;
  organizationId: string;
}

export interface NetworkInterface {
  ifIndex: number;
  name: string;
  alias: string;
  description: string;
  type: string;
  speed: number;
  adminStatus: 'up' | 'down';
  operStatus: 'up' | 'down' | 'testing';
  macAddress: string;
  ipAddress: string;
  bpsIn: number;
  bpsOut: number;
  utilizationPct: number;
  errorRatePct: number;
  discardRatePct: number;
  flapCount: number;
  lastChange: string;
}

export interface NetworkTrap {
  id: string;
  deviceId: string;
  deviceName: string;
  sourceIp: string;
  enterpriseOid: string;
  trapName: string;
  severity: TrapSeverity;
  message: string;
  timestamp: string;
  acknowledged: boolean;
  count: number;
}

export interface FirewallDevice {
  id: string;
  name: string;
  vendor: string;
  model: string;
  status: DeviceStatus;
  sessions: number;
  maxSessions: number;
  cpu: number;
  memory: number;
  threatScore: number;
  blockedThreats24h: number;
  activeTunnels: number;
  haStatus: 'active' | 'passive' | 'standalone';
  lastUpdated: string;
}

export interface FirewallThreat {
  id: string;
  timestamp: string;
  severity: TrapSeverity;
  category: string;
  srcIp: string;
  dstIp: string;
  dstPort: number;
  protocol: string;
  action: 'block' | 'alert' | 'allow';
  mitreTactic: string;
  mitreTechnique: string;
  deviceId: string;
  deviceName: string;
  count: number;
}

export interface FirewallRule {
  id: string;
  name: string;
  action: 'allow' | 'deny' | 'drop';
  srcZone: string;
  dstZone: string;
  srcAddress: string;
  dstAddress: string;
  application: string;
  service: string;
  hitCount: number;
  lastHit: string;
  status: 'active' | 'unused' | 'shadowed' | 'duplicate' | 'overpermissive';
  deviceId: string;
}

export interface VpnTunnel {
  id: string;
  name: string;
  localGateway: string;
  remoteGateway: string;
  peerIp: string;
  protocol: 'ipsec' | 'ssl' | 'wireguard' | 'gre';
  status: TunnelStatus;
  encryptionAlgo: string;
  bytesIn: number;
  bytesOut: number;
  uptimeSeconds: number;
  lastRekey: string;
  deviceId: string;
  deviceName: string;
}

export interface DnsRecord {
  id: string;
  name: string;
  type: 'A' | 'AAAA' | 'CNAME' | 'MX' | 'NS' | 'PTR' | 'TXT' | 'SRV';
  value: string;
  ttl: number;
  zone: string;
  queryCount24h: number;
  avgResponseMs: number;
  p99ResponseMs: number;
  nxdomainRate: number;
  lastSeen: string;
}

export interface FlowTopTalker {
  ip: string;
  hostname: string;
  bytesIn: number;
  bytesOut: number;
  packetsIn: number;
  packetsOut: number;
  flowCount: number;
  application: string;
  asName: string;
}

export interface FlowConversation {
  srcIp: string;
  dstIp: string;
  srcPort: number;
  dstPort: number;
  protocol: string;
  bytes: number;
  packets: number;
  application: string;
  duration: number;
  lastSeen: string;
}

export interface OTAsset {
  id: string;
  name: string;
  vendor: string;
  model: string;
  protocol: OTProtocol;
  firmwareVersion: string;
  ipAddress: string;
  macAddress: string;
  location: string;
  purdueLevel: 0 | 1 | 2 | 3 | 4 | 5;
  status: DeviceStatus;
  lastSeen: string;
  tagCount: number;
}

export interface OTTag {
  id: string;
  deviceId: string;
  deviceName: string;
  name: string;
  address: string;
  dataType: 'bool' | 'int16' | 'int32' | 'float32' | 'float64' | 'string';
  value: string | number | boolean;
  unit: string;
  quality: 'good' | 'bad' | 'uncertain';
  scanRate: number;
  lastUpdate: string;
  alarmEnabled: boolean;
  alarmHigh: number | null;
  alarmLow: number | null;
}

export interface OTDevice {
  id: string;
  name: string;
  vendor: string;
  model: string;
  protocol: OTProtocol;
  ipAddress: string;
  port: number;
  unitId: number;
  status: DeviceStatus;
  purdueLevel: 0 | 1 | 2 | 3 | 4 | 5;
  location: string;
  description: string;
  tagCount: number;
  alarmCount: number;
  lastPolled: string;
}

export interface OTAlarm {
  id: string;
  deviceId: string;
  deviceName: string;
  tagName: string;
  severity: AlarmSeverity;
  message: string;
  value: number;
  threshold: number;
  direction: 'high' | 'low';
  timestamp: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  active: boolean;
}

export interface NetworkOverview {
  totalDevices: number;
  devicesUp: number;
  devicesDown: number;
  devicesDegrade: number;
  totalInterfaces: number;
  interfacesDown: number;
  bandwidthInBps: number;
  bandwidthOutBps: number;
  topSaturatedLinks: Array<{ device: string; iface: string; utilizationPct: number }>;
  topErrorLinks: Array<{ device: string; iface: string; errorRatePct: number }>;
}

// ── Endpoints ──────────────────────────────────────────────────────────────

// Backend alignment (SYNC NOTE — verified): the backend implements only
// @Controller('network-monitoring/inventory') (devices/interfaces inventory) +
// @Controller('network-infrastructure') + @Controller('monitoring/network-map').
// The sub-feature groups below — firewall, VPN, DNS, flows (NetFlow), OT/industrial,
// SNMP traps, and the aggregate overview — have NO backend controller and are
// FRONTEND/MOCK-ONLY FEATURE GAPS. TODO(sync): back these with real controllers, or
// gate them behind a capability flag so they don't appear as live in non-mock mode.
export const NETWORK_ENDPOINTS = {
  OVERVIEW: '/api/v2/network-monitoring/overview', // GAP: no backend aggregate
  DEVICES: '/api/v2/network-monitoring/devices', // real base: network-monitoring/inventory (verify path)
  DEVICE: (id: string) => `/api/v2/network-monitoring/devices/${id}`,
  DEVICE_INTERFACES: (id: string) => `/api/v2/network-monitoring/devices/${id}/interfaces`,
  INTERFACE: (id: string, ifIndex: number) => `/api/v2/network-monitoring/devices/${id}/interfaces/${ifIndex}`,
  TRAPS: '/api/v2/network-monitoring/traps',
  DEVICE_TRAPS: (id: string) => `/api/v2/network-monitoring/devices/${id}/traps`,
  FIREWALL_OVERVIEW: '/api/v2/network-monitoring/firewall/overview',
  FIREWALL_THREATS: '/api/v2/network-monitoring/firewall/threats',
  FIREWALL_RULES: '/api/v2/network-monitoring/firewall/rules',
  VPN_TUNNELS: '/api/v2/network-monitoring/vpn/tunnels',
  DNS_RECORDS: '/api/v2/network-monitoring/dns/records',
  FLOW_TOP_TALKERS: '/api/v2/network-monitoring/flows/top-talkers',
  FLOW_CONVERSATIONS: '/api/v2/network-monitoring/flows/conversations',
  OT_OVERVIEW: '/api/v2/network-monitoring/ot/overview',
  OT_ASSETS: '/api/v2/network-monitoring/ot/assets',
  OT_TAGS: '/api/v2/network-monitoring/ot/tags',
  OT_DEVICES: '/api/v2/network-monitoring/ot/devices',
  OT_ALARMS: '/api/v2/network-monitoring/ot/alarms',
};

// ── Mock data ──────────────────────────────────────────────────────────────

const mockDevices: NetworkDevice[] = [
  { id: 'dev-001', name: 'core-sw-01', host: '10.0.1.1', vendor: 'Cisco', model: 'Catalyst 9300', deviceClass: 'switch', status: 'up', uptime: 8640000, osVersion: 'IOS XE 17.9.3', snmpVersion: 'v3', site: 'DC-Primary', tags: ['core', 'production'], cpu: 12, memory: 34, temperature: 42, interfaceCount: 48, interfacesDown: 3, lastPolled: new Date(Date.now() - 30000).toISOString(), organizationId: 'org-default' },
  { id: 'dev-002', name: 'edge-rtr-01', host: '10.0.0.1', vendor: 'Juniper', model: 'MX204', deviceClass: 'router', status: 'up', uptime: 12960000, osVersion: 'JunOS 22.4R1', snmpVersion: 'v3', site: 'DC-Primary', tags: ['edge', 'bgp'], cpu: 8, memory: 22, temperature: 38, interfaceCount: 12, interfacesDown: 0, lastPolled: new Date(Date.now() - 30000).toISOString(), organizationId: 'org-default' },
  { id: 'dev-003', name: 'fw-01', host: '10.0.0.254', vendor: 'Palo Alto', model: 'PA-5250', deviceClass: 'firewall', status: 'up', uptime: 7200000, osVersion: 'PAN-OS 11.0.2', snmpVersion: 'v3', site: 'DC-Primary', tags: ['perimeter', 'security'], cpu: 45, memory: 60, temperature: 55, interfaceCount: 8, interfacesDown: 0, lastPolled: new Date(Date.now() - 30000).toISOString(), organizationId: 'org-default' },
  { id: 'dev-004', name: 'access-sw-01', host: '10.0.2.1', vendor: 'Arista', model: 'DCS-7050CX3', deviceClass: 'switch', status: 'degraded', uptime: 4320000, osVersion: 'EOS 4.28.3M', snmpVersion: 'v2c', site: 'DC-Secondary', tags: ['access', 'vlan-10'], cpu: 5, memory: 18, temperature: 35, interfaceCount: 32, interfacesDown: 5, lastPolled: new Date(Date.now() - 30000).toISOString(), organizationId: 'org-default' },
  { id: 'dev-005', name: 'lb-01', host: '10.0.3.1', vendor: 'F5', model: 'BIG-IP 2000', deviceClass: 'load_balancer', status: 'up', uptime: 2592000, osVersion: 'TMOS 16.1.4', snmpVersion: 'v3', site: 'DC-Primary', tags: ['lb', 'production'], cpu: 30, memory: 55, temperature: 48, interfaceCount: 4, interfacesDown: 0, lastPolled: new Date(Date.now() - 30000).toISOString(), organizationId: 'org-default' },
  { id: 'dev-006', name: 'core-sw-02', host: '10.0.1.2', vendor: 'Cisco', model: 'Catalyst 9300', deviceClass: 'switch', status: 'down', uptime: 0, osVersion: 'IOS XE 17.9.3', snmpVersion: 'v3', site: 'DC-Secondary', tags: ['core', 'standby'], cpu: 0, memory: 0, temperature: 0, interfaceCount: 48, interfacesDown: 48, lastPolled: new Date(Date.now() - 300000).toISOString(), organizationId: 'org-default' },
];

const mockInterfaces: NetworkInterface[] = [
  { ifIndex: 1, name: 'GigabitEthernet0/0', alias: 'Uplink to Core', description: 'Primary uplink', type: 'ethernetCsmacd', speed: 1000000000, adminStatus: 'up', operStatus: 'up', macAddress: 'aa:bb:cc:dd:ee:01', ipAddress: '10.0.1.1', bpsIn: 45000000, bpsOut: 32000000, utilizationPct: 4.5, errorRatePct: 0, discardRatePct: 0, flapCount: 0, lastChange: new Date(Date.now() - 86400000).toISOString() },
  { ifIndex: 2, name: 'GigabitEthernet0/1', alias: 'Server Farm Link', description: 'To server rack A', type: 'ethernetCsmacd', speed: 10000000000, adminStatus: 'up', operStatus: 'up', macAddress: 'aa:bb:cc:dd:ee:02', ipAddress: '', bpsIn: 850000000, bpsOut: 720000000, utilizationPct: 85, errorRatePct: 0.02, discardRatePct: 0, flapCount: 0, lastChange: new Date(Date.now() - 3600000).toISOString() },
  { ifIndex: 3, name: 'GigabitEthernet0/2', alias: 'MGMT', description: 'Management interface', type: 'ethernetCsmacd', speed: 1000000000, adminStatus: 'up', operStatus: 'up', macAddress: 'aa:bb:cc:dd:ee:03', ipAddress: '192.168.1.1', bpsIn: 1000, bpsOut: 500, utilizationPct: 0, errorRatePct: 0, discardRatePct: 0, flapCount: 0, lastChange: new Date(Date.now() - 172800000).toISOString() },
  { ifIndex: 4, name: 'GigabitEthernet0/3', alias: 'WAN Backup', description: 'Secondary WAN link', type: 'ethernetCsmacd', speed: 1000000000, adminStatus: 'up', operStatus: 'down', macAddress: 'aa:bb:cc:dd:ee:04', ipAddress: '', bpsIn: 0, bpsOut: 0, utilizationPct: 0, errorRatePct: 0, discardRatePct: 0, flapCount: 3, lastChange: new Date(Date.now() - 7200000).toISOString() },
];

const mockTraps: NetworkTrap[] = [
  { id: 'trap-001', deviceId: 'dev-004', deviceName: 'access-sw-01', sourceIp: '10.0.2.1', enterpriseOid: '1.3.6.1.4.1.9.9.23', trapName: 'cdpInterfaceDown', severity: 'major', message: 'Interface GigabitEthernet0/5 link down', timestamp: new Date(Date.now() - 300000).toISOString(), acknowledged: false, count: 1 },
  { id: 'trap-002', deviceId: 'dev-001', deviceName: 'core-sw-01', sourceIp: '10.0.1.1', enterpriseOid: '1.3.6.1.6.3.1.1.5.3', trapName: 'linkDown', severity: 'critical', message: 'Port-Channel1 link down — core redundancy lost', timestamp: new Date(Date.now() - 600000).toISOString(), acknowledged: false, count: 1 },
  { id: 'trap-003', deviceId: 'dev-003', deviceName: 'fw-01', sourceIp: '10.0.0.254', enterpriseOid: '1.3.6.1.4.1.25461.2.1', trapName: 'panTrafficThreshold', severity: 'warning', message: 'Session table 85% full (680000/800000)', timestamp: new Date(Date.now() - 900000).toISOString(), acknowledged: true, count: 3 },
  { id: 'trap-004', deviceId: 'dev-002', deviceName: 'edge-rtr-01', sourceIp: '10.0.0.1', enterpriseOid: '1.3.6.1.4.1.2636.5.1.1.2.2', trapName: 'jnxBgpPeerDown', severity: 'critical', message: 'BGP peer 203.0.113.1 (AS64512) session down', timestamp: new Date(Date.now() - 1800000).toISOString(), acknowledged: false, count: 1 },
  { id: 'trap-005', deviceId: 'dev-005', deviceName: 'lb-01', sourceIp: '10.0.3.1', enterpriseOid: '1.3.6.1.4.1.3375.2.1', trapName: 'bigipPoolMemberDown', severity: 'major', message: 'Pool member /Common/web_pool 10.0.10.22:443 down', timestamp: new Date(Date.now() - 2700000).toISOString(), acknowledged: false, count: 2 },
];

const mockFirewallDevices: FirewallDevice[] = [
  { id: 'fw-001', name: 'PA-Edge-01', vendor: 'Palo Alto', model: 'PA-5250', status: 'up', sessions: 680000, maxSessions: 800000, cpu: 45, memory: 60, threatScore: 72, blockedThreats24h: 1847, activeTunnels: 28, haStatus: 'active', lastUpdated: new Date(Date.now() - 30000).toISOString() },
  { id: 'fw-002', name: 'PA-Edge-02', vendor: 'Palo Alto', model: 'PA-5250', status: 'up', sessions: 12000, maxSessions: 800000, cpu: 5, memory: 20, threatScore: 0, blockedThreats24h: 0, activeTunnels: 0, haStatus: 'passive', lastUpdated: new Date(Date.now() - 30000).toISOString() },
  { id: 'fw-003', name: 'FGT-Branch-01', vendor: 'Fortinet', model: 'FortiGate 600F', status: 'up', sessions: 45000, maxSessions: 2000000, cpu: 22, memory: 38, threatScore: 30, blockedThreats24h: 234, activeTunnels: 5, haStatus: 'standalone', lastUpdated: new Date(Date.now() - 60000).toISOString() },
];

const mockFirewallThreats: FirewallThreat[] = [
  { id: 'thr-001', timestamp: new Date(Date.now() - 60000).toISOString(), severity: 'critical', category: 'exploit', srcIp: '185.220.101.45', dstIp: '10.0.10.22', dstPort: 443, protocol: 'tcp', action: 'block', mitreTactic: 'Initial Access', mitreTechnique: 'T1190 - Exploit Public-Facing Application', deviceId: 'fw-001', deviceName: 'PA-Edge-01', count: 12 },
  { id: 'thr-002', timestamp: new Date(Date.now() - 120000).toISOString(), severity: 'major', category: 'malware', srcIp: '10.0.50.33', dstIp: '91.108.4.1', dstPort: 443, protocol: 'tcp', action: 'block', mitreTactic: 'Command and Control', mitreTechnique: 'T1071 - Application Layer Protocol', deviceId: 'fw-001', deviceName: 'PA-Edge-01', count: 1 },
  { id: 'thr-003', timestamp: new Date(Date.now() - 300000).toISOString(), severity: 'warning', category: 'scan', srcIp: '203.0.113.99', dstIp: '10.0.0.0/24', dstPort: 22, protocol: 'tcp', action: 'block', mitreTactic: 'Discovery', mitreTechnique: 'T1046 - Network Service Scanning', deviceId: 'fw-001', deviceName: 'PA-Edge-01', count: 4891 },
  { id: 'thr-004', timestamp: new Date(Date.now() - 600000).toISOString(), severity: 'major', category: 'vulnerability', srcIp: '198.51.100.7', dstIp: '10.0.10.80', dstPort: 8080, protocol: 'tcp', action: 'alert', mitreTactic: 'Credential Access', mitreTechnique: 'T1110 - Brute Force', deviceId: 'fw-003', deviceName: 'FGT-Branch-01', count: 387 },
];

const mockFirewallRules: FirewallRule[] = [
  { id: 'rule-001', name: 'Allow-Web-Inbound', action: 'allow', srcZone: 'untrust', dstZone: 'dmz', srcAddress: 'any', dstAddress: '10.0.10.0/24', application: 'ssl,web-browsing', service: 'application-default', hitCount: 1483920, lastHit: new Date(Date.now() - 5000).toISOString(), status: 'active', deviceId: 'fw-001' },
  { id: 'rule-002', name: 'Block-All-Untrust', action: 'deny', srcZone: 'untrust', dstZone: 'trust', srcAddress: 'any', dstAddress: 'any', application: 'any', service: 'any', hitCount: 29841, lastHit: new Date(Date.now() - 10000).toISOString(), status: 'active', deviceId: 'fw-001' },
  { id: 'rule-003', name: 'Legacy-FTP-Allow', action: 'allow', srcZone: 'trust', dstZone: 'dmz', srcAddress: '10.0.1.0/24', dstAddress: '10.0.10.5', application: 'ftp', service: 'application-default', hitCount: 0, lastHit: '', status: 'unused', deviceId: 'fw-001' },
  { id: 'rule-004', name: 'Dev-Allow-Any', action: 'allow', srcZone: 'trust', dstZone: 'untrust', srcAddress: '10.0.99.0/24', dstAddress: 'any', application: 'any', service: 'any', hitCount: 45231, lastHit: new Date(Date.now() - 30000).toISOString(), status: 'overpermissive', deviceId: 'fw-001' },
  { id: 'rule-005', name: 'Allow-DNS-Outbound', action: 'allow', srcZone: 'trust', dstZone: 'untrust', srcAddress: 'any', dstAddress: 'any', application: 'dns', service: 'application-default', hitCount: 392810, lastHit: new Date(Date.now() - 1000).toISOString(), status: 'active', deviceId: 'fw-001' },
];

const mockVpnTunnels: VpnTunnel[] = [
  { id: 'vpn-001', name: 'HQ-to-Branch-NY', localGateway: '203.0.113.10', remoteGateway: '198.51.100.20', peerIp: '198.51.100.20', protocol: 'ipsec', status: 'up', encryptionAlgo: 'AES-256-GCM', bytesIn: 14234567890, bytesOut: 8923456789, uptimeSeconds: 864000, lastRekey: new Date(Date.now() - 3600000).toISOString(), deviceId: 'fw-001', deviceName: 'PA-Edge-01' },
  { id: 'vpn-002', name: 'HQ-to-Branch-LA', localGateway: '203.0.113.10', remoteGateway: '198.51.100.30', peerIp: '198.51.100.30', protocol: 'ipsec', status: 'up', encryptionAlgo: 'AES-256-GCM', bytesIn: 9123456789, bytesOut: 5234567890, uptimeSeconds: 1728000, lastRekey: new Date(Date.now() - 7200000).toISOString(), deviceId: 'fw-001', deviceName: 'PA-Edge-01' },
  { id: 'vpn-003', name: 'HQ-to-AWS-VPC', localGateway: '203.0.113.10', remoteGateway: '52.90.10.15', peerIp: '52.90.10.15', protocol: 'ipsec', status: 'up', encryptionAlgo: 'AES-256-GCM', bytesIn: 45234567890, bytesOut: 23456789012, uptimeSeconds: 3456000, lastRekey: new Date(Date.now() - 1800000).toISOString(), deviceId: 'fw-001', deviceName: 'PA-Edge-01' },
  { id: 'vpn-004', name: 'Branch-DR-Tunnel', localGateway: '203.0.113.10', remoteGateway: '198.51.100.50', peerIp: '198.51.100.50', protocol: 'ipsec', status: 'down', encryptionAlgo: 'AES-128-GCM', bytesIn: 0, bytesOut: 0, uptimeSeconds: 0, lastRekey: new Date(Date.now() - 86400000).toISOString(), deviceId: 'fw-001', deviceName: 'PA-Edge-01' },
  { id: 'vpn-005', name: 'SSL-VPN-RemoteAccess', localGateway: '203.0.113.10', remoteGateway: 'dynamic', peerIp: 'dynamic', protocol: 'ssl', status: 'up', encryptionAlgo: 'TLS 1.3', bytesIn: 3456789012, bytesOut: 1234567890, uptimeSeconds: 86400, lastRekey: new Date(Date.now() - 900000).toISOString(), deviceId: 'fw-001', deviceName: 'PA-Edge-01' },
];

const mockDnsRecords: DnsRecord[] = [
  { id: 'dns-001', name: 'api.internal.example.com', type: 'A', value: '10.0.10.22', ttl: 300, zone: 'internal.example.com', queryCount24h: 284920, avgResponseMs: 0.8, p99ResponseMs: 2.1, nxdomainRate: 0, lastSeen: new Date(Date.now() - 5000).toISOString() },
  { id: 'dns-002', name: 'db.internal.example.com', type: 'A', value: '10.0.20.10', ttl: 300, zone: 'internal.example.com', queryCount24h: 149230, avgResponseMs: 0.6, p99ResponseMs: 1.8, nxdomainRate: 0, lastSeen: new Date(Date.now() - 5000).toISOString() },
  { id: 'dns-003', name: 'mail.example.com', type: 'MX', value: '10 smtp.example.com', ttl: 3600, zone: 'example.com', queryCount24h: 8420, avgResponseMs: 1.2, p99ResponseMs: 3.5, nxdomainRate: 0, lastSeen: new Date(Date.now() - 10000).toISOString() },
  { id: 'dns-004', name: 'cdn.example.com', type: 'CNAME', value: 'example.cdn.cloudflare.com', ttl: 60, zone: 'example.com', queryCount24h: 392840, avgResponseMs: 1.5, p99ResponseMs: 4.2, nxdomainRate: 0.001, lastSeen: new Date(Date.now() - 2000).toISOString() },
  { id: 'dns-005', name: '_dmarc.example.com', type: 'TXT', value: 'v=DMARC1; p=reject; rua=mailto:dmarc@example.com', ttl: 3600, zone: 'example.com', queryCount24h: 120, avgResponseMs: 0.9, p99ResponseMs: 2.0, nxdomainRate: 0, lastSeen: new Date(Date.now() - 60000).toISOString() },
];

const mockTopTalkers: FlowTopTalker[] = [
  { ip: '10.0.10.22', hostname: 'api-server-01', bytesIn: 45234567890, bytesOut: 23456789012, packetsIn: 45234567, packetsOut: 23456789, flowCount: 1847230, application: 'https', asName: 'Internal' },
  { ip: '10.0.20.10', hostname: 'db-primary-01', bytesIn: 23456789012, bytesOut: 45678901234, packetsIn: 23456789, packetsOut: 45678901, flowCount: 923847, application: 'postgresql', asName: 'Internal' },
  { ip: '52.90.10.15', hostname: 'aws-vpc-gateway', bytesIn: 15234567890, bytesOut: 12345678901, packetsIn: 15234567, packetsOut: 12345678, flowCount: 384920, application: 'ipsec', asName: 'Amazon AWS' },
  { ip: '203.0.113.99', hostname: 'unknown', bytesIn: 12345678, bytesOut: 98765, packetsIn: 4891234, packetsOut: 3842, flowCount: 4891, application: 'tcp', asName: 'Unknown ISP' },
  { ip: '10.0.50.10', hostname: 'monitoring-server', bytesIn: 8923456789, bytesOut: 3456789012, packetsIn: 8923456, packetsOut: 3456789, flowCount: 284920, application: 'snmp', asName: 'Internal' },
];

const mockConversations: FlowConversation[] = [
  { srcIp: '10.0.50.10', dstIp: '10.0.1.1', srcPort: 49234, dstPort: 161, protocol: 'udp', bytes: 45678, packets: 923, application: 'snmp', duration: 30, lastSeen: new Date(Date.now() - 10000).toISOString() },
  { srcIp: '10.0.10.22', dstIp: '10.0.20.10', srcPort: 52341, dstPort: 5432, protocol: 'tcp', bytes: 2345678901, packets: 2345678, application: 'postgresql', duration: 86400, lastSeen: new Date(Date.now() - 1000).toISOString() },
  { srcIp: '10.0.10.33', dstIp: '52.90.10.15', srcPort: 45123, dstPort: 443, protocol: 'tcp', bytes: 567890123, packets: 567890, application: 'https', duration: 3600, lastSeen: new Date(Date.now() - 5000).toISOString() },
  { srcIp: '185.220.101.45', dstIp: '10.0.10.22', srcPort: 39221, dstPort: 443, protocol: 'tcp', bytes: 12345, packets: 87, application: 'https', duration: 2, lastSeen: new Date(Date.now() - 60000).toISOString() },
];

const mockOTAssets: OTAsset[] = [
  { id: 'ot-asset-001', name: 'PLC-Line1', vendor: 'Siemens', model: 'S7-1500', protocol: 'profinet', firmwareVersion: 'V2.9.2', ipAddress: '192.168.10.10', macAddress: '00:1B:44:11:3A:B7', location: 'Production Floor - Line 1', purdueLevel: 1, status: 'up', lastSeen: new Date(Date.now() - 5000).toISOString(), tagCount: 245 },
  { id: 'ot-asset-002', name: 'SCADA-HMI-01', vendor: 'Wonderware', model: 'InTouch 2020', protocol: 'opc-ua', firmwareVersion: '20.1.100', ipAddress: '192.168.20.5', macAddress: '00:1B:44:22:4B:C8', location: 'Control Room', purdueLevel: 2, status: 'up', lastSeen: new Date(Date.now() - 5000).toISOString(), tagCount: 1248 },
  { id: 'ot-asset-003', name: 'RTU-WaterPump-01', vendor: 'ABB', model: 'RTU560', protocol: 'iec104', firmwareVersion: '3.5.2', ipAddress: '192.168.10.20', macAddress: '00:1B:44:33:5C:D9', location: 'Pump Station A', purdueLevel: 1, status: 'up', lastSeen: new Date(Date.now() - 10000).toISOString(), tagCount: 48 },
  { id: 'ot-asset-004', name: 'Motor-Drive-02', vendor: 'Modicon', model: 'M340', protocol: 'modbus', firmwareVersion: '3.10', ipAddress: '192.168.10.30', macAddress: '00:1B:44:44:6D:EA', location: 'Production Floor - Line 2', purdueLevel: 1, status: 'degraded', lastSeen: new Date(Date.now() - 30000).toISOString(), tagCount: 32 },
  { id: 'ot-asset-005', name: 'BACnet-HVAC-01', vendor: 'Honeywell', model: 'WEBs-AX', protocol: 'bacnet', firmwareVersion: '3.8.111', ipAddress: '192.168.30.10', macAddress: '00:1B:44:55:7E:FB', location: 'Building Automation', purdueLevel: 2, status: 'up', lastSeen: new Date(Date.now() - 15000).toISOString(), tagCount: 312 },
];

const mockOTTags: OTTag[] = [
  { id: 'tag-001', deviceId: 'ot-asset-001', deviceName: 'PLC-Line1', name: 'DB1.SpindleSpeed', address: 'DB1,REAL0', dataType: 'float32', value: 1450.5, unit: 'RPM', quality: 'good', scanRate: 1000, lastUpdate: new Date(Date.now() - 1000).toISOString(), alarmEnabled: true, alarmHigh: 1800, alarmLow: 500 },
  { id: 'tag-002', deviceId: 'ot-asset-001', deviceName: 'PLC-Line1', name: 'DB1.Temperature', address: 'DB1,REAL4', dataType: 'float32', value: 78.3, unit: '°C', quality: 'good', scanRate: 1000, lastUpdate: new Date(Date.now() - 1000).toISOString(), alarmEnabled: true, alarmHigh: 90, alarmLow: 10 },
  { id: 'tag-003', deviceId: 'ot-asset-001', deviceName: 'PLC-Line1', name: 'DB1.EmergencyStop', address: 'DB1,BOOL8.0', dataType: 'bool', value: false, unit: '', quality: 'good', scanRate: 100, lastUpdate: new Date(Date.now() - 100).toISOString(), alarmEnabled: true, alarmHigh: null, alarmLow: null },
  { id: 'tag-004', deviceId: 'ot-asset-003', deviceName: 'RTU-WaterPump-01', name: 'Pump1.FlowRate', address: '40001', dataType: 'int32', value: 2345, unit: 'L/min', quality: 'good', scanRate: 5000, lastUpdate: new Date(Date.now() - 5000).toISOString(), alarmEnabled: true, alarmHigh: 3000, alarmLow: 100 },
  { id: 'tag-005', deviceId: 'ot-asset-004', deviceName: 'Motor-Drive-02', name: 'Drive.OutputCurrent', address: '30001', dataType: 'float32', value: 48.7, unit: 'A', quality: 'uncertain', scanRate: 2000, lastUpdate: new Date(Date.now() - 30000).toISOString(), alarmEnabled: true, alarmHigh: 60, alarmLow: 0 },
];

const mockOTDevices: OTDevice[] = [
  { id: 'ot-dev-001', name: 'PLC-Line1', vendor: 'Siemens', model: 'S7-1500', protocol: 'profinet', ipAddress: '192.168.10.10', port: 102, unitId: 0, status: 'up', purdueLevel: 1, location: 'Production Floor - Line 1', description: 'Main PLC for production line 1', tagCount: 245, alarmCount: 0, lastPolled: new Date(Date.now() - 1000).toISOString() },
  { id: 'ot-dev-002', name: 'RTU-WaterPump-01', vendor: 'ABB', model: 'RTU560', protocol: 'iec104', ipAddress: '192.168.10.20', port: 2404, unitId: 0, status: 'up', purdueLevel: 1, location: 'Pump Station A', description: 'RTU for water pump station monitoring', tagCount: 48, alarmCount: 0, lastPolled: new Date(Date.now() - 5000).toISOString() },
  { id: 'ot-dev-003', name: 'Motor-Drive-02', vendor: 'Modicon', model: 'M340', protocol: 'modbus', ipAddress: '192.168.10.30', port: 502, unitId: 1, status: 'degraded', purdueLevel: 1, location: 'Production Floor - Line 2', description: 'Motor drive controller — intermittent comms', tagCount: 32, alarmCount: 2, lastPolled: new Date(Date.now() - 30000).toISOString() },
  { id: 'ot-dev-004', name: 'BACnet-HVAC-01', vendor: 'Honeywell', model: 'WEBs-AX', protocol: 'bacnet', ipAddress: '192.168.30.10', port: 47808, unitId: 0, status: 'up', purdueLevel: 2, location: 'Building Automation', description: 'BACnet controller for HVAC systems', tagCount: 312, alarmCount: 1, lastPolled: new Date(Date.now() - 15000).toISOString() },
];

const mockOTAlarms: OTAlarm[] = [
  { id: 'alarm-001', deviceId: 'ot-dev-003', deviceName: 'Motor-Drive-02', tagName: 'Drive.OutputCurrent', severity: 'major', message: 'Output current approaching limit: 48.7A / 60A max', value: 48.7, threshold: 45, direction: 'high', timestamp: new Date(Date.now() - 120000).toISOString(), acknowledgedAt: null, acknowledgedBy: null, active: true },
  { id: 'alarm-002', deviceId: 'ot-dev-004', deviceName: 'BACnet-HVAC-01', tagName: 'Zone3.Temperature', severity: 'warning', message: 'Zone 3 temperature high: 28.5°C (threshold: 26°C)', value: 28.5, threshold: 26, direction: 'high', timestamp: new Date(Date.now() - 600000).toISOString(), acknowledgedAt: new Date(Date.now() - 300000).toISOString(), acknowledgedBy: 'operator@example.com', active: true },
  { id: 'alarm-003', deviceId: 'ot-dev-001', deviceName: 'PLC-Line1', tagName: 'DB1.SpindleSpeed', severity: 'info', message: 'Spindle speed deviation: 1450.5 RPM (nominal: 1500 RPM)', value: 1450.5, threshold: 1400, direction: 'low', timestamp: new Date(Date.now() - 1800000).toISOString(), acknowledgedAt: new Date(Date.now() - 1700000).toISOString(), acknowledgedBy: 'engineer@example.com', active: false },
];

// ── API functions ──────────────────────────────────────────────────────────

export async function getOverview(): Promise<NetworkOverview> {
  if (config.useMock) {
    return {
      totalDevices: mockDevices.length,
      devicesUp: mockDevices.filter((d) => d.status === 'up').length,
      devicesDown: mockDevices.filter((d) => d.status === 'down').length,
      devicesDegrade: mockDevices.filter((d) => d.status === 'degraded').length,
      totalInterfaces: mockInterfaces.length,
      interfacesDown: mockInterfaces.filter((i) => i.operStatus === 'down').length,
      bandwidthInBps: 895000000,
      bandwidthOutBps: 752000000,
      topSaturatedLinks: [
        { device: 'core-sw-01', iface: 'GigabitEthernet0/1', utilizationPct: 85 },
        { device: 'edge-rtr-01', iface: 'ae0', utilizationPct: 72 },
        { device: 'lb-01', iface: 'tmm0', utilizationPct: 60 },
      ],
      topErrorLinks: [
        { device: 'access-sw-01', iface: 'GigabitEthernet0/24', errorRatePct: 0.85 },
        { device: 'core-sw-01', iface: 'GigabitEthernet0/1', errorRatePct: 0.02 },
      ],
    };
  }
  const res = await collectorClient.get<NetworkOverview>(NETWORK_ENDPOINTS.OVERVIEW);
  return res.data;
}

export async function getDevices(): Promise<NetworkDevice[]> {
  if (config.useMock) return mockDevices;
  const res = await collectorClient.get<NetworkDevice[]>(NETWORK_ENDPOINTS.DEVICES);
  return res.data;
}

export async function getDevice(id: string): Promise<NetworkDevice> {
  if (config.useMock) return mockDevices.find((d) => d.id === id) ?? mockDevices[0];
  const res = await collectorClient.get<NetworkDevice>(NETWORK_ENDPOINTS.DEVICE(id));
  return res.data;
}

export async function getInterfaces(deviceId: string): Promise<NetworkInterface[]> {
  if (config.useMock) return mockInterfaces;
  const res = await collectorClient.get<NetworkInterface[]>(NETWORK_ENDPOINTS.DEVICE_INTERFACES(deviceId));
  return res.data;
}

export async function getInterface(deviceId: string, ifIndex: number): Promise<NetworkInterface> {
  if (config.useMock) return mockInterfaces.find((i) => i.ifIndex === ifIndex) ?? mockInterfaces[0];
  const res = await collectorClient.get<NetworkInterface>(NETWORK_ENDPOINTS.INTERFACE(deviceId, ifIndex));
  return res.data;
}

export async function getTraps(): Promise<NetworkTrap[]> {
  if (config.useMock) return mockTraps;
  const res = await collectorClient.get<NetworkTrap[]>(NETWORK_ENDPOINTS.TRAPS);
  return res.data;
}

export async function getFirewallOverview(): Promise<FirewallDevice[]> {
  if (config.useMock) return mockFirewallDevices;
  const res = await collectorClient.get<FirewallDevice[]>(NETWORK_ENDPOINTS.FIREWALL_OVERVIEW);
  return res.data;
}

export async function getFirewallThreats(): Promise<FirewallThreat[]> {
  if (config.useMock) return mockFirewallThreats;
  const res = await collectorClient.get<FirewallThreat[]>(NETWORK_ENDPOINTS.FIREWALL_THREATS);
  return res.data;
}

export async function getFirewallRules(): Promise<FirewallRule[]> {
  if (config.useMock) return mockFirewallRules;
  const res = await collectorClient.get<FirewallRule[]>(NETWORK_ENDPOINTS.FIREWALL_RULES);
  return res.data;
}

export async function getVpnTunnels(): Promise<VpnTunnel[]> {
  if (config.useMock) return mockVpnTunnels;
  const res = await collectorClient.get<VpnTunnel[]>(NETWORK_ENDPOINTS.VPN_TUNNELS);
  return res.data;
}

export async function getDnsRecords(): Promise<DnsRecord[]> {
  if (config.useMock) return mockDnsRecords;
  const res = await collectorClient.get<DnsRecord[]>(NETWORK_ENDPOINTS.DNS_RECORDS);
  return res.data;
}

export async function getTopTalkers(): Promise<FlowTopTalker[]> {
  if (config.useMock) return mockTopTalkers;
  const res = await collectorClient.get<FlowTopTalker[]>(NETWORK_ENDPOINTS.FLOW_TOP_TALKERS);
  return res.data;
}

export async function getConversations(): Promise<FlowConversation[]> {
  if (config.useMock) return mockConversations;
  const res = await collectorClient.get<FlowConversation[]>(NETWORK_ENDPOINTS.FLOW_CONVERSATIONS);
  return res.data;
}

export async function getOTOverview() {
  if (config.useMock) {
    return {
      totalAssets: mockOTAssets.length,
      assetsUp: mockOTAssets.filter((a) => a.status === 'up').length,
      assetsDown: mockOTAssets.filter((a) => a.status === 'down').length,
      assetsDegrade: mockOTAssets.filter((a) => a.status === 'degraded').length,
      activeAlarms: mockOTAlarms.filter((a) => a.active).length,
      totalTags: mockOTTags.length,
      protocols: ['modbus', 'opc-ua', 'profinet', 'bacnet', 'iec104'],
    };
  }
  const res = await collectorClient.get(NETWORK_ENDPOINTS.OT_OVERVIEW);
  return res.data;
}

export async function getOTAssets(): Promise<OTAsset[]> {
  if (config.useMock) return mockOTAssets;
  const res = await collectorClient.get<OTAsset[]>(NETWORK_ENDPOINTS.OT_ASSETS);
  return res.data;
}

export async function getOTTags(): Promise<OTTag[]> {
  if (config.useMock) return mockOTTags;
  const res = await collectorClient.get<OTTag[]>(NETWORK_ENDPOINTS.OT_TAGS);
  return res.data;
}

export async function getOTDevices(): Promise<OTDevice[]> {
  if (config.useMock) return mockOTDevices;
  const res = await collectorClient.get<OTDevice[]>(NETWORK_ENDPOINTS.OT_DEVICES);
  return res.data;
}

export async function getOTAlarms(): Promise<OTAlarm[]> {
  if (config.useMock) return mockOTAlarms;
  const res = await collectorClient.get<OTAlarm[]>(NETWORK_ENDPOINTS.OT_ALARMS);
  return res.data;
}
