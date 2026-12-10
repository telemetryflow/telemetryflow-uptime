import type { GraphDefinition } from "../types";

export const DBM_MSSQL_FILE_IO_GRAPHS: GraphDefinition[] = [
  // ── File I/O Detail ───────────────────────────────────────────────────

  {
    graphId: "DBM10714",
    module: "DBM",
    title: "File I/O Throughput",
    component: "RegistryGraphPanel",
    chartType: "stacked-area",
    signalType: "metrics",
    unit: "MB",
    description: "Data read and written per database file",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-file-io-throughput",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.fileio.mb_read", legendFormat: "{{ mssql_database }} Read" },
      { dialect: "tfql", expression: "db.mssql.fileio.mb_written", legendFormat: "{{ mssql_database }} Write" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10715",
    module: "DBM",
    title: "File I/O Operations",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "",
    description: "Number of read and write operations per database file",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-file-io-ops",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.fileio.num_reads", legendFormat: "{{ mssql_database }} Reads" },
      { dialect: "tfql", expression: "db.mssql.fileio.num_writes", legendFormat: "{{ mssql_database }} Writes" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10716",
    module: "DBM",
    title: "File I/O Total Stall Time",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "ms",
    description: "Total read and write stall time per database file",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-file-io-total-stall",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.fileio.read_stall_ms", legendFormat: "{{ mssql_database }} Read" },
      { dialect: "tfql", expression: "db.mssql.fileio.write_stall_ms", legendFormat: "{{ mssql_database }} Write" },
    ],
    toggleable: true,
  },
  {
    graphId: "DBM10717",
    module: "DBM",
    title: "Database File Sizes",
    component: "RegistryGraphPanel",
    chartType: "bar",
    signalType: "metrics",
    unit: "MB",
    description: "Size of each database file in megabytes",
    dataSource: "db_mssql_metrics",
    view: "db-monitoring/mssql/MssqlInstanceDetailView.vue",
    position: "mssql-file-sizes",
    defaultQueries: [
      { dialect: "tfql", expression: "db.mssql.fileio.size_mb", legendFormat: "{{ mssql_database }}" },
    ],
    toggleable: true,
  },

];
