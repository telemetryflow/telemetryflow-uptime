import type { GraphDefinition } from "../types";

export const TRC_STACK_TRACES_GRAPHS: GraphDefinition[] = [

  // ── Stack Traces (time-based stack profile) ──────────────────────────────────
  {
    graphId: "TRC10017",
    module: "TRC",
    title: "Stack Traces",
    component: "BarChart",
    chartType: "bar",
    signalType: "traces",
    unit: "ms",
    description:
      "Time-based stack profile — call-stack time distributed across the trace timeline, stacked by service (flame graph along the time axis)",
    dataSource: "trace spans bucketed over [minStart, maxEnd] and attributed by service",
    defaultQueries: [
      {
        dialect: "tfql",
        expression:
          "FETCH traces WHERE trace_id = '{{trace_id}}' AGGREGATE sum(duration) BY service_name INTERVAL {{interval}}",
        legendFormat: "{{service_name}}",
        seriesKey: "service_name",
      },
    ],
    view: "telemetry/traces/components/TraceStackTraces.vue",
    position: "stack-traces",
    toggleable: false,
  },

];
