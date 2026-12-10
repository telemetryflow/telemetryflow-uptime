/**
 * DB AWS RDS PostgreSQL Monitoring — ClickHouse Migrations Index
 */

import { CreateRdsPostgresMetricsTable1724012000010 } from "./1724012000010-create-rds-postgres-metrics";
import { CreateRdsPostgresQueriesTable1724012000011 } from "./1724012000011-create-rds-postgres-queries";
import { CreateRdsPostgresEventsTable1724012000012 } from "./1724012000012-create-rds-postgres-events";
import { CreateRdsPostgresPiMetricsTable1724012000013 } from "./1724012000013-create-rds-postgres-pi-metrics";
import { CreateRdsPostgresMetrics1mMV1724012000014 } from "./1724012000014-create-rds-postgres-metrics-1m";
import { CreateRdsPostgresMetrics1hMV1724012000015 } from "./1724012000015-create-rds-postgres-metrics-1h";
import { CreateRdsPostgresMetrics1dMV1724012000016 } from "./1724012000016-create-rds-postgres-metrics-1d";
import { CreateRdsPostgresQueries1hMV1724012000017 } from "./1724012000017-create-rds-postgres-queries-1h";
import { CreateRdsPostgresQueries1dMV1724012000018 } from "./1724012000018-create-rds-postgres-queries-1d";

export {
  CreateRdsPostgresMetricsTable1724012000010,
  CreateRdsPostgresQueriesTable1724012000011,
  CreateRdsPostgresEventsTable1724012000012,
  CreateRdsPostgresPiMetricsTable1724012000013,
  CreateRdsPostgresMetrics1mMV1724012000014,
  CreateRdsPostgresMetrics1hMV1724012000015,
  CreateRdsPostgresMetrics1dMV1724012000016,
  CreateRdsPostgresQueries1hMV1724012000017,
  CreateRdsPostgresQueries1dMV1724012000018,
};

/** Named array export for migration runner discovery */
export const DbAwsRdsPostgresqlClickHouseMigrations = [
  CreateRdsPostgresMetricsTable1724012000010,
  CreateRdsPostgresQueriesTable1724012000011,
  CreateRdsPostgresEventsTable1724012000012,
  CreateRdsPostgresPiMetricsTable1724012000013,
  CreateRdsPostgresMetrics1mMV1724012000014,
  CreateRdsPostgresMetrics1hMV1724012000015,
  CreateRdsPostgresMetrics1dMV1724012000016,
  CreateRdsPostgresQueries1hMV1724012000017,
  CreateRdsPostgresQueries1dMV1724012000018,
];
