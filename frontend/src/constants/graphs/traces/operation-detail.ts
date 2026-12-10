import type { GraphDefinition } from "../types";

export const TRC_OPERATION_DETAIL_GRAPHS: GraphDefinition[] = [
  {
    "graphId": "TRC10020",
    "module": "TRC",
    "title": "Latency",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "traces",
    "unit": "ms",
    "description": "Latency",
    "dataSource": "operation.latencyPercentiles",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Derived from OperationMetrics latencyP50/P75/P90/P95/P99/Avg for the selected operation"
      }
    ],
    "view": "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    "position": "trace-op-latency",
    "toggleable": true
  },
  {
    "graphId": "TRC10021",
    "module": "TRC",
    "title": "Error Rate",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "traces",
    "unit": "%",
    "description": "Error Rate",
    "dataSource": "operation.errorRate",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Derived from OperationMetrics.errorRate for the selected operation"
      }
    ],
    "view": "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    "position": "trace-op-error",
    "toggleable": true
  },
  {
    "graphId": "TRC10022",
    "module": "TRC",
    "title": "Request Rate",
    "component": "TimeSeriesChart",
    "chartType": "timeseries",
    "signalType": "traces",
    "unit": "req/s",
    "description": "Request Rate",
    "dataSource": "operation.requestRate",
    "defaultQueries": [
      {
        "dialect": "none",
        "expression": "Derived from OperationMetrics.requestRate for the selected operation"
      }
    ],
    "view": "telemetry/traces/components/TraceOperationDetailDrawer.vue",
    "position": "trace-op-rate",
    "toggleable": true
  },
];
