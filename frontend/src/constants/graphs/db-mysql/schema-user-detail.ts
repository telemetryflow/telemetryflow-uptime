import type { GraphDefinition } from "../types";

export const DBM_MYSQL_SCHEMA_USER_DETAIL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Schema & User Detail (DBM10031–DBM10033)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10031",
    module: "DBM",
    title: "Schema Rows & Auto Increment",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "rows",
    description: "Table row counts and auto-increment usage percentage",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/schema-browser.vue",
    position: "mysql-schema-rows",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.schema.rows", legendFormat: "{{table}}", seriesKey: "table" },
      { dialect: "tfql", expression: "db.mysql.schema.auto_increment_usage", legendFormat: "{{table}} AI%", seriesKey: "table" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10032",
    module: "DBM",
    title: "User Activity",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Per-user select, update, rows read, rows written",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-user-activity",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.userstats.select_commands", legendFormat: "{{user}} select", seriesKey: "user" },
      { dialect: "tfql", expression: "db.mysql.userstats.update_commands", legendFormat: "{{user}} update", seriesKey: "user" },
      { dialect: "tfql", expression: "db.mysql.userstats.rows_read", legendFormat: "{{user}} read", seriesKey: "user" },
      { dialect: "tfql", expression: "db.mysql.userstats.rows_written", legendFormat: "{{user}} written", seriesKey: "user" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10033",
    module: "DBM",
    title: "User Connections",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "connections",
    description: "Per-user concurrent and total connections",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-user-connections",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.userstats.concurrent_connections", legendFormat: "{{user}} concurrent", seriesKey: "user" },
      { dialect: "tfql", expression: "db.mysql.userstats.total_connections", legendFormat: "{{user}} total", seriesKey: "user" },
    ],
    toggleable: true,
  },
];
