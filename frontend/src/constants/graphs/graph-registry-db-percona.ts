import type { GraphDefinition } from "./types";

import { DBM_PERCONA_LEGACY_GRAPHS } from "./db-percona/legacy";
import { DBM_PERCONA_QRT_GRAPHS } from "./db-percona/qrt";
import { DBM_PERCONA_PXC_GRAPHS } from "./db-percona/pxc";
import { DBM_PERCONA_THREAD_POOL_GRAPHS } from "./db-percona/thread-pool";
import { DBM_PERCONA_XTRABACKUP_GRAPHS } from "./db-percona/xtrabackup";
import { DBM_PERCONA_AUDIT_GRAPHS } from "./db-percona/audit";
import { DBM_PERCONA_USER_STATS_GRAPHS } from "./db-percona/user-stats";

/**
 * Graph Registry — PERCONA (Percona Server / XtraDB Cluster for MySQL)
 *
 * Aggregated from per-section files under ./db-percona/*.
 * Order preserved identical to the original single-array definition.
 */
export const DBM_PERCONA_GRAPHS: GraphDefinition[] = [
  ...DBM_PERCONA_LEGACY_GRAPHS,
  ...DBM_PERCONA_QRT_GRAPHS,
  ...DBM_PERCONA_PXC_GRAPHS,
  ...DBM_PERCONA_THREAD_POOL_GRAPHS,
  ...DBM_PERCONA_XTRABACKUP_GRAPHS,
  ...DBM_PERCONA_AUDIT_GRAPHS,
  ...DBM_PERCONA_USER_STATS_GRAPHS,
];
