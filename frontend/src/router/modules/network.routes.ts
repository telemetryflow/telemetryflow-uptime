import type { RouteRecordRaw } from 'vue-router';

export const networkRoutes: RouteRecordRaw[] = [
  // Network Overview
  { path: 'network/overview', name: 'NetworkOverview', component: () => import('@/views/network/overview/index.vue'), meta: { title: 'Network Overview', icon: 'carbon:network-3', requiresAuth: true } },
  // Network Inventory (Device/SNMP registry)
  { path: 'network/inventory', name: 'NetworkInventory', component: () => import('@/views/network/inventory/index.vue'), meta: { title: 'Network Inventory', icon: 'carbon:inventory-management', requiresAuth: true } },
  { path: 'network/inventory/fleet', name: 'NetworkInventoryFleet', component: () => import('@/views/network/inventory/fleet.vue'), meta: { title: 'Fleet Overview', icon: 'carbon:dashboard', requiresAuth: true } },
  { path: 'network/inventory/add', name: 'NetworkInventoryAdd', component: () => import('@/views/network/inventory/add.vue'), meta: { title: 'Register Device', icon: 'carbon:add-alt', requiresAuth: true } },
  { path: 'network/inventory/:deviceId', name: 'NetworkInventoryDetail', component: () => import('@/views/network/inventory/detail.vue'), meta: { title: 'Device Detail', icon: 'carbon:magnify', requiresAuth: true } },
  // Network Infrastructure Console (NIC — PRTG-style health console)
  { path: 'network/infrastructure', name: 'NetworkInfrastructure', component: () => import('@/views/network/infrastructure/index.vue'), meta: { title: 'Network Infrastructure', icon: 'carbon:network-4', requiresAuth: true } },
  { path: 'network/discovery', name: 'NetworkDiscovery', component: () => import('@/views/network/discovery/index.vue'), meta: { title: 'Network Discovery', icon: 'carbon:search-locate', requiresAuth: true } },
  { path: 'network/sla', name: 'NetworkSla', component: () => import('@/views/network/sla/index.vue'), meta: { title: 'SLA Report', icon: 'carbon:meter', requiresAuth: true } },
  // Unified Network Topology hub
  { path: 'network/topology', name: 'NetworkTopology', component: () => import('@/views/network/topology/index.vue'), meta: { title: 'Network Topology', icon: 'carbon:node', requiresAuth: true } },
  // Network Devices
  { path: 'network/devices', name: 'NetworkDevices', component: () => import('@/views/network/devices/index.vue'), meta: { title: 'Network Devices', icon: 'carbon:computer', requiresAuth: true } },
  { path: 'network/devices/:deviceId', name: 'NetworkDeviceDetail', component: () => import('@/views/network/devices/detail.vue'), meta: { title: 'Device Detail', icon: 'carbon:computer', requiresAuth: true } },
  { path: 'network/devices/:deviceId/interfaces/:ifIndex', name: 'NetworkInterfaceDetail', component: () => import('@/views/network/devices/interface.vue'), meta: { title: 'Interface Detail', icon: 'carbon:connector', requiresAuth: true } },
  // Network Traps
  { path: 'network/traps', name: 'NetworkTraps', component: () => import('@/views/network/traps/index.vue'), meta: { title: 'SNMP Traps', icon: 'carbon:list', requiresAuth: true } },
  // Firewall Monitoring (FWM) — Wave 1 (real backend)
  { path: 'network/firewall', name: 'NetworkFirewall', component: () => import('@/views/network/firewall/index.vue'), meta: { title: 'Firewall Overview', icon: 'carbon:locked', requiresAuth: true } },
  { path: 'network/firewall/threats', name: 'NetworkFirewallThreats', component: () => import('@/views/network/firewall/threats.vue'), meta: { title: 'Threat Feed', icon: 'carbon:warning', requiresAuth: true } },
  { path: 'network/firewall/rules', name: 'NetworkFirewallRules', component: () => import('@/views/network/firewall/rules.vue'), meta: { title: 'Rule Analytics', icon: 'carbon:analytics', requiresAuth: true } },
  // VPN
  { path: 'network/vpn', name: 'NetworkVPN', component: () => import('@/views/network/vpn/index.vue'), meta: { title: 'VPN Tunnels', icon: 'carbon:locked', requiresAuth: true } },
  // DNS
  { path: 'network/dns', name: 'NetworkDNS', component: () => import('@/views/network/dns/index.vue'), meta: { title: 'DNS Monitoring', icon: 'carbon:earth', requiresAuth: true } },
  // Traffic Analysis
  { path: 'network/traffic', name: 'NetworkTraffic', component: () => import('@/views/network/traffic/index.vue'), meta: { title: 'Traffic Analysis', icon: 'carbon:analytics', requiresAuth: true } },
  // OT / Industrial Monitoring (OTM) — Wave 1 (real backend)
  { path: 'network/ot', name: 'OTIndustrial', component: () => import('@/views/network/ot/index.vue'), meta: { title: 'OT Industrial', icon: 'carbon:iot-platform', requiresAuth: true } },
  { path: 'network/ot/assets', name: 'OTAssets', component: () => import('@/views/network/ot/assets.vue'), meta: { title: 'OT Assets', icon: 'carbon:asset', requiresAuth: true } },
  { path: 'network/ot/tags', name: 'OTTags', component: () => import('@/views/network/ot/tags.vue'), meta: { title: 'OT Tag Browser', icon: 'carbon:tag', requiresAuth: true } },
  { path: 'network/ot/devices', name: 'OTDevices', component: () => import('@/views/network/ot/devices.vue'), meta: { title: 'OT Devices', icon: 'carbon:chip', requiresAuth: true } },
  { path: 'network/ot/alarms', name: 'OTAlarms', component: () => import('@/views/network/ot/alarms.vue'), meta: { title: 'Alarm Console', icon: 'carbon:alarm', requiresAuth: true } },
  { path: 'network/ot/purdue', name: 'OTPurdue', component: () => import('@/views/network/ot/purdue.vue'), meta: { title: 'Purdue Map', icon: 'carbon:network-3', requiresAuth: true } },
];
