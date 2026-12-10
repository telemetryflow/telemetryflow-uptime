/**
 * Service Map Module ClickHouse Migrations Index
 *
 * Exports all Service Map ClickHouse migrations in execution order.
 * Timestamp range: 1720000000001 - 1720999999999
 */

import { CreateServiceMapMetricsTable1720000000010 } from './1720000000010-CreateServiceMapMetricsTable';
import { AddServiceMapIntervalViews1720000000011 } from './1720000000011-AddServiceMapIntervalViews';
import { CreateInfraHealthRawTable1720000000012 } from './1720000000012-CreateInfraHealthRawTable';

export const ServiceMapClickHouseMigrations = [
  CreateServiceMapMetricsTable1720000000010,
  AddServiceMapIntervalViews1720000000011,
  CreateInfraHealthRawTable1720000000012,
];

export const ServiceMapClickHouseMigrationConfig = {
  moduleName: 'monitoring-service-map',
  database: 'clickhouse' as const,
  migrations: ServiceMapClickHouseMigrations,
};

export { CreateServiceMapMetricsTable1720000000010 };
export { AddServiceMapIntervalViews1720000000011 };
export { CreateInfraHealthRawTable1720000000012 };
