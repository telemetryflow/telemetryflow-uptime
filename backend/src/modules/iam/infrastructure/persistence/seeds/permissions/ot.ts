/**
 * OT / Industrial Monitoring (OTM) permission definitions.
 *
 * Wave 1: device/asset inventory + tag registry + tag telemetry + alarms +
 * Purdue zoning + agent-facing ingestion. Uses the platform `resource:action`
 * convention under the `ot:` namespace.
 */

import type { PermissionDef } from './core-iam';

export const otPermissions: PermissionDef[] = [
  {
    name: 'ot:overview:read',
    description: 'View OT monitoring overview',
    resource: 'ot:overview',
    action: 'read',
  },
  {
    name: 'ot:devices:read',
    description: 'View OT devices',
    resource: 'ot:devices',
    action: 'read',
  },
  {
    name: 'ot:devices:manage',
    description: 'Create, update and delete OT devices',
    resource: 'ot:devices',
    action: 'manage',
  },
  {
    name: 'ot:tags:read',
    description: 'View OT tags and tag telemetry',
    resource: 'ot:tags',
    action: 'read',
  },
  {
    name: 'ot:assets:read',
    description: 'View discovered OT assets',
    resource: 'ot:assets',
    action: 'read',
  },
  {
    name: 'ot:alarms:read',
    description: 'View OT alarms',
    resource: 'ot:alarms',
    action: 'read',
  },
  {
    name: 'ot:purdue:read',
    description: 'View OT Purdue zoning model',
    resource: 'ot:purdue',
    action: 'read',
  },
  {
    name: 'ot:purdue:manage',
    description: 'Create, update and delete OT Purdue zones',
    resource: 'ot:purdue',
    action: 'manage',
  },
  {
    name: 'ot:ingest:write',
    description: 'Ingest OT tag / alarm / asset telemetry',
    resource: 'ot:ingest',
    action: 'write',
  },
];
