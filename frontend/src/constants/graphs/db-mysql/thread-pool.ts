import type { GraphDefinition } from "../types";

export const DBM_MYSQL_THREAD_POOL_GRAPHS: GraphDefinition[] = [
  // ═══════════════════════════════════════════════════════════════
  // Thread Pool (DBM10028)
  // ═══════════════════════════════════════════════════════════════

  {
    graphId: "DBM10028",
    module: "DBM",
    title: "Thread Pool",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "threads",
    description: "Thread pool active, idle, high-priority threads and utilization",
    dataSource: "db_mysql_metrics",
    view: "db-monitoring/mysql/overview.vue",
    position: "mysql-threadpool",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mysql.threadpool.active_threads", legend: "Active" },
      { dialect: "tfql", expression: "db.mysql.threadpool.idle_threads", legend: "Idle" },
      { dialect: "tfql", expression: "db.mysql.threadpool.utilization", legend: "Utilization %" },
      { dialect: "tfql", expression: "db.mysql.threadpool.queues", legend: "Queue Depth" },
    ],
    toggleable: true,
  },

];
