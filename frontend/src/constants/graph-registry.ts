/**
 * TelemetryFlow Graph Registry
 *
 * Central inventory of ALL graphs, charts, and visualizations across the platform.
 * Each graph has a unique graphId (3-letter module code + 5-digit number = 8 chars).
 *
 * This registry is the single source of truth for:
 * - Graph identification (graphId)
 * - Default queries (TFQL / PromQL)
 * - Chart type configuration
 * - Data source mapping
 * - Signal type classification (metrics, logs, traces, correlations, etc.)
 *
 * Graph definitions are split into per-module files under ./graphs/ for maintainability.
 * This file re-aggregates them into the single GRAPH_REGISTRY array.
 *
 * Usage:
 *   import { GRAPH_REGISTRY, getGraphById, getGraphsByModule } from '@/constants/graph-registry';
 */

// ─── Types (re-exported from graphs/types.ts) ──────────────────────────────────

export type {
  ModuleCode,
  ChartType,
  SignalType,
  QueryDialect,
  GraphDefaultQuery,
  GraphDefinition,
} from "./graphs/types";

import type { ModuleCode, ChartType, SignalType, GraphDefinition } from "./graphs/types";

// ─── Module Metadata ────────────────────────────────────────────────────────────

export const MODULE_METADATA: Record<
  ModuleCode,
  { name: string; description: string; basePath: string }
> = {
  ALR: {
    name: "Alerts",
    description: "Alert management & rules",
    basePath: "views/alerts",
  },
  UPT: {
    name: "Uptime",
    description: "Uptime monitoring",
    basePath: "views/monitoring/uptime",
  },
  STP: {
    name: "Status Page",
    description: "Public/private status pages",
    basePath: "views/monitoring/status-page",
  },
  IAM: {
    name: "IAM",
    description: "Identity & access management",
    basePath: "views/iam",
  },
  TEN: {
    name: "Tenancy",
    description: "Multi-tenant workspace management",
    basePath: "views/settings/tenancy",
  },
  AUD: {
    name: "Audit",
    description: "Audit logs & compliance",
    basePath: "views/audit",
  },
  NOT: {
    name: "Notifications",
    description: "Notification channels & rules",
    basePath: "views/settings/notifications",
  },
  LLM: {
    name: "LLM",
    description: "LLM observability & tracing",
    basePath: "views/monitoring/llm",
  },
};

// ─── Per-Module Graph Imports ────────────────────────────────────────────────────

import { ALR_GRAPHS } from "./graphs/graph-registry-alerts";
import { UPT_GRAPHS } from "./graphs/graph-registry-uptime";
import { STP_GRAPHS } from "./graphs/graph-registry-status-page";
import { AUD_GRAPHS } from "./graphs/graph-registry-audit";
import { IAM_GRAPHS } from "./graphs/graph-registry-iam";
import { LLM_GRAPHS } from "./graphs/graph-registry-llm";

// Re-export per-module arrays for direct access
export {
  ALR_GRAPHS,
  UPT_GRAPHS,
  STP_GRAPHS,
  AUD_GRAPHS,
  IAM_GRAPHS,
  LLM_GRAPHS,
};

// ─── Aggregated Graph Registry ──────────────────────────────────────────────────

export const GRAPH_REGISTRY: GraphDefinition[] = [
  ...ALR_GRAPHS,
  ...UPT_GRAPHS,
  ...STP_GRAPHS,
  ...AUD_GRAPHS,
  ...IAM_GRAPHS,
  ...LLM_GRAPHS,
];

// ─── Helper Functions ───────────────────────────────────────────────────────────

/**
 * Get a graph definition by its unique graphId
 */
export function getGraphById(graphId: string): GraphDefinition | undefined {
  return GRAPH_REGISTRY.find((g) => g.graphId === graphId);
}

/**
 * Get all graphs for a specific module
 */
export function getGraphsByModule(module: ModuleCode): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.module === module);
}

/**
 * Get all graphs of a specific chart type
 */
export function getGraphsByChartType(chartType: ChartType): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType === chartType);
}

/**
 * Get all graphs of a specific signal type
 */
export function getGraphsBySignalType(
  signalType: SignalType,
): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.signalType === signalType);
}

/**
 * Get all stat panel graphs
 */
export function getStatPanels(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType === "stat");
}

/**
 * Get all charts (non-stat visualizations)
 */
export function getCharts(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.chartType !== "stat");
}

/**
 * Get all toggleable graphs (line/area/bar switch)
 */
export function getToggleableGraphs(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.toggleable);
}

/**
 * Get graphs that have default queries
 */
export function getQueryableGraphs(): GraphDefinition[] {
  return GRAPH_REGISTRY.filter((g) => g.defaultQueries.length > 0);
}

/**
 * Get module-level statistics
 */
export function getModuleStats(): Record<
  ModuleCode,
  {
    total: number;
    stats: number;
    charts: number;
    topology: number;
    custom: number;
  }
> {
  const result = {} as Record<
    ModuleCode,
    {
      total: number;
      stats: number;
      charts: number;
      topology: number;
      custom: number;
    }
  >;

  for (const code of Object.keys(MODULE_METADATA) as ModuleCode[]) {
    const graphs = getGraphsByModule(code);
    result[code] = {
      total: graphs.length,
      stats: graphs.filter((g) => g.chartType === "stat").length,
      charts: graphs.filter((g) =>
        [
          "timeseries",
          "bar",
          "gauge",
          "heatmap",
          "scatter",
          "dynamic",
        ].includes(g.chartType),
      ).length,
      topology: graphs.filter((g) => g.chartType === "topology").length,
      custom: graphs.filter((g) =>
        [
          "waterfall",
          "flamegraph",
          "sparkline",
          "progress",
          "mini-bars",
        ].includes(g.chartType),
      ).length,
    };
  }

  return result;
}

/**
 * Total graph count
 */
export const TOTAL_GRAPHS = GRAPH_REGISTRY.length;
