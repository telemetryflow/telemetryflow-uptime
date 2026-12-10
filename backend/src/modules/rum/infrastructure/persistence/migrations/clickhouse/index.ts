import { CreateRumTables1726000000003 } from './1726000000003-CreateRumTables';
import { CreateRumMaterializedViews1726000000004 } from './1726000000004-CreateRumMaterializedViews';

/**
 * RUM ClickHouse migrations (named array — required for runner discovery).
 * Range 1726* (RUM module).
 */
export const RumClickHouseMigrations = [
  CreateRumTables1726000000003,
  CreateRumMaterializedViews1726000000004,
];

export const RumClickHouseMigrationConfig = {
  moduleName: 'rum',
  database: 'clickhouse' as const,
  migrations: RumClickHouseMigrations,
};

export { CreateRumTables1726000000003, CreateRumMaterializedViews1726000000004 };
