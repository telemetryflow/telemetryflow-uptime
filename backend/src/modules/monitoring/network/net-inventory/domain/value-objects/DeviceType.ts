export type DeviceType =
  | 'router'
  | 'switch'
  | 'firewall'
  | 'access-point'
  | 'load-balancer'
  | 'wlc'
  | 'ids-ips'
  | 'vpn-gateway'
  | 'proxy'
  | 'network-tap'
  | 'ot-gateway'
  | 'other';

export const DEVICE_TYPES: DeviceType[] = [
  'router', 'switch', 'firewall', 'access-point', 'load-balancer',
  'wlc', 'ids-ips', 'vpn-gateway', 'proxy', 'network-tap', 'ot-gateway', 'other',
];
