import { CreateDbPostgresqlMetricsTable1724001000010 } from './1724001000010-CreateDbPostgresqlMetricsTable';
import { CreateDbPostgresqlQueriesTable1724001000011 } from './1724001000011-CreateDbPostgresqlQueriesTable';
import { CreateDbPostgresqlTableStatsTable1724001000012 } from './1724001000012-CreateDbPostgresqlTableStatsTable';
import { CreateDbPostgresqlMetricsMVs1724001000013 } from './1724001000013-CreateDbPostgresqlMetricsMVs';
import { CreateDbPostgresqlQueriesMV1724001000014 } from './1724001000014-CreateDbPostgresqlQueriesMV';
import { CreateDbPostgresqlMetricsCatalogRollup1724001000015 } from './1724001000015-CreateDbPostgresqlMetricsCatalogRollup';

export const DbMonitoringClickHouseMigrations = [
  CreateDbPostgresqlMetricsTable1724001000010,
  CreateDbPostgresqlQueriesTable1724001000011,
  CreateDbPostgresqlTableStatsTable1724001000012,
  CreateDbPostgresqlMetricsMVs1724001000013,
  CreateDbPostgresqlQueriesMV1724001000014,
  CreateDbPostgresqlMetricsCatalogRollup1724001000015,
];
