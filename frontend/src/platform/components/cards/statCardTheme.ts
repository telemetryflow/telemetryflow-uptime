/**
 * Stat-card theme config — the 10 v6 design directions as NAMED themes plus
 * `default` (the current TfoStatCard look). The active theme is config-driven
 * and can be changed at any time; TfoStatCardClassic / TfoStatCardClassicSmall
 * read it as their fallback when no explicit `theme` prop is passed.
 *
 * Switch app-wide:   setStatCardTheme('glass')
 * Per-instance:      <TfoStatCardClassic theme="telemetry-hud" />
 */
import { ref, computed, type Ref, type ComputedRef } from "vue";
import { rt } from "@/config/runtime";

export const STAT_CARD_THEMES = [
  "default", // the current TfoStatCard look (no header bar, left accent rail)
  "classic", // alias of `default` — same current look under the Classic name
  "header-bar", // tinted title bar on top
  "overline", // uppercase overline title, outlined icon tile
  "icon-tile", // prominent accent icon tile
  "glass", // frosted glass surface
  "spectrum-edge", // bold left spectrum stripe
  "telemetry-hud", // corner brackets + monospace
  "gradient-header", // gradient-tinted title bar
  "minimal-framed", // borderless header rule
  "status-rail", // semantic left rail + status dot
  "hero-number", // oversized dominant value
] as const;

export type StatCardTheme = (typeof STAT_CARD_THEMES)[number];

/**
 * Background graph drawn behind the value. `none` = PLAIN (no background) — the
 * plain mode applies to every theme and is the default; a feature flag can flip
 * the app-wide default to a background graph, and any instance can override it
 * via the `graph` prop.
 */
export type StatCardGraph = "none" | "line" | "bar" | "donut";

/** Human labels for a theme picker UI. */
export const STAT_CARD_THEME_LABELS: Record<StatCardTheme, string> = {
  default: "Default",
  classic: "Classic",
  "header-bar": "Header Bar",
  overline: "Overline",
  "icon-tile": "Icon Tile",
  glass: "Glass",
  "spectrum-edge": "Spectrum Edge",
  "telemetry-hud": "Telemetry HUD",
  "gradient-header": "Gradient Header",
  "minimal-framed": "Minimal Framed",
  "status-rail": "Status Rail",
  "hero-number": "Hero Number",
};

export const STAT_CARD_GRAPHS = ["none", "line", "bar", "donut"] as const;

/**
 * Per-feature background-graph mapping — picks the graph style that best fits
 * each product area so a card can simply declare `feature="logs"` and get the
 * right background globally, without each page hardcoding `graph="bar"`.
 *
 * Rationale for the defaults:
 *   • `bar`   — discrete / count-like volumes: Logs, AI (token/call counts),
 *               Audit (event counts), Alerts, Reports, Queue, Events.
 *   • `line`  — continuous trends: Metrics, Traces/APM, Infra, K8s, Uptime,
 *               Network, Cache, Database (default for anything unlisted).
 *   • `donut` — share / ratio / distribution: usage/quota, health breakdowns.
 *
 * The map is keyed by a free-form feature slug (module code or page name); the
 * resolver lower-cases the input so callers may pass `"Logs"`, `"ai-obs"`, etc.
 */
export const STAT_CARD_FEATURE_GRAPH: Record<string, StatCardGraph> = {
  // ── bar: discrete / count-like ──
  logs: "bar",
  log: "bar",
  ai: "bar",
  "ai-obs": "bar",
  aiobs: "bar",
  llm: "bar",
  audit: "bar",
  alerts: "bar",
  alert: "bar",
  reports: "bar",
  report: "bar",
  queue: "bar",
  events: "bar",
  notifications: "bar",
  // ── line: continuous trends ──
  metrics: "line",
  traces: "line",
  apm: "line",
  infra: "line",
  k8s: "line",
  kubernetes: "line",
  uptime: "line",
  network: "line",
  cache: "line",
  database: "line",
  db: "line",
  // ── donut: share / distribution ──
  usage: "donut",
  quota: "donut",
  subscription: "donut",
  health: "donut",
};

/**
 * Resolve the preferred background graph for a feature slug. Returns `undefined`
 * when the feature is unknown so the caller can fall back to the global flag.
 */
