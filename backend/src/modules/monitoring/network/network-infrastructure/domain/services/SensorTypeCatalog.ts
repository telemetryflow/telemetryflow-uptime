/**
 * Static sensor-type catalog (Requirement 6 — Sensor Library).
 *
 * Pure, read-only reference data describing every pre-built sensor type: its
 * required protocol, category, unit, default thresholds and supported vendors.
 * This is intentionally a domain constant (no framework deps) so it can be
 * consumed by the query handler and, later, by the agent for validation.
 */

export type SensorCategory =
  | 'compute'
  | 'network'
  | 'storage'
  | 'environmental'
  | 'application'
  | 'security';

export type SensorProtocol =
  | 'snmp_v1'
  | 'snmp_v2c'
  | 'snmp_v3'
  | 'wmi'
  | 'ssh'
  | 'icmp'
  | 'http'
  | 'tcp_port'
  | 'custom_script';

export interface SensorDefaultThresholds {
  warning?: number;
  error?: number;
  direction?: 'above' | 'below';
}

export interface SensorTypeDefinition {
  key: string;
  name: string;
  category: SensorCategory;
  protocol: SensorProtocol;
  unit: string;
  defaultThresholds?: SensorDefaultThresholds;
  vendors: string[];
}

const ANY_VENDOR = ['*'];

/**
 * The pre-built sensor library. 50+ entries covering all six categories.
 */
