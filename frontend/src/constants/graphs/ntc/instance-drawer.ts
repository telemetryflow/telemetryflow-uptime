import type { GraphDefinition } from "../types";

// Drawer (right-panel) charts for a single NATS Core instance. Separate IDs
// from the overview/detail surfaces so a drawer chart never duplicates a
// widget-id already rendered on the same page (overview uses NTC10001).
export const NTC_INSTANCE_DRAWER_GRAPHS: GraphDefinition[] = [
  {
    graphId: "NTC10013",
    module: "NTC",
    title: "Connections",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Active client connections over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.connections' AGGREGATE avg(value) BY server", legendFormat: "{{server}}", seriesKey: "server" },
    ],
    view: "monitoring/queue/nats-core/components/NatsCoreInstanceDetailPanel.vue",
    position: "drawer-connections",
    toggleable: false,
  },
  {
    graphId: "NTC10014",
    module: "NTC",
    title: "Messages Per Sec",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "msg/s",
    description: "Messages in/out per second over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.msgs_per_sec' AGGREGATE avg(value) BY server", legendFormat: "{{server}}", seriesKey: "server" },
    ],
    view: "monitoring/queue/nats-core/components/NatsCoreInstanceDetailPanel.vue",
    position: "drawer-messages",
    toggleable: false,
  },
  {
    graphId: "NTC10015",
    module: "NTC",
    title: "Subscriptions",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Active subscriptions over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.subscriptions' AGGREGATE avg(value) BY server", legendFormat: "{{server}}", seriesKey: "server" },
    ],
    view: "monitoring/queue/nats-core/components/NatsCoreInstanceDetailPanel.vue",
    position: "drawer-subscriptions",
    toggleable: false,
  },
  {
    graphId: "NTC10016",
    module: "NTC",
    title: "Slow Consumers",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Slow consumer events over time (instance drawer)",
    dataSource: "queue_metrics",
    defaultQueries: [
      { dialect: "tfql", expression: "FETCH metrics WHERE metric_name = 'db.nats.slow_consumers' AGGREGATE sum(value) BY server", legendFormat: "{{server}}", seriesKey: "server" },
    ],
    view: "monitoring/queue/nats-core/components/NatsCoreInstanceDetailPanel.vue",
    position: "drawer-slow-consumers",
    toggleable: false,
  },
];
