import type { GraphDefinition } from "../types";

export const DBM_AWS_RDS_AURORA_NETWORK_GRAPHS: GraphDefinition[] = [
  // ─── Network ────────────────────────────────────────────────────────
  {
    graphId: 'DBM11508',
    module: 'DBM',
    title: 'Network Throughput',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'MB/s',
    description: 'Network throughput in and out',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-network',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.NetworkThroughput', legend: 'Throughput' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11518',
    module: 'DBM',
    title: 'Network Receive Throughput',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'MB/s',
    description: 'Network bytes received per second',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-network-rx',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.NetworkReceiveThroughput', legend: 'Rx', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },
  {
    graphId: 'DBM11519',
    module: 'DBM',
    title: 'Network Transmit Throughput',
    component: 'RegistryGraphPanel',
    chartType: 'timeseries',
    signalType: 'metrics',
    unit: 'MB/s',
    description: 'Network bytes transmitted per second',
    dataSource: 'db_aurora_metrics',
    view: 'db-monitoring/aws-rds-aurora/InstanceDetailView.vue',
    position: 'aurora-network-tx',
    defaultQueries: [
      { dialect: 'tfql', expression: 'aurora.NetworkTransmitThroughput', legend: 'Tx', legendFormat: '{{instanceIdentifier}}', seriesKey: 'instanceIdentifier' },
    ],
    toggleable: false,
  },

];
