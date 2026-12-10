import type { GraphDefinition } from '../types';

export const DBM_COCKROACHDB_OVERVIEW_GRAPHS: GraphDefinition[] = [
  // ── Overview: SQL Throughput (DBM10601–DBM10603) ─────────────────────────
  {
    graphId: 'DBM10601',
    module: 'DBM',
    title: 'SQL Query Rate',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'queries/s',
    description: 'SQL query execution rate over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-query-rate',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.queries.rate', legend: 'Queries/s' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10602',
    module: 'DBM',
    title: 'Transaction Rate',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'txn/s',
    description: 'Transaction commit, rollback and restart rates over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-txn-rate',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.txn.commit_rate', legend: 'Commits' },
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.txn.rollback_rate', legend: 'Rollbacks' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10603',
    module: 'DBM',
    title: 'Statement Average Latency',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ns',
    description: 'Average statement latency across top fingerprints',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-latency',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.statement.avg_latency_ns', legend: 'Avg Latency', legendFormat: '{{fingerprint_id}}' },
    ],
    toggleable: false,
  },

  // ── Overview: Storage (DBM10604) ──────────────────────────────────────────
  {
    graphId: 'DBM10604',
    module: 'DBM',
    title: 'Storage Capacity',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Per-store capacity, available, and used bytes',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-storage',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.store.capacity', legend: 'Capacity', legendFormat: '{{store_id}}' },
      { dialect: 'tfql', expression: 'db.cockroachdb.store.available', legend: 'Available', legendFormat: '{{store_id}}' },
      { dialect: 'tfql', expression: 'db.cockroachdb.store.used', legend: 'Used', legendFormat: '{{store_id}}' },
    ],
    toggleable: false,
  },

  // ── Overview: Ranges (DBM10605–DBM10606) ─────────────────────────────────
  {
    graphId: 'DBM10605',
    module: 'DBM',
    title: 'Range Count',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ranges',
    description: 'Total ranges and node-level range count over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-ranges',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.total', legend: 'Total Ranges' },
      { dialect: 'tfql', expression: 'db.cockroachdb.node.total_ranges', legend: 'Node Ranges' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10606',
    module: 'DBM',
    title: 'Leaseholder Distribution',
    component: 'RegistryGraphPanel',
    chartType: 'bar',
    signalType: 'metrics',
    unit: 'leases',
    description: 'Leaseholder count per node',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-leaseholders',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.leaseholder_count', legend: 'Leases', legendFormat: '{{lease_holder}}', seriesKey: 'lease_holder' },
    ],
    toggleable: false,
  },

  // ── Overview: Connections (DBM10607) ─────────────────────────────────────
  {
    graphId: 'DBM10607',
    module: 'DBM',
    title: 'SQL Connections',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'connections',
    description: 'Total, active and idle SQL connections over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-connections',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.connections', legend: 'Total' },
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.connections.active', legend: 'Active' },
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.connections.idle', legend: 'Idle' },
    ],
    toggleable: false,
  },

  // ── Overview: Replication Health (DBM10608) ──────────────────────────────
  {
    graphId: 'DBM10608',
    module: 'DBM',
    title: 'Replication Health',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ranges',
    description: 'Under-replicated and unavailable ranges over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-replication-health',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.under_replicated', legend: 'Under-Replicated' },
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.unavailable', legend: 'Unavailable' },
    ],
    toggleable: false,
  },

  // ── Overview: Node Liveness (DBM10609) ───────────────────────────────────
  {
    graphId: 'DBM10609',
    module: 'DBM',
    title: 'Node Liveness',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'boolean',
    description: 'Node liveness status (1 = live, 0 = dead) over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-node-liveness',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.node.is_live', legend: 'Is Live' },
    ],
    toggleable: false,
  },

  // ── Overview: GC Pause (DBM10610) ────────────────────────────────────────
  {
    graphId: 'DBM10610',
    module: 'DBM',
    title: 'Live Bytes',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Node live data bytes over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-live-bytes',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.node.live_bytes', legend: 'Live Bytes' },
    ],
    toggleable: false,
  },

  // ── Overview: Txn Restarts (DBM10611) ────────────────────────────────────
  {
    graphId: 'DBM10611',
    module: 'DBM',
    title: 'Transaction Restarts',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'restarts',
    description: 'Cumulative transaction restart count over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-txn-restarts',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.sql.txn.restarts', legend: 'Restarts' },
    ],
    toggleable: false,
  },

  // ── Overview: Total Replicas (DBM10612) ──────────────────────────────────
  {
    graphId: 'DBM10612',
    module: 'DBM',
    title: 'Total Replicas',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'replicas',
    description: 'Total replica count and per-node replica count over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/OverviewView.vue',
    position: 'crdb-total-replicas',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.total_replicas', legend: 'Total Replicas' },
      { dialect: 'tfql', expression: 'db.cockroachdb.node.replicas', legend: 'Node Replicas' },
    ],
    toggleable: false,
  },

];
