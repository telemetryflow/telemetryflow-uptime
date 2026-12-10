import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_WAL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // WAL Detail (DBM10116–DBM10119)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10116",
    module: "DBM",
    title: "WAL Records & Writes",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "WAL record generation and write rates",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-wal-detail",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.wal.records[1m])", legend: "Records/s" },
      { dialect: "tfql", expression: "rate(db.postgresql.wal.writes[1m])", legend: "Writes/s" },
      { dialect: "tfql", expression: "rate(db.postgresql.wal.fpi[1m])", legend: "Full Page Images/s" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10117",
    module: "DBM",
    title: "WAL I/O Timing",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms/s",
    description: "Time spent writing and syncing WAL files",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-wal-io",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.wal.write_time[1m])", legend: "Write Time" },
      { dialect: "tfql", expression: "rate(db.postgresql.wal.sync_time[1m])", legend: "Sync Time" },
      { dialect: "tfql", expression: "rate(db.postgresql.wal.syncs[1m])", legend: "Sync Count/s" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10118",
    module: "DBM",
    title: "WAL Buffers Full",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Number of times WAL buffers were full (indicates WAL write bottleneck)",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-wal-buffers",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.wal.buffers_full", legend: "Buffers Full" },
    ],
    toggleable: true,
  },

];
