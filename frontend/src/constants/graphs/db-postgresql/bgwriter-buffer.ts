import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_BGWRITER_BUFFER_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // BGWriter & Buffer Detail (DBM10113–DBM10118)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10113",
    module: "DBM",
    title: "BGWriter Buffers Written",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "buffers/s",
    description: "Buffers written by checkpoint, bgwriter, and backend processes",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-bgwriter-buffers",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.buffers_checkpoint[1m])", legend: "Checkpoint" },
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.buffers_clean[1m])", legend: "BGWriter" },
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.buffers_backend[1m])", legend: "Backend" },
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.buffers_alloc[1m])", legend: "Allocated" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10114",
    module: "DBM",
    title: "BGWriter Checkpoint Timing",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms/s",
    description: "Time spent writing and syncing checkpoints",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-bgwriter-timing",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.checkpoint_write_time[1m])", legend: "Write Time" },
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.checkpoint_sync_time[1m])", legend: "Sync Time" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10115",
    module: "DBM",
    title: "BGWriter Clean Scans",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "scans/s",
    description: "BGWriter max-written clean stops and backend FSYNC calls",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-bgwriter-scans",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.maxwritten_clean[1m])", legend: "Max-written Clean" },
      { dialect: "tfql", expression: "rate(db.postgresql.bgwriter.buffers_backend_fsync[1m])", legend: "Backend FSYNC" },
    ],
    toggleable: true,
  },

];