export function graphForFeature(feature: string | undefined): StatCardGraph | undefined {
  if (!feature) return undefined;
  return STAT_CARD_FEATURE_GRAPH[feature.toLowerCase()];
}

function isStatCardTheme(v: unknown): v is StatCardTheme {
  return typeof v === "string" && (STAT_CARD_THEMES as readonly string[]).includes(v);
}
function isStatCardGraph(v: unknown): v is StatCardGraph {
  return typeof v === "string" && (STAT_CARD_GRAPHS as readonly string[]).includes(v);
}

/** Hard-coded fallbacks when no (valid) env var is provided. */
const DEFAULT_STAT_CARD_THEME: StatCardTheme = "hero-number";
const DEFAULT_STAT_CARD_GRAPH: StatCardGraph = "none";

/**
 * Deployment-level stat-card defaults, driven by env vars (project
 * `TELEMETRYFLOW_*` convention, resolved via rt() = runtime ConfigMap >
 * build-time define > fallback) so a whitelabel / brand deployment can ship its
 * own stat-card look via its own .env / Docker build-arg / Helm ConfigMap value:
 *   • TELEMETRYFLOW_STAT_CARD_THEME = default | classic | header-bar | overline |
 *       icon-tile | glass | spectrum-edge | telemetry-hud | gradient-header |
 *       minimal-framed | status-rail | hero-number
 *   • TELEMETRYFLOW_STAT_CARD_GRAPH = none | line | bar | donut  (background graph)
 * These set only the INITIAL app-wide values; setStatCardTheme/setStatCardGraph
 * and per-card/per-feature props still override at runtime.
 */
const resolveEnvStatCardTheme = (): StatCardTheme => {
  const v = rt("TELEMETRYFLOW_STAT_CARD_THEME");
  return isStatCardTheme(v) ? v : DEFAULT_STAT_CARD_THEME;
};
const resolveEnvStatCardGraph = (): StatCardGraph => {
  const v = rt("TELEMETRYFLOW_STAT_CARD_GRAPH");
  return isStatCardGraph(v) ? v : DEFAULT_STAT_CARD_GRAPH;
};

// Module-level reactive config so a single call restyles every stat card that
// has not overridden the value locally. Defaults come from the env vars above
// (fallback `hero-number` theme + PLAIN/no background). A background graph is
// opt-in — set it app-wide with the feature flag / env var, per-feature via the
// `feature` prop, or per-card via `graph` + real `graphData`/`graphPercent`.
// The `default`/`classic` themes are ALWAYS plain regardless of the flag.
const activeTheme: Ref<StatCardTheme> = ref<StatCardTheme>(resolveEnvStatCardTheme());
const activeGraph: Ref<StatCardGraph> = ref<StatCardGraph>(resolveEnvStatCardGraph());

/** Themes that are intentionally PLAIN — never render a background graph. */
export const PLAIN_STAT_CARD_THEMES: readonly StatCardTheme[] = ["default", "classic"];

/** Set the app-wide stat-card theme (ignored silently for an unknown value). */
export function setStatCardTheme(theme: StatCardTheme): void {
  if (isStatCardTheme(theme)) activeTheme.value = theme;
}

/** Read the current app-wide stat-card theme (reactive). */
export function useStatCardTheme(): ComputedRef<StatCardTheme> {
  return computed(() => activeTheme.value);
}

/**
 * Feature flag for the background graph. `none` = PLAIN for every theme (the
 * default). Set to `line` | `bar` | `donut` to turn backgrounds on app-wide.
 * Any card can still override with its own `graph` prop.
 */
export function setStatCardGraph(graph: StatCardGraph): void {
  if (isStatCardGraph(graph)) activeGraph.value = graph;
}

/** Read the current app-wide background-graph mode (reactive). */
export function useStatCardGraph(): ComputedRef<StatCardGraph> {
  return computed(() => activeGraph.value);
}

/** Convenience feature flag: are stat-card background graphs enabled app-wide? */
export function setStatCardBackgroundEnabled(enabled: boolean): void {
  activeGraph.value = enabled ? (activeGraph.value === "none" ? "line" : activeGraph.value) : "none";
}
