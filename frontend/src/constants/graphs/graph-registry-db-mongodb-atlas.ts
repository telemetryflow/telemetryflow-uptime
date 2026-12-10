/**
 * Graph Registry — MongoDB Atlas (DBM)
 *
 * Aggregated from per-section files under ./db-mongodb-atlas/*.
 * Order preserved identical to the original single-array definition.
 */

import type { GraphDefinition } from "./types";

import { DBM_MONGODB_ATLAS_PROCESS_METRICS_GRAPHS } from "./db-mongodb-atlas/process-metrics";
import { DBM_MONGODB_ATLAS_CONNECTIONS_GRAPHS } from "./db-mongodb-atlas/connections";
import { DBM_MONGODB_ATLAS_OPCOUNTERS_GRAPHS } from "./db-mongodb-atlas/opcounters";
import { DBM_MONGODB_ATLAS_QUERY_EXECUTOR_GRAPHS } from "./db-mongodb-atlas/query-executor";
import { DBM_MONGODB_ATLAS_DOCUMENT_METRICS_GRAPHS } from "./db-mongodb-atlas/document-metrics";
import { DBM_MONGODB_ATLAS_NETWORK_IO_GRAPHS } from "./db-mongodb-atlas/network-io";
import { DBM_MONGODB_ATLAS_PAGE_FAULTS_GRAPHS } from "./db-mongodb-atlas/page-faults";
import { DBM_MONGODB_ATLAS_JOURNALING_GRAPHS } from "./db-mongodb-atlas/journaling";
import { DBM_MONGODB_ATLAS_INDEX_COUNTERS_GRAPHS } from "./db-mongodb-atlas/index-counters";
import { DBM_MONGODB_ATLAS_TTL_INDEXES_GRAPHS } from "./db-mongodb-atlas/ttl-indexes";
import { DBM_MONGODB_ATLAS_REPLICATION_GRAPHS } from "./db-mongodb-atlas/replication";
import { DBM_MONGODB_ATLAS_SEARCH_FTS_GRAPHS } from "./db-mongodb-atlas/search-fts";
import { DBM_MONGODB_ATLAS_CURSORS_GRAPHS } from "./db-mongodb-atlas/cursors";
import { DBM_MONGODB_ATLAS_ASSERTS_GRAPHS } from "./db-mongodb-atlas/asserts";
import { DBM_MONGODB_ATLAS_GLOBAL_LOCK_GRAPHS } from "./db-mongodb-atlas/global-lock";
import { DBM_MONGODB_ATLAS_WIREDTIGER_CACHE_GRAPHS } from "./db-mongodb-atlas/wiredtiger-cache";
import { DBM_MONGODB_ATLAS_COLLECTIONS_GRAPHS } from "./db-mongodb-atlas/collections";

export const DBM_MONGODB_ATLAS_GRAPHS: GraphDefinition[] = [
  ...DBM_MONGODB_ATLAS_PROCESS_METRICS_GRAPHS,
  ...DBM_MONGODB_ATLAS_CONNECTIONS_GRAPHS,
  ...DBM_MONGODB_ATLAS_OPCOUNTERS_GRAPHS,
  ...DBM_MONGODB_ATLAS_QUERY_EXECUTOR_GRAPHS,
  ...DBM_MONGODB_ATLAS_DOCUMENT_METRICS_GRAPHS,
  ...DBM_MONGODB_ATLAS_NETWORK_IO_GRAPHS,
  ...DBM_MONGODB_ATLAS_PAGE_FAULTS_GRAPHS,
  ...DBM_MONGODB_ATLAS_JOURNALING_GRAPHS,
  ...DBM_MONGODB_ATLAS_INDEX_COUNTERS_GRAPHS,
  ...DBM_MONGODB_ATLAS_TTL_INDEXES_GRAPHS,
  ...DBM_MONGODB_ATLAS_REPLICATION_GRAPHS,
  ...DBM_MONGODB_ATLAS_SEARCH_FTS_GRAPHS,
  ...DBM_MONGODB_ATLAS_CURSORS_GRAPHS,
  ...DBM_MONGODB_ATLAS_ASSERTS_GRAPHS,
  ...DBM_MONGODB_ATLAS_GLOBAL_LOCK_GRAPHS,
  ...DBM_MONGODB_ATLAS_WIREDTIGER_CACHE_GRAPHS,
  ...DBM_MONGODB_ATLAS_COLLECTIONS_GRAPHS,
];
