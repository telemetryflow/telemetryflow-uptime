/**
 * Graph Registry — MySQL (DBM)
 * 40 graph definitions covering all PMM-equivalent categories
 *
 * Categories (by ID range):
 *  DBM10001-DBM10012  Original overview charts (updated)
 *  DBM10013-DBM10020  InnoDB detail
 *  DBM10021-DBM10028  Replication, Galera, PXC
 *  DBM10029-DBM10036  Query analytics & response time
 *  DBM10037-DBM10040  Thread pool, temp tables, table cache
 */

import type { GraphDefinition } from "./types";

import { DBM_MYSQL_OVERVIEW_CORE_GRAPHS } from "./db-mysql/overview-core";
import { DBM_MYSQL_INNODB_DETAIL_GRAPHS } from "./db-mysql/innodb-detail";
import { DBM_MYSQL_REPLICATION_DETAIL_GRAPHS } from "./db-mysql/replication-detail";
import { DBM_MYSQL_QUERY_ANALYTICS_GRAPHS } from "./db-mysql/query-analytics";
import { DBM_MYSQL_TEMP_TABLES_GRAPHS } from "./db-mysql/temp-tables";
import { DBM_MYSQL_THREAD_POOL_GRAPHS } from "./db-mysql/thread-pool";
import { DBM_MYSQL_PXC_DETAIL_GRAPHS } from "./db-mysql/pxc-detail";
import { DBM_MYSQL_SCHEMA_USER_DETAIL_GRAPHS } from "./db-mysql/schema-user-detail";

export const DBM_MYSQL_GRAPHS: GraphDefinition[] = [
  ...DBM_MYSQL_OVERVIEW_CORE_GRAPHS,
  ...DBM_MYSQL_INNODB_DETAIL_GRAPHS,
  ...DBM_MYSQL_REPLICATION_DETAIL_GRAPHS,
  ...DBM_MYSQL_QUERY_ANALYTICS_GRAPHS,
  ...DBM_MYSQL_TEMP_TABLES_GRAPHS,
  ...DBM_MYSQL_THREAD_POOL_GRAPHS,
  ...DBM_MYSQL_PXC_DETAIL_GRAPHS,
  ...DBM_MYSQL_SCHEMA_USER_DETAIL_GRAPHS,
];
