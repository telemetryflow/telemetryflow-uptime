import { MigrationInterface } from "typeorm";
import { CreateRdsMysqlMetricsTable1724004000010 } from "./1724004000010-CreateRdsMysqlMetrics";
import { CreateRdsMysqlQueriesTable1724004000011 } from "./1724004000011-CreateRdsMysqlQueries";
import { CreateRdsMysqlEventsTable1724004000012 } from "./1724004000012-CreateRdsMysqlEvents";
import { CreateRdsMysqlPiMetricsTable1724004000013 } from "./1724004000013-CreateRdsMysqlPiMetrics";
import { CreateRdsMysqlMetricsMVs1724004000014 } from "./1724004000014-CreateRdsMysqlMetricsMVs";
import { CreateRdsMysqlQueriesMVs1724004000015 } from "./1724004000015-CreateRdsMysqlQueriesMVs";
import { ReengineRdsMysqlMetricsRollupsAgg1724004000016 } from "./1724004000016-ReengineRdsMysqlMetricsRollupsAgg";

export {
  CreateRdsMysqlMetricsTable1724004000010,
  CreateRdsMysqlQueriesTable1724004000011,
  CreateRdsMysqlEventsTable1724004000012,
  CreateRdsMysqlPiMetricsTable1724004000013,
  CreateRdsMysqlMetricsMVs1724004000014,
  CreateRdsMysqlQueriesMVs1724004000015,
  ReengineRdsMysqlMetricsRollupsAgg1724004000016,
};

export const DbAwsRdsMysqlClickHouseMigrations = [
  CreateRdsMysqlMetricsTable1724004000010,
  CreateRdsMysqlQueriesTable1724004000011,
  CreateRdsMysqlEventsTable1724004000012,
  CreateRdsMysqlPiMetricsTable1724004000013,
  CreateRdsMysqlMetricsMVs1724004000014,
  CreateRdsMysqlQueriesMVs1724004000015,
  ReengineRdsMysqlMetricsRollupsAgg1724004000016,
];
