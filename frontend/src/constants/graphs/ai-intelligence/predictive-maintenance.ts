import type { GraphDefinition } from "../types";

export const PRM_PREDICTIVE_GRAPHS: GraphDefinition[] = [
  // │ PREDICTIVE MAINTENANCE (PRM) — 4 graphs
  // └──────────────────────────────────────────────────────────────────────────────
  {
    graphId: "PRM10001",
    module: "PRM",
    title: "Failure Probability Timeline",
    component: "TimeseriesChart",
    chartType: "timeseries",
    signalType: "mixed",
    unit: "%",
    description: "Failure probability over time per resource",
    dataSource: "clickhouse",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH predictions AGGREGATE avg(failure_probability) BY resource_identifier",
        legendFormat: "{{resource_identifier}}",
        seriesKey: "resource_identifier",
      },
    ],
    view: "ai-intelligence/predictive-maintenance/index.vue",
    position: "main",
    toggleable: true,
  },
  {
    graphId: "PRM10002",
    module: "PRM",
    title: "Health Score Timeline",
    component: "TimeseriesChart",
    chartType: "timeseries",
    signalType: "mixed",
    unit: "/100",
    description: "Resource health score over time",
    dataSource: "clickhouse",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH predictions AGGREGATE avg(health_score) BY resource_identifier",
        legendFormat: "{{resource_identifier}}",
        seriesKey: "resource_identifier",
      },
    ],
    view: "ai-intelligence/predictive-maintenance/index.vue",
    position: "main",
    toggleable: true,
  },
  {
    graphId: "PRM10003",
    module: "PRM",
    title: "Health Score by Resource",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "/100",
    description: "Current average health score per resource",
    dataSource: "clickhouse",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH predictions AGGREGATE avg(health_score) GROUP BY resource_type ORDER BY avg(health_score) ASC",
        legendFormat: "{{resource_type}}",
        seriesKey: "resource_type",
      },
    ],
    view: "ai-intelligence/predictive-maintenance/index.vue",
    position: "main",
    toggleable: true,
  },
  {
    graphId: "PRM10004",
    module: "PRM",
    title: "Prediction Horizon Risk",
    component: "BarChart",
    chartType: "bar",
    signalType: "mixed",
    unit: "%",
    description: "Average failure probability by prediction horizon",
    dataSource: "clickhouse",
    defaultQueries: [
      {
        dialect: "tfql",
        expression: "FETCH predictions AGGREGATE avg(failure_probability) GROUP BY horizon",
        legendFormat: "{{horizon}}",
        seriesKey: "horizon",
      },
    ],
    view: "ai-intelligence/predictive-maintenance/index.vue",
    position: "main",
    toggleable: true,
  },
  {
    "graphId": "AIN10002",
    "module": "PRM",
    "title": "Prediction Timeline — Failure Probability & Health Score",
    "component": "BarChart",
    "chartType": "bar",
    "signalType": "mixed",
    "unit": "",
    "description": "Prediction Timeline — Failure Probability & Health Score",
    "dataSource": "predictionTimeline",
    "defaultQueries": [
      {
        "dialect": "tfql",
        "expression": "FETCH predictions AGGREGATE avg(failure_probability) BY bucket",
        "legendFormat": "Failure Probability",
        "seriesKey": "bucket"
      },
      {
        "dialect": "tfql",
        "expression": "FETCH predictions AGGREGATE avg(health_score) BY bucket",
        "legendFormat": "Health Score",
        "seriesKey": "bucket"
      }
    ],
    "view": "ai-intelligence/predictive-maintenance/components/PredictionTimeline.vue",
    "position": "prediction-timeline",
    "toggleable": true
  },
];
