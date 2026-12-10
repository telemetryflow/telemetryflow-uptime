import type { GraphDefinition } from '../types';

export const DBM_COCKROACHDB_INSTANCE_RANGES_REPLICATION_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // Instance Detail — Ranges & Replication Tab (DBM10812–DBM10815)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10812',
    module: 'DBM',
    title: 'Range Distribution',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ranges',
    description: 'Total ranges, total replicas, and node-level ranges',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-range-distribution',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.total', legend: 'Total Ranges' },
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.total_replicas', legend: 'Total Replicas' },
      { dialect: 'tfql', expression: 'db.cockroachdb.node.total_ranges', legend: 'Node Ranges' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10813',
    module: 'DBM',
    title: 'Replication Health',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'ranges',
    description: 'Under-replicated and unavailable ranges for this instance',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-replication-health',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.under_replicated', legend: 'Under-Replicated' },
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.unavailable', legend: 'Unavailable' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10814',
    module: 'DBM',
    title: 'Leaseholder Count per Node',
    component: 'RegistryGraphPanel',
    chartType: 'bar',
    signalType: 'metrics',
    unit: 'leases',
    description: 'Leaseholder distribution across nodes',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-leaseholders',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.ranges.leaseholder_count', legend: 'Leaseholders', legendFormat: 'Node {{lease_holder}}', seriesKey: 'lease_holder' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10815',
    module: 'DBM',
    title: 'Node Leaseholders & Replicas',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Node-level leaseholder and replica counts over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-node-lease-replicas',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.node.leaseholders', legend: 'Leaseholders' },
      { dialect: 'tfql', expression: 'db.cockroachdb.node.replicas', legend: 'Replicas' },
    ],
    toggleable: false,
  },

];
