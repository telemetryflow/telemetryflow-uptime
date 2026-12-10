/**
 * Graph Registry — SQLite3 (DBM)
 * 28 graph definitions covering all agent metrics
 *
 * Categories (by ID range):
 *  DBM11001–DBM11008  Original charts (preserved)
 *  DBM11009–DBM11013  File & storage detail
 *  DBM11014–DBM11017  Page cache & freelist detail
 *  DBM11018–DBM11021  WAL operations detail
 *  DBM11022–DBM11024  Table statistics detail
 *  DBM11025–DBM11028  Integrity & configuration
 */

import type { GraphDefinition } from './types';

import { DBM_SQLITE3_OVERVIEW_CORE_GRAPHS } from './db-sqlite3/overview-core';
import { DBM_SQLITE3_FILE_STORAGE_DETAIL_GRAPHS } from './db-sqlite3/file-storage-detail';
import { DBM_SQLITE3_PAGE_CACHE_FREELIST_GRAPHS } from './db-sqlite3/page-cache-freelist';
import { DBM_SQLITE3_WAL_OPERATIONS_GRAPHS } from './db-sqlite3/wal-operations';
import { DBM_SQLITE3_TABLE_STATISTICS_GRAPHS } from './db-sqlite3/table-statistics';
import { DBM_SQLITE3_INTEGRITY_CONFIG_GRAPHS } from './db-sqlite3/integrity-config';

export const DBM_SQLITE3_GRAPHS: GraphDefinition[] = [
  ...DBM_SQLITE3_OVERVIEW_CORE_GRAPHS,
  ...DBM_SQLITE3_FILE_STORAGE_DETAIL_GRAPHS,
  ...DBM_SQLITE3_PAGE_CACHE_FREELIST_GRAPHS,
  ...DBM_SQLITE3_WAL_OPERATIONS_GRAPHS,
  ...DBM_SQLITE3_TABLE_STATISTICS_GRAPHS,
  ...DBM_SQLITE3_INTEGRITY_CONFIG_GRAPHS,
];
