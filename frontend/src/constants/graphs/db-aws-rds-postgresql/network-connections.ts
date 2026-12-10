import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_POSTGRESQL_NETWORK_CONNECTIONS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Network & Connections (DBM11409–DBM11412)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: 'DBM11409', module: 'DBM', title: 'Network Throughput', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'B/s',
    description: 'Network receive and transmit throughput on the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-network',
    defaultQueries: [
      { dialect: 'tfql', expression: 'rds.NetworkReceiveThroughput', legend: 'Receive' },
      { dialect: 'tfql', expression: 'rds.NetworkTransmitThroughput', legend: 'Transmit' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11410', module: 'DBM', title: 'Network Receive Throughput', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'B/s',
    description: 'Network bytes received per second by the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-network-rx',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.NetworkReceiveThroughput', legend: 'Receive' }],
    toggleable: true,
  },
  {
    graphId: 'DBM11411', module: 'DBM', title: 'Network Transmit Throughput', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'B/s',
    description: 'Network bytes transmitted per second by the RDS PostgreSQL instance',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-network-tx',
    defaultQueries: [{ dialect: 'tfql', expression: 'rds.NetworkTransmitThroughput', legend: 'Transmit' }],
    toggleable: true,
  },
  {
    graphId: 'DBM11412', module: 'DBM', title: 'Maximum Used Transaction IDs', component: 'RegistryGraphPanel',
    chartType: 'timeseries', signalType: 'metrics', unit: 'xid',
    description: 'Maximum used transaction IDs — approaching wraparound indicates urgent vacuum need',
    dataSource: 'db_rds_postgresql_metrics', view: 'db-monitoring/aws-rds-postgresql/InstanceDetailView.vue', position: 'rds-pg-xid-age',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aws.rds.postgresql.MaximumUsedTransactionIDs', legend: 'Max Used XID' },
    ],
    toggleable: false,
  },
];
