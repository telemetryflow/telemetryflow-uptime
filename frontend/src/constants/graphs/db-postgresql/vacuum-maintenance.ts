import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_VACUUM_MAINTENANCE_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Vacuum & Maintenance Detail (DBM10135–DBM10136)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10135",
    module: "DBM",
    title: "Table Vacuum & Analyze Activity",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Vacuum and analyze counts per table (manual and auto)",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-table-maintenance",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.table.vacuum_count", legendFormat: "{{tablename}} vacuum", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.autovacuum_count", legendFormat: "{{tablename}} autovacuum", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.analyze_count", legendFormat: "{{tablename}} analyze", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.autoanalyze_count", legendFormat: "{{tablename}} autoanalyze", seriesKey: "tablename" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10136",
    module: "DBM",
    title: "Table Last Maintenance",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "hours",
    description: "Hours since last vacuum/analyze per table (stale tables highlighted)",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/InstanceDetail.vue",
    position: "postgresql-table-last-maintenance",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.table.last_vacuum_ago", legendFormat: "{{tablename}} vacuum", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.last_autovacuum_ago", legendFormat: "{{tablename}} autovacuum", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.last_analyze_ago", legendFormat: "{{tablename}} analyze", seriesKey: "tablename" },
      { dialect: "tfql", expression: "db.postgresql.table.last_autoanalyze_ago", legendFormat: "{{tablename}} autoanalyze", seriesKey: "tablename" },
    ],
    toggleable: true,
  },

];
