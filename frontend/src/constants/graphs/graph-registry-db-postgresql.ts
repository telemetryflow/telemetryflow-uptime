/**
 * Graph Registry — PostgreSQL (DBM)
 * 30 graph definitions covering all PMM-equivalent categories
 *
 * Categories (by ID range):
 *  DBM10101-DBM10112  Original overview charts (updated with additional series)
 *  DBM10113-DBM10118  BGWriter & Buffer detail
 *  DBM10119-DBM10124  WAL detail
 *  DBM10125-DBM10130  Replication detail
 *  DBM10131-DBM10136  Vacuum monitoring
 *  DBM10137-DBM10142  Table & Index statistics
 *  DBM10143-DBM10146  Lock & Wait event detail
 *  DBM10147-DBM10150  Query analytics detail
 *
 * Aggregated from per-section files under ./db-postgresql/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { DBM_POSTGRESQL_OVERVIEW_CORE_GRAPHS } from "./db-postgresql/overview-core";
import { DBM_POSTGRESQL_BGWRITER_BUFFER_GRAPHS } from "./db-postgresql/bgwriter-buffer";
import { DBM_POSTGRESQL_WAL_GRAPHS } from "./db-postgresql/wal";
import { DBM_POSTGRESQL_REPLICATION_GRAPHS } from "./db-postgresql/replication";
import { DBM_POSTGRESQL_VACUUM_GRAPHS } from "./db-postgresql/vacuum";
import { DBM_POSTGRESQL_TABLE_INDEX_GRAPHS } from "./db-postgresql/table-index";
import { DBM_POSTGRESQL_INDEX_STATS_GRAPHS } from "./db-postgresql/index-stats";
import { DBM_POSTGRESQL_LOCK_WAIT_GRAPHS } from "./db-postgresql/lock-wait";
import { DBM_POSTGRESQL_VACUUM_MAINTENANCE_GRAPHS } from "./db-postgresql/vacuum-maintenance";
import { DBM_POSTGRESQL_QUERY_ANALYTICS_GRAPHS } from "./db-postgresql/query-analytics";

export const DBM_POSTGRESQL_GRAPHS: GraphDefinition[] = [
  ...DBM_POSTGRESQL_OVERVIEW_CORE_GRAPHS,
  ...DBM_POSTGRESQL_BGWRITER_BUFFER_GRAPHS,
  ...DBM_POSTGRESQL_WAL_GRAPHS,
  ...DBM_POSTGRESQL_REPLICATION_GRAPHS,
  ...DBM_POSTGRESQL_VACUUM_GRAPHS,
  ...DBM_POSTGRESQL_TABLE_INDEX_GRAPHS,
  ...DBM_POSTGRESQL_INDEX_STATS_GRAPHS,
  ...DBM_POSTGRESQL_LOCK_WAIT_GRAPHS,
  ...DBM_POSTGRESQL_VACUUM_MAINTENANCE_GRAPHS,
  ...DBM_POSTGRESQL_QUERY_ANALYTICS_GRAPHS,
];
