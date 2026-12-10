/**
 * Graph Registry — MariaDB (DBM)
 * 30 graph definitions
 * ID range: DBM11101 – DBM11130
 */

import type { GraphDefinition } from './types';

import { DBM_MARIADB_ARIA_ENGINE_GRAPHS } from './db-mariadb/aria-engine';
import { DBM_MARIADB_COLUMNSTORE_GRAPHS } from './db-mariadb/columnstore';
import { DBM_MARIADB_THREAD_POOL_GRAPHS } from './db-mariadb/thread-pool';
import { DBM_MARIADB_QUERY_CACHE_GRAPHS } from './db-mariadb/query-cache';
import { DBM_MARIADB_SPIDER_ENGINE_GRAPHS } from './db-mariadb/spider-engine';
import { DBM_MARIADB_AUDIT_PLUGIN_GRAPHS } from './db-mariadb/audit-plugin';

export const DBM_MARIADB_GRAPHS: GraphDefinition[] = [
  ...DBM_MARIADB_ARIA_ENGINE_GRAPHS,
  ...DBM_MARIADB_COLUMNSTORE_GRAPHS,
  ...DBM_MARIADB_THREAD_POOL_GRAPHS,
  ...DBM_MARIADB_QUERY_CACHE_GRAPHS,
  ...DBM_MARIADB_SPIDER_ENGINE_GRAPHS,
  ...DBM_MARIADB_AUDIT_PLUGIN_GRAPHS,
];