export const SENSOR_TYPE_CATALOG: readonly SensorTypeDefinition[] = [
  // ── application ────────────────────────────────────────────────────────────
  { key: 'ping', name: 'Ping', category: 'application', protocol: 'icmp', unit: 'ms', defaultThresholds: { warning: 100, error: 500, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'packet_loss', name: 'Packet Loss', category: 'application', protocol: 'icmp', unit: '%', defaultThresholds: { warning: 1, error: 5, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'jitter', name: 'Jitter', category: 'application', protocol: 'icmp', unit: 'ms', defaultThresholds: { warning: 30, error: 60, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'voip_mos', name: 'VoIP MOS', category: 'application', protocol: 'icmp', unit: 'score', defaultThresholds: { warning: 3.5, error: 3.0, direction: 'below' }, vendors: ANY_VENDOR },
  { key: 'tcp_port', name: 'TCP Port', category: 'application', protocol: 'tcp_port', unit: 'ms', defaultThresholds: { warning: 200, error: 1000, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'http', name: 'HTTP', category: 'application', protocol: 'http', unit: 'ms', defaultThresholds: { warning: 800, error: 2000, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'https', name: 'HTTPS', category: 'application', protocol: 'http', unit: 'ms', defaultThresholds: { warning: 800, error: 2000, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'dns', name: 'DNS', category: 'application', protocol: 'tcp_port', unit: 'ms', defaultThresholds: { warning: 200, error: 1000, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'wmi_service', name: 'WMI Service', category: 'application', protocol: 'wmi', unit: 'state', vendors: ['Microsoft'] },
  { key: 'wmi_process', name: 'WMI Process', category: 'application', protocol: 'wmi', unit: 'count', vendors: ['Microsoft'] },
  { key: 'top_processes', name: 'Top Processes', category: 'application', protocol: 'ssh', unit: '%', vendors: ANY_VENDOR },
  { key: 'ssh_command', name: 'SSH Command Output', category: 'application', protocol: 'ssh', unit: 'value', vendors: ANY_VENDOR },
  { key: 'event_log', name: 'Event Log (Windows)', category: 'application', protocol: 'wmi', unit: 'count', vendors: ['Microsoft'] },
  { key: 'syslog', name: 'Syslog', category: 'application', protocol: 'snmp_v2c', unit: 'count', vendors: ANY_VENDOR },
  { key: 'snmp_trap', name: 'SNMP Trap', category: 'application', protocol: 'snmp_v2c', unit: 'count', vendors: ANY_VENDOR },

  // ── compute ────────────────────────────────────────────────────────────────
  { key: 'snmp_cpu_load', name: 'SNMP CPU Load', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 80, error: 95, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'snmp_memory_usage', name: 'SNMP Memory Usage', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 85, error: 95, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'wmi_cpu', name: 'WMI CPU', category: 'compute', protocol: 'wmi', unit: '%', defaultThresholds: { warning: 80, error: 95, direction: 'above' }, vendors: ['Microsoft'] },
  { key: 'wmi_memory', name: 'WMI Memory', category: 'compute', protocol: 'wmi', unit: '%', defaultThresholds: { warning: 85, error: 95, direction: 'above' }, vendors: ['Microsoft'] },
  { key: 'cisco_cpu', name: 'Cisco CPU', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 80, error: 95, direction: 'above' }, vendors: ['Cisco'] },
  { key: 'cisco_memory', name: 'Cisco Memory', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 85, error: 95, direction: 'above' }, vendors: ['Cisco'] },
  { key: 'juniper_cpu', name: 'Juniper CPU', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 80, error: 95, direction: 'above' }, vendors: ['Juniper'] },
  { key: 'hp_procurve_cpu', name: 'HP ProCurve CPU', category: 'compute', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 80, error: 95, direction: 'above' }, vendors: ['HP', 'HPE/Aruba'] },

  // ── storage ────────────────────────────────────────────────────────────────
  { key: 'snmp_disk_usage', name: 'SNMP Disk Usage', category: 'storage', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 85, error: 95, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'wmi_disk', name: 'WMI Disk', category: 'storage', protocol: 'wmi', unit: '%', defaultThresholds: { warning: 85, error: 95, direction: 'above' }, vendors: ['Microsoft'] },
  { key: 'file_size', name: 'File Size', category: 'storage', protocol: 'ssh', unit: 'bytes', vendors: ANY_VENDOR },
  { key: 'folder_size', name: 'Folder Size', category: 'storage', protocol: 'ssh', unit: 'bytes', vendors: ANY_VENDOR },

  // ── network ────────────────────────────────────────────────────────────────
  { key: 'snmp_interface_traffic_in', name: 'SNMP Interface Traffic (in)', category: 'network', protocol: 'snmp_v2c', unit: 'bps', vendors: ANY_VENDOR },
  { key: 'snmp_interface_traffic_out', name: 'SNMP Interface Traffic (out)', category: 'network', protocol: 'snmp_v2c', unit: 'bps', vendors: ANY_VENDOR },
  { key: 'snmp_interface_errors', name: 'SNMP Interface Errors', category: 'network', protocol: 'snmp_v2c', unit: 'count', defaultThresholds: { warning: 10, error: 100, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'snmp_interface_discards', name: 'SNMP Interface Discards', category: 'network', protocol: 'snmp_v2c', unit: 'count', defaultThresholds: { warning: 10, error: 100, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'bandwidth_total', name: 'Bandwidth Total', category: 'network', protocol: 'snmp_v2c', unit: 'bps', vendors: ANY_VENDOR },
  { key: 'interface_duplex', name: 'Interface Duplex', category: 'network', protocol: 'snmp_v2c', unit: 'state', vendors: ANY_VENDOR },
  { key: 'interface_speed', name: 'Interface Speed', category: 'network', protocol: 'snmp_v2c', unit: 'bps', vendors: ANY_VENDOR },
  { key: 'arp_cache_size', name: 'ARP Cache Size', category: 'network', protocol: 'snmp_v2c', unit: 'count', vendors: ANY_VENDOR },
  { key: 'routing_table_size', name: 'Routing Table Size', category: 'network', protocol: 'snmp_v2c', unit: 'count', vendors: ANY_VENDOR },
  { key: 'flow', name: 'Flow (NetFlow/sFlow)', category: 'network', protocol: 'snmp_v2c', unit: 'bps', vendors: ANY_VENDOR },
  { key: 'qos_drop', name: 'QoS Drop', category: 'network', protocol: 'snmp_v2c', unit: 'count', defaultThresholds: { warning: 100, error: 1000, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'bgp_session', name: 'BGP Session', category: 'network', protocol: 'snmp_v2c', unit: 'state', vendors: ['Cisco', 'Juniper', 'Arista'] },
  { key: 'ospf_neighbor', name: 'OSPF Neighbor', category: 'network', protocol: 'snmp_v2c', unit: 'count', vendors: ['Cisco', 'Juniper', 'Arista'] },

  // ── environmental ──────────────────────────────────────────────────────────
  { key: 'snmp_temperature', name: 'SNMP Temperature', category: 'environmental', protocol: 'snmp_v2c', unit: '°C', defaultThresholds: { warning: 60, error: 75, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'snmp_fan_speed', name: 'SNMP Fan Speed', category: 'environmental', protocol: 'snmp_v2c', unit: 'rpm', defaultThresholds: { warning: 1000, error: 500, direction: 'below' }, vendors: ANY_VENDOR },
  { key: 'snmp_power_supply', name: 'SNMP Power Supply', category: 'environmental', protocol: 'snmp_v2c', unit: 'state', vendors: ANY_VENDOR },
  { key: 'snmp_chassis', name: 'SNMP Chassis', category: 'environmental', protocol: 'snmp_v2c', unit: 'state', vendors: ANY_VENDOR },
  { key: 'environmental_humidity', name: 'Environmental Humidity', category: 'environmental', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 70, error: 85, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'environmental_temperature', name: 'Environmental Temperature', category: 'environmental', protocol: 'snmp_v2c', unit: '°C', defaultThresholds: { warning: 30, error: 40, direction: 'above' }, vendors: ANY_VENDOR },
  { key: 'power_consumption', name: 'Power Consumption', category: 'environmental', protocol: 'snmp_v2c', unit: 'W', vendors: ANY_VENDOR },

  // ── security ───────────────────────────────────────────────────────────────
  { key: 'ssl_certificate', name: 'SSL Certificate', category: 'security', protocol: 'http', unit: 'days', defaultThresholds: { warning: 30, error: 7, direction: 'below' }, vendors: ANY_VENDOR },
  { key: 'snmp_ups_battery', name: 'SNMP UPS Battery', category: 'security', protocol: 'snmp_v2c', unit: '%', defaultThresholds: { warning: 50, error: 20, direction: 'below' }, vendors: ['APC', 'Eaton'] },
  { key: 'vpn_tunnel_status', name: 'VPN Tunnel Status', category: 'security', protocol: 'snmp_v2c', unit: 'state', vendors: ['Cisco', 'Palo Alto Networks', 'Fortinet'] },
];

export interface SensorTypeFilters {
  protocol?: string;
  category?: string;
}

export function listSensorTypes(filters: SensorTypeFilters = {}): SensorTypeDefinition[] {
  return SENSOR_TYPE_CATALOG.filter((s) => {
    if (filters.protocol && s.protocol !== filters.protocol) return false;
    if (filters.category && s.category !== filters.category) return false;
    return true;
  }).map((s) => ({ ...s }));
}
