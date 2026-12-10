import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_IO_LATENCY_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // I/O & Latency (DBM11405–DBM11408)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11405', module: 'DBM', title: 'IOPS (Read/Write)', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'iops',
    description: 'Read and write IOPS on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-iops',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReadIOPS', legend: 'Read IOPS' },
      { dialect: 'tfql', expression: 'rds.WriteIOPS', legend: 'Write IOPS' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11406', module: 'DBM', title: 'Latency (Read/Write)', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ms',
    description: 'Average read and write latency on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-latency',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReadLatency', legend: 'Read Latency' },
      { dialect: 'tfql', expression: 'rds.WriteLatency', legend: 'Write Latency' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11407', module: 'DBM', title: 'Disk Throughput (Read/Write)', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'B/s',
    description: 'Disk throughput for read/write operations on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-throughput',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.ReadThroughput', legend: 'Read' },
      { dialect: 'tfql', expression: 'rds.WriteThroughput', legend: 'Write' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11408', module: 'DBM', title: 'Disk Queue Depth', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'ops',
    description: 'Number of outstanding IO requests on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-disk-queue',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.DiskQueueDepth', legend: 'Queue Depth' }],
    toggleable: false,
  },
];
