import type { GraphDefinition } from "./types";

import { DBM_MSSQL_OVERVIEW_GRAPHS } from "./db-mssql/overview";
import { DBM_MSSQL_PERFORMANCE_COUNTERS_GRAPHS } from "./db-mssql/performance-counters";
import { DBM_MSSQL_WAIT_STATS_GRAPHS } from "./db-mssql/wait-stats";
import { DBM_MSSQL_FILE_IO_GRAPHS } from "./db-mssql/file-io";
import { DBM_MSSQL_TEMPDB_GRAPHS } from "./db-mssql/tempdb";
import { DBM_MSSQL_ALWAYSON_AVAILABILITY_GROUPS_GRAPHS } from "./db-mssql/alwayson-availability-groups";
import { DBM_MSSQL_AZURE_SQL_GRAPHS } from "./db-mssql/azure-sql";
import { DBM_MSSQL_AGENT_JOBS_GRAPHS } from "./db-mssql/agent-jobs";
import { DBM_MSSQL_QUERY_STATS_GRAPHS } from "./db-mssql/query-stats";
import { DBM_MSSQL_QUERY_STORE_GRAPHS } from "./db-mssql/query-store";
import { DBM_MSSQL_INDEX_STATS_GRAPHS } from "./db-mssql/index-stats";

/**
 * Graph Registry — MSSQL (DBM)
 *
 * Aggregated from per-section files under ./db-mssql/*.
 * Order preserved identical to the original single-array definition.
 */
export const DBM_MSSQL_GRAPHS: GraphDefinition[] = [
  ...DBM_MSSQL_OVERVIEW_GRAPHS,
  ...DBM_MSSQL_PERFORMANCE_COUNTERS_GRAPHS,
  ...DBM_MSSQL_WAIT_STATS_GRAPHS,
  ...DBM_MSSQL_FILE_IO_GRAPHS,
  ...DBM_MSSQL_TEMPDB_GRAPHS,
  ...DBM_MSSQL_ALWAYSON_AVAILABILITY_GROUPS_GRAPHS,
  ...DBM_MSSQL_AZURE_SQL_GRAPHS,
  ...DBM_MSSQL_AGENT_JOBS_GRAPHS,
  ...DBM_MSSQL_QUERY_STATS_GRAPHS,
  ...DBM_MSSQL_QUERY_STORE_GRAPHS,
  ...DBM_MSSQL_INDEX_STATS_GRAPHS,
];
