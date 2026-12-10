import type { GraphDefinition } from "../types";

export const DBM_MSSQL_AGENT_JOBS_GRAPHS: GraphDefinition[] = [
  // ── Agent Jobs ────────────────────────────────────────────────────────

  {
    graphId: "DBM10729",
    module: "DBM",
    title: "Agent Job Run Duration",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "s",
    description: "Duration of last SQL Agent job run in seconds",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-agent-job-duration",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.agent_job.run_duration_seconds", legendFormat: "{{ mssql_agent_job }}" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10730",
    module: "DBM",
    title: "Agent Job Failures",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "",
    description: "SQL Agent jobs that failed on last run",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-agent-job-failures",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.agent_job.failed", legendFormat: "{{ mssql_agent_job }}" },
    ],
    toggleable: false,
  },

];
