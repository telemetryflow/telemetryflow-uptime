import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_CONTINUOUS_AGGREGATES_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Continuous Aggregates (DBM10532–DBM10536)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10532",
    module: "DBM",
    title: "Continuous Aggregate Count",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "caggs",
    description: "Total number of continuous aggregates defined",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cagg-count",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.cagg.count", legend: "Caggs" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10533",
    module: "DBM",
    title: "Materialized-Only Aggregates",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "caggs",
    description: "Continuous aggregates in materialized-only mode",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cagg-materialized-only",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.cagg.materialized_only", legendFormat: "{{cagg}}", seriesKey: "cagg" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10534",
    module: "DBM",
    title: "CAGG Refresh Latency",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "ms",
    description: "Time taken to refresh continuous aggregate materializations",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cagg-refresh-latency",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.job.last_run_duration_seconds", legendFormat: "{{cagg}}", seriesKey: "cagg" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10535",
    module: "DBM",
    title: "CAGG Staleness",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "seconds",
    description: "Time since last successful materialization per CAGG",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cagg-staleness",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.job.next_start_in_seconds", legendFormat: "{{cagg}}", seriesKey: "cagg" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10536",
    module: "DBM",
    title: "CAGG Overview",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "caggs",
    description: "Summary: total vs materialized-only continuous aggregates",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-cagg-overview",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.cagg.count", legend: "Total" },
      { dialect: "tfql", expression: "db.timescaledb.cagg.materialized_only", legend: "Materialized Only" },
    ],
    toggleable: true,
  },

];
