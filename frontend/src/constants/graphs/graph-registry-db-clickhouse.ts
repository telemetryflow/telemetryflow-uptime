import type { GraphDefinition } from "./types";

import { DBM_CLICKHOUSE_OVERVIEW_GRAPHS } from "./db-clickhouse/overview";
import { DBM_CLICKHOUSE_QUERY_ANALYTICS_GRAPHS } from "./db-clickhouse/query-analytics";
import { DBM_CLICKHOUSE_MERGETREE_GRAPHS } from "./db-clickhouse/mergetree-tables";
import { DBM_CLICKHOUSE_MERGE_ACTIVITY_GRAPHS } from "./db-clickhouse/merge-activity";
import { DBM_CLICKHOUSE_MUTATIONS_GRAPHS } from "./db-clickhouse/mutations";
import { DBM_CLICKHOUSE_REPLICATION_GRAPHS } from "./db-clickhouse/replication";
import { DBM_CLICKHOUSE_CLUSTER_GRAPHS } from "./db-clickhouse/cluster";
import { DBM_CLICKHOUSE_STORAGE_GRAPHS } from "./db-clickhouse/storage-disk";
import { DBM_CLICKHOUSE_DICTIONARY_GRAPHS } from "./db-clickhouse/dictionaries";

// ─────────────────────────────────────────────────────────────────────────────
// NON-COLLECTED METRICS — DO NOT WIRE THESE INTO A SECTION'S GRAPH_IDS
// ─────────────────────────────────────────────────────────────────────────────
// The TFO-Agent does not currently emit the following ClickHouse metric groups,
// so the defs below target metric names that have NO rows in the
// `db_clickhouse_metrics` table. Wiring them into a section renders a
// permanently-empty ("blank") panel. They are intentionally RETAINED (not
// deleted) so that when the corresponding collectors are enabled the panels
// light up with zero registry work — but they must stay UNWIRED until then.
//
// Verified against: SELECT DISTINCT metric_name FROM telemetryflow_db.db_clickhouse_metrics
// Collected groups: async, cluster, columns, disk, events (except ZooKeeper*),
//                   merge, mergetree, mutation, system
// NOT collected:    query_log.*, replica.*, dictionary.*, events.ZooKeeper*
//
// Non-collected defs (keep, but never add to a *Section GRAPH_IDS):
//   DBM10205 (replica.absolute_delay)      DBM10208 (query_log.duration_ms_*)
//   DBM10210 (events.ZooKeeper*)           DBM10211 (query_log.count)
//   DBM10401–DBM10406 (query_log.*)        DBM10420–DBM10423 (replica.*)
//   DBM10428–DBM10432 (dictionary.*)
// The searchable "All ClickHouse Metrics" section is data-driven and therefore
// naturally excludes these (they simply never appear in the metric-name list).
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Graph Registry — CLICKHOUSE
 *
 * Aggregated from per-section files under ./db-clickhouse/*.
 * Order preserved identical to the original single-array definition.
 */
export const DBM_CLICKHOUSE_GRAPHS: GraphDefinition[] = [
  ...DBM_CLICKHOUSE_OVERVIEW_GRAPHS,
  ...DBM_CLICKHOUSE_QUERY_ANALYTICS_GRAPHS,
  ...DBM_CLICKHOUSE_MERGETREE_GRAPHS,
  ...DBM_CLICKHOUSE_MERGE_ACTIVITY_GRAPHS,
  ...DBM_CLICKHOUSE_MUTATIONS_GRAPHS,
  ...DBM_CLICKHOUSE_REPLICATION_GRAPHS,
  ...DBM_CLICKHOUSE_CLUSTER_GRAPHS,
  ...DBM_CLICKHOUSE_STORAGE_GRAPHS,
  ...DBM_CLICKHOUSE_DICTIONARY_GRAPHS,
];
