import type { GraphDefinition } from "../types";

export const DBM_MONGODB_ATLAS_PAGE_FAULTS_GRAPHS: GraphDefinition[] = [
  // ─── Atlas Page Faults ─────────────────────────────────────────────────
  {
    graphId: "DBM11815",
    module: "DBM",
    title: "Atlas Page Faults",
    component: "RegistryGraphPanel",
    chartType: "timeseries",
    signalType: "metrics",
    unit: "faults/s",
    description: "Page fault rate indicating memory pressure on Atlas",
    dataSource: "db_mongodb_atlas_metrics",
    view: "db-monitoring/mongodb-atlas/MongodbAtlasOverviewView.vue",
    position: "atlas-page-faults",
    defaultQueries: [
      { dialect: "tfql", expression: "mongodb.atlas.extra_info.page_faults", legend: "Page Faults" },
    ],
    toggleable: false,
  },

];
