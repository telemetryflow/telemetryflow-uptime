import type { GraphDefinition } from "../types";

export const DBM_POSTGRESQL_LOCK_WAIT_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Lock & Wait Event Detail (DBM10134–DBM10136)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10134",
    module: "DBM",
    title: "Wait Events",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "count",
    description: "Wait event counts by type (LWLock, Lock, BufferPin, Activity, IO, etc.)",
    dataSource: "db_postgresql_metrics",
    view: "db-monitoring/postgresql/PostgreSQLOverview.vue",
    position: "postgresql-wait-events",
    defaultQueries: [
      { dialect: "tfql", expression: "db.postgresql.wait_events.count", legendFormat: "{{event_type}}", seriesKey: "event_type" },
    ],
    toggleable: true,
  },

];
