import type { GraphDefinition } from './types';

import { DBM_COCKROACHDB_OVERVIEW_GRAPHS } from './db-cockroachdb/overview';
import { DBM_COCKROACHDB_INSTANCE_SQL_METRICS_GRAPHS } from './db-cockroachdb/instance-sql-metrics';
import { DBM_COCKROACHDB_INSTANCE_STATEMENT_ANALYTICS_GRAPHS } from './db-cockroachdb/instance-statement-analytics';
import { DBM_COCKROACHDB_INSTANCE_RANGES_REPLICATION_GRAPHS } from './db-cockroachdb/instance-ranges-replication';
import { DBM_COCKROACHDB_INSTANCE_STORAGE_GRAPHS } from './db-cockroachdb/instance-storage';

export const DBM_COCKROACHDB_GRAPHS: GraphDefinition[] = [
  ...DBM_COCKROACHDB_OVERVIEW_GRAPHS,
  ...DBM_COCKROACHDB_INSTANCE_SQL_METRICS_GRAPHS,
  ...DBM_COCKROACHDB_INSTANCE_STATEMENT_ANALYTICS_GRAPHS,
  ...DBM_COCKROACHDB_INSTANCE_RANGES_REPLICATION_GRAPHS,
  ...DBM_COCKROACHDB_INSTANCE_STORAGE_GRAPHS,
];
