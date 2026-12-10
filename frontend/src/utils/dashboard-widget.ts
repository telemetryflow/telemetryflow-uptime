/**
 * dashboard-widget — helpers for the Customize Dashboard builder.
 *
 * Maps registry GraphDefinition entries onto the Widget model, and provides the
 * canonical chart-type option set for the widget pickers. Kept framework-free so
 * it can be unit-tested and reused across the Add-Widget flow + properties panel.
 */
import type {
  Widget,
  WidgetType,
  WidgetQuery,
} from "@/types/dashboard";
import { DEFAULT_WIDGET_SIZES } from "@/types/dashboard";
import type {
  GraphDefinition,
  ChartType,
  SignalType,
  QueryDialect,
} from "@/constants/graphs/types";
import type { SignalSource } from "@/utils/query-templates";

/** Chart type picker option (maps to a WidgetType the renderer understands). */
export interface ChartTypeOption {
  /** WidgetType stored on the widget model. */
  value: WidgetType;
  /** i18n key for the label. */
  labelKey: string;
  /** i18n key for the description. */
  descriptionKey: string;
  /** Carbon icon. */
  icon: string;
}

/**
 * The canonical chart-type set exposed in the builder. Each entry maps to a
 * WidgetType that GraphPanel / DashboardWidget can actually render, so nothing
 * is fabricated. Labels/descriptions are resolved via i18n by the caller.
 */
export const CHART_TYPE_OPTIONS: ChartTypeOption[] = [
  {
    value: "timeseries",
    labelKey: "dashboards.widgetTypes.timeseries.label",
    descriptionKey: "dashboards.widgetTypes.timeseries.description",
    icon: "carbon:chart-line",
  },
  {
    value: "bar",
    labelKey: "dashboards.widgetTypes.bar.label",
    descriptionKey: "dashboards.widgetTypes.bar.description",
    icon: "carbon:chart-bar",
  },
  {
    value: "stat",
    labelKey: "dashboards.widgetTypes.stat.label",
    descriptionKey: "dashboards.widgetTypes.stat.description",
    icon: "carbon:hashtag",
  },
  {
    value: "gauge",
    labelKey: "dashboards.widgetTypes.gauge.label",
    descriptionKey: "dashboards.widgetTypes.gauge.description",
    icon: "carbon:meter",
  },
  {
    value: "pie",
    labelKey: "dashboards.widgetTypes.pie.label",
    descriptionKey: "dashboards.widgetTypes.pie.description",
    icon: "carbon:chart-pie",
  },
  {
    value: "heatmap",
    labelKey: "dashboards.widgetTypes.heatmap.label",
    descriptionKey: "dashboards.widgetTypes.heatmap.description",
    icon: "carbon:heat-map",
  },
  {
    value: "traces",
    labelKey: "dashboards.widgetTypes.scatter.label",
    descriptionKey: "dashboards.widgetTypes.scatter.description",
    icon: "carbon:scatter-matrix",
  },
  {
    value: "table",
    labelKey: "dashboards.widgetTypes.table.label",
    descriptionKey: "dashboards.widgetTypes.table.description",
    icon: "carbon:table",
  },
  {
    value: "text",
    labelKey: "dashboards.widgetTypes.text.label",
    descriptionKey: "dashboards.widgetTypes.text.description",
    icon: "carbon:text-long-paragraph",
  },
];

/** Chart-like widget types that render through an ECharts panel. */
export const CHART_WIDGET_TYPES: ReadonlySet<WidgetType> = new Set<WidgetType>([
  "timeseries",
  "bar",
]);

/** Query dialects the app can actually execute (via useQueryPanel). */
export const QUERY_DIALECT_OPTIONS: Array<{ value: "tfql" | "promql"; labelKey: string }> = [
  { value: "tfql", labelKey: "dashboards.queryEditor.dialect.tfql" },
  { value: "promql", labelKey: "dashboards.queryEditor.dialect.promql" },
];

/** Signal sources for a query row. */
export const QUERY_TYPE_OPTIONS: Array<{ value: SignalSource; labelKey: string }> = [
  { value: "metric", labelKey: "dashboards.queryEditor.type.metric" },
  { value: "log", labelKey: "dashboards.queryEditor.type.log" },
  { value: "trace", labelKey: "dashboards.queryEditor.type.trace" },
];

/** Map a registry ChartType onto a renderable WidgetType. */
export function chartTypeToWidgetType(chartType: ChartType): WidgetType {
  switch (chartType) {
    case "timeseries":
    case "stacked-area":
    case "sparkline":
      return "timeseries";
    case "bar":
    case "mini-bars":
      return "bar";
    case "gauge":
    case "progress":
      return "gauge";
    case "stat":
      return "stat";
    case "heatmap":
      return "heatmap";
    case "donut":
      return "pie";
    case "scatter":
      return "traces";
    case "text":
      return "text";
    // topology / waterfall / flamegraph / dynamic have no dashboard renderer —
    // fall back to a time series so the imported queries still show data.
    default:
      return "timeseries";
  }
}

/** Map a registry SignalType onto a query SignalSource. */
export function signalTypeToQueryType(signalType: SignalType): SignalSource {
  if (signalType === "logs") return "log";
  if (signalType === "traces") return "trace";
  return "metric";
}

/** Registry dialects clickhouse/none collapse to tfql for the executable model. */
function normalizeDialect(dialect: QueryDialect): "tfql" | "promql" {
  return dialect === "promql" ? "promql" : "tfql";
}

/**
 * True when a registry graph has at least one EXECUTABLE query (dialect
 * tfql/promql with a non-empty expression). Graphs whose `defaultQueries` are all
 * descriptive `dialect:"none"` notes get their series from a dedicated page API
 * (e.g. "k8s overview response: cpuByPod (kubernetesApi.getOverview)") and cannot
 * render data through the generic dashboard query pipeline — the Add-Widget
 * import flow warns about this so "No data returned" is never a silent surprise.
 */
export function hasExecutableQuery(def: GraphDefinition): boolean {
  return (def.defaultQueries ?? []).some(
    (q) => q.dialect !== "none" && q.expression.trim() !== "",
  );
}

/**
 * Build a Widget draft (without id) from a registry GraphDefinition. Only real
 * registry data is used — no fabrication.
 */
export function graphDefinitionToWidget(
  def: GraphDefinition,
): Omit<Widget, "id"> {
  const type = chartTypeToWidgetType(def.chartType);
  const queryType = signalTypeToQueryType(def.signalType);

  const queries: WidgetQuery[] = (def.defaultQueries ?? []).map((q) => ({
    type: queryType,
    query: q.expression,
    dialect: normalizeDialect(q.dialect),
    legend: q.legend || undefined,
    legendFormat: q.legendFormat || undefined,
    seriesKey: q.seriesKey || undefined,
    enabled: true,
  }));

  return {
    type,
    position: { ...DEFAULT_WIDGET_SIZES[type] },
    queries,
    options: {
      title: def.title,
      description: def.description,
      unit: def.unit,
      widgetId: def.graphId,
      signal: def.signalType,
    },
  };
}
