/**
 * Firewall Monitoring (FWM) permission definitions.
 *
 * Wave 1: device inventory + threat intelligence + rule analytics + agent-facing
 * ingestion. Uses the platform `resource:action` convention under the
 * `firewall:` namespace.
 */

import type { PermissionDef } from './core-iam';

export const firewallPermissions: PermissionDef[] = [
  {
    name: 'firewall:overview:read',
    description: 'View firewall security overview',
    resource: 'firewall:overview',
    action: 'read',
  },
  {
    name: 'firewall:devices:read',
    description: 'View firewall devices',
    resource: 'firewall:devices',
    action: 'read',
  },
  {
    name: 'firewall:devices:manage',
    description: 'Create, update and delete firewall devices',
    resource: 'firewall:devices',
    action: 'manage',
  },
  {
    name: 'firewall:threats:read',
    description: 'View firewall threat events',
    resource: 'firewall:threats',
    action: 'read',
  },
  {
    name: 'firewall:rules:read',
    description: 'View firewall rules and hygiene analytics',
    resource: 'firewall:rules',
    action: 'read',
  },
  {
    name: 'firewall:sessions:read',
    description: 'View firewall session-table telemetry',
    resource: 'firewall:sessions',
    action: 'read',
  },
  {
    name: 'firewall:ingest:write',
    description: 'Ingest firewall threat / session / rule-hit telemetry',
    resource: 'firewall:ingest',
    action: 'write',
  },
];
