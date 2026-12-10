// =============================================================================
// Queue overview helpers — shared, DRY utilities for every engine overview page
// (kafka / confluent / rabbitmq / mqtt / nats-core / nats-jetstream / pub-sub).
//
// Keeps each OverviewView thin: a categorical bar option for the mandatory
// 2nd graph (built from the engine's existing Top-List data — real, in-memory,
// never a new fetch) and a generic client-side search matcher for the filter.
// =============================================================================
import type { EChartsOption } from "echarts";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

/** Max categories rendered in the overview bar chart. */
const BAR_MAX_ITEMS = 8;

/**
 * Build a categorical bar EChartsOption from a Top-List (label → value).
 * Colours are HEX (ECharts canvas never resolves CSS vars). Does NOT set
 * grid / legend / dataZoom — TfoChart injects the standard TFO bottom stack.
 */
export function barFromTopList(
  items: TopListItem[],
  opts: { color?: string } = {},
): EChartsOption {
  const rows = [...items].slice(0, BAR_MAX_ITEMS);
  const color = opts.color ?? "#3b82f6";
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: rows.map((r) => r.label),
      axisLabel: { interval: 0, rotate: rows.length > 5 ? 30 : 0, hideOverlap: true },
    },
    yAxis: { type: "value" },
    series: [
      {
        type: "bar",
        data: rows.map((r) => r.value),
        itemStyle: { color, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 36,
      },
    ],
  };
}

/**
 * Case-insensitive substring match across a row's serialisable fields.
 * Generic so one matcher drives every engine's table filter without needing
 * per-engine field knowledge; an empty query matches everything.
 */
export function rowMatchesQuery(row: unknown, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  try {
    return JSON.stringify(row ?? "").toLowerCase().includes(needle);
  } catch {
    return true;
  }
}
