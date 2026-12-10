import type { AiContextDef } from "./types";

// Cardinality Observability — dimension cost/tiering under /signals/cardinality.
export const cardinalityContexts = [
  { contextType: "cardinality", module: "cardinality", label: "Cardinality", icon: "carbon:chart-multitype", description: "Analyze observability cost & cardinality: column catalog, profiles, tier recommendations (T1–T5), budgets, and cost-guarded moves", enabled: true, aliases: "cardinality cost dimension label attribute tier tiering catalog profiler budget selectivity clickhouse" },
] as const satisfies readonly AiContextDef[];
