import type { GraphDefinition } from "../types";

// Drawer (right-panel) charts for a single NATS JetStream instance. Separate
// IDs from the overview/detail surfaces so a drawer chart never duplicates a
// widget-id already rendered on the same page (overview uses NTJ10001).
export const NTJ_INSTANCE_DRAWER_GRAPHS: GraphDefinition[] = [
  {
    graphId: "NTJ10006",
    module: "NTJ",
    title: "Messages Stored",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "msg",
    description: "Total messages persisted across streams over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.js.messages' AGGREGATE sum(value) BY stream", legendFormat: "{{stream}}", seriesKey: "stream" },
    ],
    view: "monitoring/queue/nats-jetstream/components/JetstreamInstanceDetailPanel.vue",
    position: "drawer-messages-stored",
    toggleable: false,
  },
  {
    graphId: "NTJ10007",
    module: "NTJ",
    title: "Bytes Stored",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "B",
    description: "Total bytes persisted across streams over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.js.bytes' AGGREGATE sum(value) BY stream", legendFormat: "{{stream}}", seriesKey: "stream" },
    ],
    view: "monitoring/queue/nats-jetstream/components/JetstreamInstanceDetailPanel.vue",
    position: "drawer-bytes-stored",
    toggleable: false,
  },
  {
    graphId: "NTJ10008",
    module: "NTJ",
    title: "Pending Messages",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "msg",
    description: "Pending (unacknowledged) messages over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.js.pending' AGGREGATE max(value) BY consumer", legendFormat: "{{consumer}}", seriesKey: "consumer" },
    ],
    view: "monitoring/queue/nats-jetstream/components/JetstreamInstanceDetailPanel.vue",
    position: "drawer-pending",
    toggleable: false,
  },
  {
    graphId: "NTJ10009",
    module: "NTJ",
    title: "Acks Per Sec",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ack/s",
    description: "Consumer acknowledgements per second over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.js.ack_per_sec' AGGREGATE avg(value) BY consumer", legendFormat: "{{consumer}}", seriesKey: "consumer" },
    ],
    view: "monitoring/queue/nats-jetstream/components/JetstreamInstanceDetailPanel.vue",
    position: "drawer-acks",
    toggleable: false,
  },
];
