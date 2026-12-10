import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_REPLICATION_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Replication Detail (DBM10119–DBM10121)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10119",
    module: "DBM",
    title: "Replication Slot Status",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "bytes",
    description: "Replication slot activity and retained WAL bytes",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/ReplicationView.vue",
    position: "postgresql-repl-slots",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.replication.slot.active", legendFormat: "{{slot_name}}", seriesKey: "slot_name" },
      { dialect: "tfql", expression: "db.postgresql.replication.slot.retain_bytes", legendFormat: "{{slot_name}} retained", seriesKey: "slot_name" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10120",
    module: "DBM",
    title: "Subscription Lag",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "seconds",
    description: "Logical replication subscription lag",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/ReplicationView.vue",
    position: "postgresql-subscription-lag",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.subscription.lag_sec", legendFormat: "{{subscription}}", seriesKey: "subscription" },
    ],
    toggleable: true,
  },

];
