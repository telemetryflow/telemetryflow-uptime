/**
 * DB MongoDB Community Monitoring -- ClickHouse Migrations Index
 */

import { CreateDbMongodbMetrics1724002000010 } from "./1724002000010-CreateDbMongodbMetrics";
import { CreateDbMongodbMetricsMv1724002000011 } from "./1724002000011-CreateDbMongodbMetricsMVs";
import { CreateDbMongodbQueries1724002000012 } from "./1724002000012-CreateDbMongodbQueries";
import { CreateDbMongodbQueriesMv1724002000013 } from "./1724002000013-CreateDbMongodbQueriesMVs";

export {
  CreateDbMongodbMetrics1724002000010,
  CreateDbMongodbMetricsMv1724002000011,
  CreateDbMongodbQueries1724002000012,
  CreateDbMongodbQueriesMv1724002000013,
};

/** Named array export for migration runner discovery */
export const DbMongodbCommunityClickHouseMigrations = [
  CreateDbMongodbMetrics1724002000010,
  CreateDbMongodbMetricsMv1724002000011,
  CreateDbMongodbQueries1724002000012,
  CreateDbMongodbQueriesMv1724002000013,
];
