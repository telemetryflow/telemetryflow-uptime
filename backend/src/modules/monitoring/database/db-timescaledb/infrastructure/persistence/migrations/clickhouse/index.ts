/**
 * DB TimescaleDB Monitoring — ClickHouse Migrations Index
 */

import { CreateDbTimescaledbMetrics1724009000010 } from "./1724009000010-CreateDbTimescaledbMetricsTable";
import { CreateDbTimescaledbMetrics1mView1724009000011 } from "./1724009000011-CreateDbTimescaledbMetrics1mView";
import { CreateDbTimescaledbMetrics1hView1724009000012 } from "./1724009000012-CreateDbTimescaledbMetrics1hView";
import { CreateDbTimescaledbMetrics1dView1724009000013 } from "./1724009000013-CreateDbTimescaledbMetrics1dView";
import { CreateDbTimescaledbQueries1724009000014 } from "./1724009000014-CreateDbTimescaledbQueriesTable";

export {
  CreateDbTimescaledbMetrics1724009000010,
  CreateDbTimescaledbMetrics1mView1724009000011,
  CreateDbTimescaledbMetrics1hView1724009000012,
  CreateDbTimescaledbMetrics1dView1724009000013,
  CreateDbTimescaledbQueries1724009000014,
};

/** Named array export for migration runner discovery */
export const DbTimescaledbClickHouseMigrations = [
  CreateDbTimescaledbMetrics1724009000010,
  CreateDbTimescaledbMetrics1mView1724009000011,
  CreateDbTimescaledbMetrics1hView1724009000012,
  CreateDbTimescaledbMetrics1dView1724009000013,
  CreateDbTimescaledbQueries1724009000014,
];
