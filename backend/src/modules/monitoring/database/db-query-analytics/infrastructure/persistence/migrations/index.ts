import { MigrationInterface } from 'typeorm';
import { CreateQanInstanceConfigs1724300000001 } from './postgres/1724300000001-CreateQanInstanceConfigs';

/**
 * PostgreSQL migrations for the db-query-analytics (QAN) module.
 *
 * Registered by migration-runner.ts under the `monitoring-db-query-analytics`
 * module key. Exported array MUST be named to be discovered by the runner.
 */
export const DbQueryAnalyticsPostgresMigrations: (new () => MigrationInterface)[] = [
  CreateQanInstanceConfigs1724300000001,
];

export {
  CreateQanInstanceConfigs1724300000001,
};
