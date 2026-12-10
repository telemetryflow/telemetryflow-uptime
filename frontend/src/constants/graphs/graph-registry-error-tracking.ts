/**
 * Graph Registry — Error Tracking (ERR)
 * 4 graph definitions (Operations → Error Tracking). BarChart + Donut, in the
 * Home-Overview style. Data is derived client-side from the issues list.
 */

import type { GraphDefinition } from "./types";

const VIEW = "operations/error-tracking";

export const ERR_GRAPHS: GraphDefinition[] = [
  {
    graphId: "ERR10001",
    module: "ERR",
    title: "Events Over Time",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "count",
    description: "Error event volume per day across issues.",
    dataSource: "error_events",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT error_events BY day", seriesKey: "day" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "ERR10002",
    module: "ERR",
    title: "Issues by Level",
    component: "DonutChart",
    chartType: "donut",
    signalType: "mixed",
    unit: "count",
    description: "Share of issues by severity level (fatal, error, warning, info, debug).",
    dataSource: "error_issues",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT error_issues BY level", seriesKey: "level" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: false,
  },
  {
    graphId: "ERR10003",
    module: "ERR",
    title: "Issues by State",
    component: "DonutChart",
    chartType: "donut",
    signalType: "mixed",
    unit: "count",
    description: "Share of issues by triage state (unresolved, resolved, ignored, regressed).",
    dataSource: "error_issues",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT error_issues BY state", seriesKey: "state" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: false,
  },
  {
    graphId: "ERR10004",
    module: "ERR",
    title: "Top Services by Issues",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "count",
    description: "Issue count per service (top offenders).",
    dataSource: "error_issues",
    defaultQueries: [
      { dialect: "tfql", expression: "COUNT error_issues BY service", seriesKey: "service" },
    ],
    view: VIEW,
    position: "charts",
    toggleable: true,
  },
  {
    graphId: "ERR10101",
    module: "ERR",
    title: "Error Performance Trend",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "events",
    description: "Error-event volume bucketed over time.",
    dataSource: "error_events",
    defaultQueries: [{ dialect: "tfql", expression: "COUNT error_events BY bucket(time, 1h)", seriesKey: "time" }],
    view: "monitoring/error-tracking/performance.vue",
    position: "charts",
    toggleable: true,
  },
];
