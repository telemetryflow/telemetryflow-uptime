import type { GraphDefinition } from './types';

import { DBM_TIMESCALEDB_CONNECTIONS_TRANSACTIONS_GRAPHS } from "./db-timescaledb/connections-transactions";
import { DBM_TIMESCALEDB_BLOCKS_CACHE_GRAPHS } from "./db-timescaledb/blocks-cache";
import { DBM_TIMESCALEDB_HYPERTABLE_STORAGE_GRAPHS } from "./db-timescaledb/hypertable-storage";
import { DBM_TIMESCALEDB_CHUNK_MANAGEMENT_GRAPHS } from "./db-timescaledb/chunk-management";
import { DBM_TIMESCALEDB_COMPRESSION_GRAPHS } from "./db-timescaledb/compression";
import { DBM_TIMESCALEDB_CONTINUOUS_AGGREGATES_GRAPHS } from "./db-timescaledb/continuous-aggregates";
import { DBM_TIMESCALEDB_BACKGROUND_JOBS_GRAPHS } from "./db-timescaledb/background-jobs";
import { DBM_TIMESCALEDB_RETENTION_POLICIES_GRAPHS } from "./db-timescaledb/retention-policies";
import { DBM_TIMESCALEDB_DATA_NODES_GRAPHS } from "./db-timescaledb/data-nodes";
import { DBM_TIMESCALEDB_LOCKS_LWLOCKS_GRAPHS } from "./db-timescaledb/locks-lwlocks";
import { DBM_TIMESCALEDB_TIERING_ADVANCED_GRAPHS } from "./db-timescaledb/tiering-advanced";

/**
 * Graph Registry — TimescaleDB (DBM)
 *
 * Aggregated from per-section files under ./db-timescaledb/*.
 * Order preserved identical to the original single-array definition.
 */
export const DBM_TIMESCALEDB_GRAPHS: GraphDefinition[] = [
  ...DBM_TIMESCALEDB_CONNECTIONS_TRANSACTIONS_GRAPHS,
  ...DBM_TIMESCALEDB_BLOCKS_CACHE_GRAPHS,
  ...DBM_TIMESCALEDB_HYPERTABLE_STORAGE_GRAPHS,
  ...DBM_TIMESCALEDB_CHUNK_MANAGEMENT_GRAPHS,
  ...DBM_TIMESCALEDB_COMPRESSION_GRAPHS,
  ...DBM_TIMESCALEDB_CONTINUOUS_AGGREGATES_GRAPHS,
  ...DBM_TIMESCALEDB_BACKGROUND_JOBS_GRAPHS,
  ...DBM_TIMESCALEDB_RETENTION_POLICIES_GRAPHS,
  ...DBM_TIMESCALEDB_DATA_NODES_GRAPHS,
  ...DBM_TIMESCALEDB_LOCKS_LWLOCKS_GRAPHS,
  ...DBM_TIMESCALEDB_TIERING_ADVANCED_GRAPHS,
];
