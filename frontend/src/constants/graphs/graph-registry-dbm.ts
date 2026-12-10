/**
 * Graph Registry — DB MONITORING INVENTORY (INV)
 * 6 graph definitions
 */

import type { GraphDefinition } from './types';
import { INV_INVENTORY_GRAPHS } from './dbm/inventory';

export const INV_GRAPHS: GraphDefinition[] = [
  ...INV_INVENTORY_GRAPHS,
  {
    graphId: "DBM10850",
    module: "DBM",
    title: "Database Fleet by Engine",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "instances",
    description: "Monitored database instance count grouped by engine.",
    dataSource: "database_instances",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT database_instances BY engine", seriesKey: "engine" }],
    view: "monitoring/database/inventory/fleet.vue",
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "DBM10851",
    module: "DBM",
    title: "Databases by Environment",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "instances",
    description: "Monitored database instance count grouped by environment.",
    dataSource: "database_instances",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT database_instances BY environment", seriesKey: "environment" }],
    view: "monitoring/database/inventory/index.vue",
    position: "charts",
    toggleable: true,
  },
];
