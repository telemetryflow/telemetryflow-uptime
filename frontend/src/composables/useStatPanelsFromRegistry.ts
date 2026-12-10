/**
 * useStatPanelsFromRegistry - Composable to build StatPanel configs from registry
 *
 * Bridges the stat panel registry (statPanelId → definition metadata)
 * to StatPanel component props. Views provide dynamic values from stores;
 * the registry provides static config (title, icon, color, unit).
 *
 * Usage:
 *   const statPanels = useStatPanelsFromRegistry(
 *     ['HOM20001', 'HOM20002', 'HOM20003', 'HOM20004'],
 *     {
 *       HOM20001: computed(() => metricsStore.metricNames.length),
 *       HOM20002: computed(() => logsStore.totalLogs),
 *       HOM20003: computed(() => tracesStore.traces.length),
 *       HOM20004: computed(() => alertsStore.activeAlerts.length),
 *     }
 *   );
 *   // <StatPanel v-for="stat in statPanels" :key="stat.title" v-bind="stat" />
 */

import { computed, type ComputedRef } from "vue";
import {
  getStatPanelById,
  type StatPanelDefinition,
} from "@/constants/stat-panel-registry";
import { STAT_PANEL_COLORS, type StatPanelConfig } from "@/utils/stat-panel";

// Registry defs carry `color` (primary|success|warning|error|info|purple).
// TfoStatCard colors the value via `accent` (the 5 semantic accents) or a
// `valueColor` hex override. Derive both so EVERY registry stat card renders a
// colorful value — accent for the 5 semantic colors, a hex for the rest (purple).
const ACCENT_COLORS = new Set(["primary", "success", "warning", "error", "info"]);

function accentFor(color?: string): StatPanelConfig["accent"] {
  return color && ACCENT_COLORS.has(color)
    ? (color as StatPanelConfig["accent"])
    : "default";
}

function valueColorFor(def: StatPanelDefinition): string | undefined {
  if (def.valueColor) return def.valueColor;
  // Non-accent semantic colors (e.g. purple) can't map to an accent → use the hex.
  if (def.color && !ACCENT_COLORS.has(def.color)) {
    return STAT_PANEL_COLORS[def.color as keyof typeof STAT_PANEL_COLORS];
  }
  return undefined;
}

// Map a registry unit to a TfoStatCard value format so numeric KPIs render
// human-readable (1.2K / 3.4 GB / 420ms / 45%). Defaults to compact.
function formatFor(unit?: string): StatPanelConfig["format"] {
  const u = (unit ?? "").toLowerCase();
  if (u === "bytes" || u === "b") return "bytes";
  if (u === "ms" || u === "millisecond" || u === "milliseconds") return "ms";
  if (u === "%" || u === "percent" || u === "pct") return "percent";
  return "compact";
}

// ─── Types ──────────────────────────────────────────────────────────────────────

export type StatPanelValueMap = Record<
  string,
  ComputedRef<number | string> | number | string
>;

export interface StatPanelTrendInfo {
  trend: "up" | "down" | "stable";
  trendValue: string;
  trendSuffix?: string;
}

export type StatPanelTrendMap = Record<
  string,
  ComputedRef<StatPanelTrendInfo | undefined> | StatPanelTrendInfo | undefined
>;

export interface StatPanelsFromRegistryOptions {
  /** Override title suffix (e.g., "(1H)") */
  titleSuffix?: string;
  /** Override size for all panels */
  sizeOverride?: "default" | "small";
}

// ─── Composable ─────────────────────────────────────────────────────────────────

/** StatPanelConfig with label guaranteed (for TfoStatCard v-bind) */
type StatPanelWithLabel = StatPanelConfig & { label: string };

/**
 * Build an array of StatPanelConfig from registry IDs + dynamic values
 *
 * @param ids - Array of statPanelId strings (e.g., ['HOM20001', 'HOM20002'])
 * @param valueMap - Map of statPanelId → reactive value (number | string)
 * @param trendMap - Optional map of statPanelId → trend info
 * @param options - Additional options
 * @returns Computed StatPanelConfig[] ready for v-bind
 */
export function useStatPanelsFromRegistry(
  ids: string[],
  valueMap: StatPanelValueMap,
  trendMap?: StatPanelTrendMap,
  options: StatPanelsFromRegistryOptions = {},
): ComputedRef<StatPanelWithLabel[]> {
  // Pre-validate all IDs exist at setup time
  const definitions: StatPanelDefinition[] = [];
  for (const id of ids) {
    const def = getStatPanelById(id);
    if (!def) {
      console.warn(
        `[useStatPanelsFromRegistry] Stat panel "${id}" not found in registry`,
      );
      continue;
    }
    definitions.push(def);
  }

  return computed(() =>
    definitions.map((def) => {
      // Resolve value (reactive or static)
      const rawValue = valueMap[def.statPanelId];
      const value =
        rawValue !== undefined
          ? typeof rawValue === "object" && "value" in rawValue
            ? rawValue.value
            : rawValue
          : 0;

      // Resolve trend (reactive or static)
      const rawTrend = trendMap?.[def.statPanelId];
      const trend =
        rawTrend !== undefined
          ? typeof rawTrend === "object" && "value" in rawTrend && !("trend" in rawTrend)
            ? (rawTrend as ComputedRef<StatPanelTrendInfo>).value
            : (rawTrend as StatPanelTrendInfo)
          : undefined;

      const config: StatPanelWithLabel = {
        title: def.title,
        label: def.title,
        icon: def.icon,
        color: def.color,
        accent: accentFor(def.color),
        format: formatFor(def.unit),
        unit: def.unit === "count" || def.unit === "-" ? undefined : def.unit,
        size: options.sizeOverride ?? def.size,
        valueColor: valueColorFor(def),
        value,
        ...(options.titleSuffix && { titleSuffix: options.titleSuffix }),
        ...(trend && {
          trend: trend.trend,
          trendValue: trend.trendValue,
          trendSuffix: trend.trendSuffix,
        }),
      };

      return config;
    }),
  );
}

/**
 * Get a single StatPanelConfig from registry with a dynamic value
 * Useful when you need just one panel, not an array
 */
export function useStatPanelFromRegistry(
  id: string,
  value: ComputedRef<number | string> | number | string,
  trend?: ComputedRef<StatPanelTrendInfo> | StatPanelTrendInfo,
): ComputedRef<StatPanelConfig | null> {
  const def = getStatPanelById(id);
  if (!def) {
    console.warn(
      `[useStatPanelFromRegistry] Stat panel "${id}" not found in registry`,
    );
    return computed(() => null);
  }

  return computed(() => {
    const resolvedValue =
      typeof value === "object" && "value" in value ? value.value : value;

    const resolvedTrend =
      trend !== undefined
        ? typeof trend === "object" && "value" in trend && !("trend" in trend)
          ? (trend as ComputedRef<StatPanelTrendInfo>).value
          : (trend as StatPanelTrendInfo)
        : undefined;

    return {
      title: def.title,
      icon: def.icon,
      color: def.color,
      accent: accentFor(def.color),
      format: formatFor(def.unit),
      unit: def.unit === "count" || def.unit === "-" ? undefined : def.unit,
      size: def.size,
      valueColor: valueColorFor(def),
      value: resolvedValue,
      ...(resolvedTrend && {
        trend: resolvedTrend.trend,
        trendValue: resolvedTrend.trendValue,
        trendSuffix: resolvedTrend.trendSuffix,
      }),
    };
  });
}
