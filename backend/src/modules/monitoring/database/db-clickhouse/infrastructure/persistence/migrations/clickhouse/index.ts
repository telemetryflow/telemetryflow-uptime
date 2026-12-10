/**
 * DB ClickHouse Monitoring — ClickHouse Migrations Index
 */

import { CreateDbClickhouseMetrics1724007000010 } from "./1724007000010-CreateDbClickhouseMetrics";
import { CreateDbClickhouseQueries1724007000011 } from "./1724007000011-CreateDbClickhouseQueries";
import { CreateDbClickhouseMetricsMv1724007000012 } from "./1724007000012-CreateDbClickhouseMetricsMv";
import { CreateDbClickhouseQueriesMv1724007000013 } from "./1724007000013-CreateDbClickhouseQueriesMv";
import { ReengineDbClickhouseMetricsRollupsAgg1724007000014 } from "./1724007000014-ReengineDbClickhouseMetricsRollupsAgg";
import { CreateDbClickhouseMetricsCatalogRollup1724007000015 } from "./1724007000015-CreateDbClickhouseMetricsCatalogRollup";

export {
  CreateDbClickhouseMetrics1724007000010,
  CreateDbClickhouseQueries1724007000011,
  CreateDbClickhouseMetricsMv1724007000012,
  CreateDbClickhouseQueriesMv1724007000013,
  ReengineDbClickhouseMetricsRollupsAgg1724007000014,
  CreateDbClickhouseMetricsCatalogRollup1724007000015,
};

/** Named array export for migration runner discovery */
export const DbMonitoringClickHouseClickHouseMigrations = [
  CreateDbClickhouseMetrics1724007000010,
  CreateDbClickhouseQueries1724007000011,
  CreateDbClickhouseMetricsMv1724007000012,
  CreateDbClickhouseQueriesMv1724007000013,
  ReengineDbClickhouseMetricsRollupsAgg1724007000014,
  CreateDbClickhouseMetricsCatalogRollup1724007000015,
];
