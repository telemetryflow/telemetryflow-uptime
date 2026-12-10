/**
 * DB Aurora Monitoring — ClickHouse Migrations Index
 */

import { CreateAuroraMetricsTable1724005000010 } from "./1724005000010-CreateAuroraMetricsTable";
import { CreateAuroraQueriesTable1724005000011 } from "./1724005000011-CreateAuroraQueriesTable";
import { CreateAuroraEventsTable1724005000012 } from "./1724005000012-CreateAuroraEventsTable";
import { CreateAuroraMetricsMVs1724005000013 } from "./1724005000013-CreateAuroraMetricsMVs";
import { CreateAuroraQueriesMVs1724005000014 } from "./1724005000014-CreateAuroraQueriesMVs";

export {
  CreateAuroraMetricsTable1724005000010,
  CreateAuroraQueriesTable1724005000011,
  CreateAuroraEventsTable1724005000012,
  CreateAuroraMetricsMVs1724005000013,
  CreateAuroraQueriesMVs1724005000014,
};

/** Named array export for migration runner discovery */
export const DbAwsRdsAuroraClickHouseMigrations = [
  CreateAuroraMetricsTable1724005000010,
  CreateAuroraQueriesTable1724005000011,
  CreateAuroraEventsTable1724005000012,
  CreateAuroraMetricsMVs1724005000013,
  CreateAuroraQueriesMVs1724005000014,
];
