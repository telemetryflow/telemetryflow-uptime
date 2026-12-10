import type { GraphDefinition } from "./types";

/**
 * Graph Registry — Cardinality (CRD)
 *
 * Client-side derived visualizations for the Cardinality Explorer. Both charts
 * are computed in the browser from the profiles list returned by
 * `/api/v2/cardinality/profiles` — a tier distribution and a per-capability
 * column count. Grouped under a single TfoSectionCard in the view.
 */
export const CRD_GRAPHS: GraphDefinition[] = [
  {
    graphId: "CRD10001",
    module: "CRD",
    title: "Columns by Tier",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Distribution of profiled columns across the five cardinality tiers (T1 key → T5 sampled).",
    dataSource: "cardinality.profiles",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT tier, count() AS columns FROM cardinality_profiles GROUP BY tier ORDER BY tier",
        legendFormat: "{{tier}}",
        seriesKey: "tier",
      },
    ],
    view: "cardinality/index.vue",
    position: "overview-trends",
    toggleable: true,
  },
  {
    graphId: "CRD10002",
    module: "CRD",
    title: "Columns by Collector Capability",
    component: "BarChart",
    chartType: "bar",
    signalType: "metrics",
    unit: "count",
    description:
      "Profiled columns grouped by the TFO-Agent collector capability that feeds the table.",
    dataSource: "cardinality.profiles",
    defaultQueries: [
      {
        dialect: "clickhouse",
        expression:
          "SELECT collector_capability, count() AS columns FROM obs_catalog_columns GROUP BY collector_capability ORDER BY columns DESC",
        legendFormat: "{{collector_capability}}",
        seriesKey: "collector_capability",
      },
    ],
    view: "cardinality/index.vue",
    position: "overview-trends",
    toggleable: true,
  },
];
