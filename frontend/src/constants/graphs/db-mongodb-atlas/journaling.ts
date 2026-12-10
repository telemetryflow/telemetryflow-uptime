import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_JOURNALING_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Journaling ──────────────────────────────────────────────────
  {
    graphId: "DBM11816",
    module: "DBM",
    title: "Atlas Journal Commits",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "commits/s",
    description: "Journal commits and write data volume on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-journal-commits",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.journal.commits", legend: "Commits" },
      { dialect: "tfql", expression: "mongodb.atlas.journal.write_data_files", legend: "Write Data Files" },
    ],
    toggleable: false,
  },
  {
    graphId: "DBM11817",
    module: "DBM",
    title: "Atlas Journal Write Volume",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "MB/s",
    description: "Megabytes written to journal on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-journal-write-volume",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.journal.write_mb", legend: "Journal Write MB" },
    ],
    toggleable: false,
  },

];
