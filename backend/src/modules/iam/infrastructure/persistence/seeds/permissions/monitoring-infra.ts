/**
 * Infrastructure monitoring permission definitions.
 *
 * Covers: Agent, VM, Kubernetes, Uptime, Status Page, Service Map, Network Map.
 *
 * NOTE: monitoring write/delete aliases (monitoring:agent:delete,
 * monitoring:kubernetes:delete, monitoring:uptime:write,
 * monitoring:status-page:write, monitoring:service-map:write/delete,
 * monitoring:network-map:write/delete) are inserted by migration
 * 1700000000018-AddMonitoringControllerPermissions which also handles role
 * assignments.
 */

import type { PermissionDef } from "./core-iam";

export const monitoringInfraPermissions: PermissionDef[] = [
  // Monitoring - Agent
  {
    name: "monitoring:agent:read",
    description: "View monitoring agents",
    resource: "monitoring:agent",
    action: "read",
  },
  {
    name: "monitoring:agent:write",
    description: "Manage monitoring agents",
    resource: "monitoring:agent",
    action: "write",
  },

  // Monitoring - VM
  {
    name: "monitoring:vm:read",
    description: "View virtual machines",
    resource: "monitoring:vm",
    action: "read",
  },
  {
    name: "monitoring:vm:write",
    description: "Manage virtual machines",
    resource: "monitoring:vm",
    action: "write",
  },
  {
    name: "monitoring:vm:delete",
    description: "Delete virtual machines",
    resource: "monitoring:vm",
    action: "delete",
  },

  // Monitoring - Kubernetes
  {
    name: "monitoring:kubernetes:read",
    description: "View Kubernetes clusters",
    resource: "monitoring:kubernetes",
    action: "read",
  },
  {
    name: "monitoring:kubernetes:write",
    description: "Manage Kubernetes clusters",
    resource: "monitoring:kubernetes",
    action: "write",
  },

  // Monitoring - Uptime
  {
    name: "monitoring:uptime:read",
    description: "View uptime monitors",
    resource: "monitoring:uptime",
    action: "read",
  },
  {
    name: "monitoring:uptime:manage",
    description: "Manage uptime monitors",
    resource: "monitoring:uptime",
    action: "manage",
  },

  // Monitoring - Status Page
  {
    name: "monitoring:status-page:read",
    description: "View status pages",
    resource: "monitoring:status-page",
    action: "read",
  },
  {
    name: "monitoring:status-page:manage",
    description: "Manage status pages",
    resource: "monitoring:status-page",
    action: "manage",
  },

  // Monitoring - Service Map
  {
    name: "monitoring:service-map:read",
    description: "View service map",
    resource: "monitoring:service-map",
    action: "read",
  },
  {
    name: "monitoring:service-map:manage",
    description: "Manage service map",
    resource: "monitoring:service-map",
    action: "manage",
  },

  // Monitoring - Service Intelligence
  {
    name: "monitoring:service-intelligence:read",
    description: "View service intelligence",
    resource: "monitoring:service-intelligence",
    action: "read",
  },

  // Monitoring - Network Map
  {
    name: "monitoring:network-map:read",
    description: "View network map",
    resource: "monitoring:network-map",
    action: "read",
  },
  {
    name: "monitoring:network-map:manage",
    description: "Manage network map",
    resource: "monitoring:network-map",
    action: "manage",
  },

  // Monitoring - Network Inventory
  {
    name: "monitoring:net-inventory:read",
    description: "View network device inventory",
    resource: "monitoring:net-inventory",
    action: "read",
  },
  {
    name: "monitoring:net-inventory:write",
    description: "Register and update network devices",
    resource: "monitoring:net-inventory",
    action: "write",
  },
  {
    name: "monitoring:net-inventory:delete",
    description: "Deregister network devices",
    resource: "monitoring:net-inventory",
    action: "delete",
  },

  // Monitoring - Network Infrastructure Console (NIC)
  {
    name: "network-infra:overview:read",
    description: "View NIC probe tree and health map overview",
    resource: "network-infra:overview",
    action: "read",
  },
  {
    name: "network-infra:devices:read",
    description: "View NIC infrastructure devices",
    resource: "network-infra:devices",
    action: "read",
  },
  {
    name: "network-infra:devices:create",
    description: "Create NIC infrastructure devices",
    resource: "network-infra:devices",
    action: "create",
  },
  {
    name: "network-infra:devices:update",
    description: "Update NIC infrastructure devices",
    resource: "network-infra:devices",
    action: "update",
  },
  {
    name: "network-infra:devices:delete",
    description: "Delete NIC infrastructure devices",
    resource: "network-infra:devices",
    action: "delete",
  },
  {
    name: "network-infra:sensors:read",
    description: "View NIC sensors and the sensor-type catalog",
    resource: "network-infra:sensors",
    action: "read",
  },
  {
    name: "network-infra:sensors:manage",
    description: "Create, update and delete NIC sensors",
    resource: "network-infra:sensors",
    action: "manage",
  },
  {
    name: "network-infra:templates:read",
    description: "View NIC device templates",
    resource: "network-infra:templates",
    action: "read",
  },
  {
    name: "network-infra:templates:manage",
    description: "Create, update and delete NIC device templates",
    resource: "network-infra:templates",
    action: "manage",
  },
  {
    name: "network-infra:discovery:run",
    description: "Run NIC auto-discovery jobs",
    resource: "network-infra:discovery",
    action: "run",
  },

  // Monitoring - Network (NWM: topology / interfaces / flows)
  {
    name: "monitoring:network:topology:read",
    description: "View network topology graph and edges",
    resource: "monitoring:network:topology",
    action: "read",
  },
  {
    name: "monitoring:network:interfaces:read",
    description: "View network interface metrics",
    resource: "monitoring:network:interfaces",
    action: "read",
  },
  {
    name: "monitoring:network:flows:read",
    description: "View network flow / traffic analysis",
    resource: "monitoring:network:flows",
    action: "read",
  },
];
