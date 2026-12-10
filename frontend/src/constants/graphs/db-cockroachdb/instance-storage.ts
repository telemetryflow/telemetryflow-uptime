import type { GraphDefinition } from '../types';

export const DBM_COCKROACHDB_INSTANCE_STORAGE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // Instance Detail — Storage Tab (DBM10816–DBM10819)
  // ═══════════════════════════════════════════════════════════════════════════

  {
    graphId: 'DBM10816',
    module: 'DBM',
    title: 'Store Utilization',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'percent',
    description: 'Per-store utilization percentage over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-store-utilization',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.store.utilization_pct', legend: 'Utilization %', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10817',
    module: 'DBM',
    title: 'Store Capacity Breakdown',
    component: 'RegistryGraphPanel',
    chartType: 'stacked-area',
    signalType: 'metrics',
    unit: 'bytes',
    description: 'Per-store used vs available over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-store-capacity',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.store.used', legend: 'Used', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
      { dialect: 'tfql', expression: 'db.cockroachdb.store.available', legend: 'Available', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10818',
    module: 'DBM',
    title: 'Store Range & Lease Count',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'count',
    description: 'Per-store range count and lease count over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-store-range-lease',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.store.range_count', legend: 'Ranges', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
      { dialect: 'tfql', expression: 'db.cockroachdb.store.lease_count', legend: 'Leases', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM10819',
    module: 'DBM',
    title: 'Store Read Amplification',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'reads',
    description: 'RocksDB read amplification per store over time',
    dataSource: 'db_cockroachdb_metrics',
    view: 'db-monitoring/cockroachdb/InstanceDetailView.vue',
    position: 'crdb-instance-read-amplification',
    defaultQueries: [
      { dialect: 'tfql', expression: 'db.cockroachdb.store.read_amplification', legend: 'Read Amp', legendFormat: 'Store {{store_id}}', seriesKey: 'store_id' },
    ],
    toggleable: false,
  },
];
