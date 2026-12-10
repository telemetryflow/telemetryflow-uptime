export type NetworkProtocol =
  | 'snmp-v2c'
  | 'snmp-v3'
  | 'netconf'
  | 'restconf'
  | 'ssh'
  | 'api'
  | 'agent'
  | 'icmp';

export const NETWORK_PROTOCOLS: NetworkProtocol[] = [
  'snmp-v2c', 'snmp-v3', 'netconf', 'restconf', 'ssh', 'api', 'agent', 'icmp',
];
