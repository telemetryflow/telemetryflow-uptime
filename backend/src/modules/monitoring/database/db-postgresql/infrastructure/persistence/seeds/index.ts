/**
 * PostgreSQL Database Monitoring Seeds
 *
 * Exports all seed classes for the db-monitoring PostgreSQL module.
 * Registered in the seed runner as 'monitoring-db-monitoring'.
 */

import type { PostgresSeed } from '@/database/shared/interfaces';
import { DatabaseInstanceSeed } from './DatabaseInstanceSeed';
import { AlertRuleSeed } from './AlertRuleSeed';

export const DbMonitoringPostgresqlSeeds: (new () => PostgresSeed)[] = [
  DatabaseInstanceSeed,
  AlertRuleSeed,
];
