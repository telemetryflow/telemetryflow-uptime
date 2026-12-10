/**
 * Cardinality Module ClickHouse Migrations Index
 *
 * Exports all Cardinality ClickHouse migrations in execution order.
 * Timestamp range: 1727000000101 - 1727000000199
 *
 * NOTE: named-array export (`CardinalityClickHouseMigrations`) is REQUIRED for
 * the ClickHouse migration runner's tryRequire discovery.
 */

import type { ClickHouseMigration } from '../../../../../../database/shared/interfaces';
import { CreateCardinalityProfilesTable1727000000101 } from './1727000000101-CreateCardinalityProfilesTable';
import { CreateFilterUsageStatsTable1727000000102 } from './1727000000102-CreateFilterUsageStatsTable';
import { CreateCardinalityShedEventsTable1727000000103 } from './1727000000103-CreateCardinalityShedEventsTable';

export const CardinalityClickHouseMigrations: (new () => ClickHouseMigration)[] = [
  CreateCardinalityProfilesTable1727000000101,
  CreateFilterUsageStatsTable1727000000102,
  CreateCardinalityShedEventsTable1727000000103,
];

export const CardinalityClickHouseMigrationConfig = {
  moduleName: 'cardinality',
  database: 'clickhouse' as const,
  migrations: CardinalityClickHouseMigrations,
};

export { CreateCardinalityProfilesTable1727000000101 };
export { CreateFilterUsageStatsTable1727000000102 };
export { CreateCardinalityShedEventsTable1727000000103 };
