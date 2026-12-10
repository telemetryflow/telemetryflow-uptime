/**
 * Graph Registry — Deployment Tracking (DEP)
 * 4 graph definitions (Operations → Deployments). BarChart + Donut, in the
 * Home-Overview style. Data is derived client-side from the deployments list.
 */

import type { GraphDefinition } from "./types";

const VIEW = "operations/deployments";

export const DEP_GRAPHS: GraphDefinition[] = [
  {
    graphId: "DEP10001",
    module: "DEP",
    title: "Deployments Over Time",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "count",
    description: "Deployment count per day across services and environments.",
    dataSource: "deployments",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT deployments BY day", seriesKey: "day" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "DEP10002",
    module: "DEP",
    title: "Deployment Status",
    component: "DonutChart",
    chartType: "donut",
    signalType: "mixed",
    unit: "count",
    description: "Share of deployments by outcome (success, failed, running, rolled back).",
    dataSource: "deployments",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT deployments BY status", seriesKey: "status" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: false,
  },
  {
    graphId: "DEP10003",
    module: "DEP",
    title: "Deployments by Provider",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "count",
    description: "Deployment count per source provider (GitHub, GitLab, Jenkins, …).",
    dataSource: "deployments",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT deployments BY provider", seriesKey: "provider" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "DEP10004",
    module: "DEP",
    title: "Deployments by Environment",
    component: "DonutChart",
    chartType: "donut",
    signalType: "mixed",
    unit: "count",
    description: "Share of deployments by target environment.",
    dataSource: "deployments",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT deployments BY environment", seriesKey: "environment" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: false,
  },
  {
    graphId: "DEP10101",
    module: "DEP",
    title: "Deployments by Environment",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "deploys",
    description: "Deployment count per target environment.",
    dataSource: "deployments",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT deployments BY environment", seriesKey: "environment" }],
    view: "operations/deployments/environments.vue",
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "DEP10102",
    module: "DEP",
    title: "Deployment Timeline",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "deploys",
    description: "Deployment count bucketed per day.",
    dataSource: "deployments",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT deployments BY bucket(time, 1d)", seriesKey: "time" }],
    view: "operations/deployments/timeline.vue",
    position: "charts",
    toggleable: true,
  },
];
