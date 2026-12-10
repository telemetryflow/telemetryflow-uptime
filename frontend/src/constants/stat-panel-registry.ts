/**
 * TelemetryFlow Stat Panel Registry
 *
 * Central inventory — per-module definitions are in ./stat-panels/ for maintainability.
 * This file re-aggregates them into the single STAT_PANEL_REGISTRY array.
 *
 * Usage:
 *   import { STAT_PANEL_REGISTRY, getStatPanelById } from '@/constants/stat-panel-registry';
 */

// ─── Types (re-exported from stat-panels/types.ts) ──────────────────────────────

export type {
  StatPanelModuleCode,
  StatPanelColor,
  StatPanelSize,
  StatPanelDefinition,
} from "./stat-panels/types";

import type {
  StatPanelModuleCode,
  StatPanelColor,
  StatPanelDefinition,
} from "./stat-panels/types";

// ─── Extended Module Metadata ────────────────────────────────────────────────────

export const STAT_PANEL_MODULE_METADATA: Record<
  StatPanelModuleCode,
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
    description: "Multi-tenancy management",
    basePath: "views/tenancy",
  },
  AUD: {
    name: "Audit",
    description: "Audit logging & compliance",
    basePath: "views/audit",
  },
  NOT: {
    name: "Notifications",
    description: "Notification channel management",
    basePath: "views/settings/notification-channels",
  },
  LLM: {
    name: "LLM",
    description: "AI/LLM provider management",
    basePath: "views/settings/ai-assistant",
  },
};

// ─── Per-Module Imports ──────────────────────────────────────────────────────

import { ALR_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-alerts";
import { AUD_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-audit";
import { IAM_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-iam";
import { LLM_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-llm";
import { NOT_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-notifications";
import { STP_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-status-page";
import { TEN_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-tenancy";
import { UPT_STAT_PANEL_REGISTRY } from "./stat-panels/stat-panel-registry-uptime";

// Re-export per-module arrays for direct access
export {
  ALR_STAT_PANEL_REGISTRY,
  AUD_STAT_PANEL_REGISTRY,
  IAM_STAT_PANEL_REGISTRY,
  LLM_STAT_PANEL_REGISTRY,
  NOT_STAT_PANEL_REGISTRY,
  STP_STAT_PANEL_REGISTRY,
  TEN_STAT_PANEL_REGISTRY,
  UPT_STAT_PANEL_REGISTRY,
};

// ─── Aggregated Registry ────────────────────────────────────────────────────

export const STAT_PANEL_REGISTRY: StatPanelDefinition[] = [
  ...ALR_STAT_PANEL_REGISTRY,
  ...AUD_STAT_PANEL_REGISTRY,
  ...IAM_STAT_PANEL_REGISTRY,
  ...LLM_STAT_PANEL_REGISTRY,
  ...NOT_STAT_PANEL_REGISTRY,
  ...STP_STAT_PANEL_REGISTRY,
  ...TEN_STAT_PANEL_REGISTRY,
  ...UPT_STAT_PANEL_REGISTRY,
];

// ─── Helper Functions ───────────────────────────────────────────────────────────

/**
 * Get a stat panel definition by its unique statPanelId
 */
export function getStatPanelById(
  statPanelId: string,
): StatPanelDefinition | undefined {
  return STAT_PANEL_REGISTRY.find((s) => s.statPanelId === statPanelId);
}

/**
 * Get all stat panels for a specific module
 */
export function getStatPanelsByModule(
  module: StatPanelModuleCode,
): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => s.module === module);
}

/**
 * Get all stat panels with trend support
 */
export function getStatPanelsWithTrend(): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => s.hasTrend);
}

/**
 * Get all stat panels with time range support
 */
export function getStatPanelsWithTimeRange(): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => s.hasTimeRange);
}

/**
 * Get stat panels by color
 */
export function getStatPanelsByColor(
  color: StatPanelColor,
): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => s.color === color);
}

/**
 * Get stat panels for index pages (not detail panels)
 */
export function getIndexStatPanels(): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => !s.position.startsWith("detail"));
}

/**
 * Get stat panels for detail/rightbar panels
 */
export function getDetailStatPanels(): StatPanelDefinition[] {
  return STAT_PANEL_REGISTRY.filter((s) => s.position.startsWith("detail"));
}

/**
 * Get module-level stat panel statistics
 */
export function getStatPanelModuleStats(): Record<
  StatPanelModuleCode,
  {
    total: number;
    indexPanels: number;
    detailPanels: number;
    withTrend: number;
  }
> {
  const result = {} as Record<
    StatPanelModuleCode,
    {
      total: number;
      indexPanels: number;
      detailPanels: number;
      withTrend: number;
    }
  >;

  for (const code of Object.keys(
    STAT_PANEL_MODULE_METADATA,
  ) as StatPanelModuleCode[]) {
    const panels = getStatPanelsByModule(code);
    result[code] = {
      total: panels.length,
      indexPanels: panels.filter((p) => !p.position.startsWith("detail"))
        .length,
      detailPanels: panels.filter((p) => p.position.startsWith("detail"))
        .length,
      withTrend: panels.filter((p) => p.hasTrend).length,
    };
  }

  return result;
}

/**
 * Total stat panel count
 */
export const TOTAL_STAT_PANELS = STAT_PANEL_REGISTRY.length;
