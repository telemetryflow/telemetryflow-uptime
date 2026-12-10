import type { GraphDefinition } from "../types";

// Overview (list page) charts for NATS JetStream. Kept on their OWN ids so the
// overview never collides with the detail block (NTJ10001–10005, streams.ts)
// or the instance drawer (NTJ10006–10009, instance-drawer.ts).
export const NTJ_OVERVIEW_GRAPHS: GraphDefinition[] = [
  {
    graphId: "NTJ10010",
    module: "NTJ",
    title: "Throughput",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "msg/s",
    description: "JetStream message throughput across all streams over time",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'nats.jetstream.stream.messages' AGGREGATE rate(value) BY stream", legendFormat: "{{stream}}", seriesKey: "stream" },
    ],
    view: "monitoring/queue/nats-jetstream/OverviewView.vue",
    position: "overview-throughput",
    toggleable: true,
  },
  {
    graphId: "NTJ10011",
    module: "NTJ",
    title: "Top Contributors",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "msg",
    description: "Largest streams by message count",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'nats.jetstream.stream.messages' AGGREGATE max(value) BY stream SORT desc LIMIT 8", legendFormat: "{{stream}}", seriesKey: "stream" },
    ],
    view: "monitoring/queue/nats-jetstream/components/JetstreamCharts.vue",
    position: "overview-top",
    toggleable: false,
  },
];
