import type { GraphDefinition } from "../types";

const VIEW = "db-monitoring/timescaledb/TimescaledbInstanceDetailView.vue";
const DS = "db_timescaledb_metrics";

export const DBM_TIMESCALEDB_RETENTION_POLICIES_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Retention Policies (DBM10545–DBM10549)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10545",
    module: "DBM",
    title: "Retention Policy Status",
    component: "RegistryGraphPanel",
    chartType: "stat",
    signalType: "metrics",
    unit: "status",
    description: "Whether retention policies are defined for all hypertables",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-retention-status",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.retention.policy_missing", legend: "Missing Policies" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10546",
    module: "DBM",
    title: "Retention Failures",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "failures",
    description: "Cumulative retention job failures over time",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-retention-failures",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.retention.total_failures", legend: "Total Failures" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10547",
    module: "DBM",
    title: "Retention Last Run Status",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "status",
    description: "Last run status per retention policy (success/failure)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-retention-last-run",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.retention.last_run_status", legendFormat: "{{hypertable}}", seriesKey: "hypertable" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM10548",
    module: "DBM",
    title: "Missing Retention Policies",
    component: "RegistryGraphPanel",
    chartType: "gauge",
    signalType: "metrics",
    unit: "hypertables",
    description: "Number of hypertables without retention policies",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-retention-missing-gauge",
    defaultQueries: [
      { dialect: "tfql", expression: "db.timescaledb.retention.policy_missing", legend: "Missing" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10549",
    module: "DBM",
    title: "Retention Failure Rate",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "failures/s",
    description: "Rate of retention job failures (spikes = data at risk)",
    dataSource: DS,
    view: VIEW,
    position: "tsdb-retention-failure-rate",
    defaultQueries: [
      { dialect: "tfql", expression: "rate(db.timescaledb.retention.total_failures[5m])", legend: "Failures/s" },
    ],
    toggleable: true,
  },

];
