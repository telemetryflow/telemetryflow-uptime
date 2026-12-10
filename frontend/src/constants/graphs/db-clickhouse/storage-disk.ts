import type { GraphDefinition } from "../types";

export const DBM_CLICKHOUSE_STORAGE_GRAPHS: GraphDefinition[] = [
  // ── Storage / Disk ───────────────────────────────────

  {
    graphId: "DBM10426",
    module: "DBM",
    title: "Disk Usage Percentage",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "%",
    description: "Disk usage percentage per disk",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseStorageView.vue",
    position: "ch-disk-usage-pct",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.disk.used_percent", legend: "Used %", legendFormat: "{{disk}}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10427",
    module: "DBM",
    title: "Disk Space Breakdown",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "bytes",
    description: "Free, total, and unreserved space per disk",
    dataSource: "db_clickhouse_metrics",
    view: "db-monitoring/clickhouse/ClickHouseStorageView.vue",
    position: "ch-disk-space",
    defaultQueries: [
      { dialect: "tfql", expression: "db.clickhouse.disk.free_space", legend: "Free", legendFormat: "{{disk}}" },
      { dialect: "tfql", expression: "db.clickhouse.disk.total_space", legend: "Total", legendFormat: "{{disk}}" },
      { dialect: "tfql", expression: "db.clickhouse.disk.unreserved_space", legend: "Unreserved", legendFormat: "{{disk}}" },
    ],
    toggleable: true,
  },
];
