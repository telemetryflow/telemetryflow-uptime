import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_INDEX_STATS_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Index Statistics (DBM10131–DBM10133)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10131",
    module: "DBM",
    title: "Index Usage",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ops/s",
    description: "Index scan, read, and fetch rates per index",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-index-usage",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.index.idx_scan[1m])", legendFormat: "{{indexname}}", seriesKey: "indexname" },
      { dialect: "tfql", expression: "rate(db.postgresql.index.idx_tup_read[1m])", legendFormat: "{{indexname}} read", seriesKey: "indexname" },
      { dialect: "tfql", expression: "rate(db.postgresql.index.idx_tup_fetch[1m])", legendFormat: "{{indexname}} fetch", seriesKey: "indexname" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10132",
    module: "DBM",
    title: "Index Bloat & Unused",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "bytes",
    description: "Index bloat percentage and unused space per index",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-index-bloat",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.index.bloat_pct", legendFormat: "{{indexname}}", seriesKey: "indexname" },
      { dialect: "tfql", expression: "db.postgresql.index.unused_bytes", legendFormat: "{{indexname}} unused", seriesKey: "indexname" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10133",
    module: "DBM",
    title: "Index I/O",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "blocks/s",
    description: "Index block reads vs hits per index",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-index-io",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.postgresql.index.idx_blks_read[1m])", legendFormat: "{{indexname}} read", seriesKey: "indexname" },
      { dialect: "tfql", expression: "rate(db.postgresql.index.idx_blks_hit[1m])", legendFormat: "{{indexname}} hit", seriesKey: "indexname" },
    ],
    toggleable: true,
  },

];
