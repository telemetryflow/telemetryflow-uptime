/**
 * TelemetryFlow Datatable Registry
 *
 * Central inventory — per-module definitions are in ./datatables/ for maintainability.
 * This file re-aggregates them into the single DATATABLE_REGISTRY array.
 *
 * Usage:
 *   import { DATATABLE_REGISTRY, getDataTableById } from '@/constants/datatable-registry';
 */

// ─── Types (re-exported from datatables/types.ts) ──────────────────────────────

export type { DataTableModuleCode, DataTableColumn, DataTableFeatures, DataTableDefinition } from "./datatables/types";

import type { DataTableModuleCode, DataTableDefinition } from "./datatables/types";

// ─── Per-Module Imports ──────────────────────────────────────────────────────

import { ALR_DATATABLE_REGISTRY } from "./datatables/datatable-registry-alerts";
import { AUD_DATATABLE_REGISTRY } from "./datatables/datatable-registry-audit";
import { IAM_DATATABLE_REGISTRY } from "./datatables/datatable-registry-iam";
import { LLM_DATATABLE_REGISTRY } from "./datatables/datatable-registry-llm";
import { NOT_DATATABLE_REGISTRY } from "./datatables/datatable-registry-notifications";
import { STP_DATATABLE_REGISTRY } from "./datatables/datatable-registry-status-page";
import { TEN_DATATABLE_REGISTRY } from "./datatables/datatable-registry-tenancy";
import { UPT_DATATABLE_REGISTRY } from "./datatables/datatable-registry-uptime";

// Re-export per-module arrays for direct access
export {
  ALR_DATATABLE_REGISTRY,
  AUD_DATATABLE_REGISTRY,
  IAM_DATATABLE_REGISTRY,
  LLM_DATATABLE_REGISTRY,
  NOT_DATATABLE_REGISTRY,
  STP_DATATABLE_REGISTRY,
  TEN_DATATABLE_REGISTRY,
  UPT_DATATABLE_REGISTRY,
};

// ─── Aggregated Registry ────────────────────────────────────────────────────

export const DATATABLE_REGISTRY: DataTableDefinition[] = [
  ...ALR_DATATABLE_REGISTRY,
  ...AUD_DATATABLE_REGISTRY,
  ...IAM_DATATABLE_REGISTRY,
  ...LLM_DATATABLE_REGISTRY,
  ...NOT_DATATABLE_REGISTRY,
  ...STP_DATATABLE_REGISTRY,
  ...TEN_DATATABLE_REGISTRY,
  ...UPT_DATATABLE_REGISTRY,
];

// ─── Helper Functions ───────────────────────────────────────────────────────────

/**
 * Get a datatable definition by its unique datatableId
 */
export function getDataTableById(
  datatableId: string,
): DataTableDefinition | undefined {
  return DATATABLE_REGISTRY.find((d) => d.datatableId === datatableId);
}

/**
 * Get all datatables for a specific module
 */
export function getDataTablesByModule(
  module: DataTableModuleCode,
): DataTableDefinition[] {
  return DATATABLE_REGISTRY.filter((d) => d.module === module);
}

/**
 * Get all datatables with pagination
 */
export function getPaginatedDataTables(): DataTableDefinition[] {
  return DATATABLE_REGISTRY.filter((d) => d.features.pagination);
}

/**
 * Get all datatables with search support
 */
export function getSearchableDataTables(): DataTableDefinition[] {
  return DATATABLE_REGISTRY.filter((d) => d.features.search);
}

/**
 * Get all datatables with export support
 */
export function getExportableDataTables(): DataTableDefinition[] {
  return DATATABLE_REGISTRY.filter((d) => d.features.export);
}

/**
 * Get all datatables with row click support
 */
export function getClickableDataTables(): DataTableDefinition[] {
  return DATATABLE_REGISTRY.filter((d) => d.features.rowClick);
}

/**
 * Get module-level datatable statistics
 */
export function getDataTableModuleStats(): Record<
  DataTableModuleCode,
  {
    total: number;
    totalColumns: number;
    withPagination: number;
    withSearch: number;
  }
> {
  const result = {} as Record<
    DataTableModuleCode,
    {
      total: number;
      totalColumns: number;
      withPagination: number;
      withSearch: number;
    }
  >;

  const allCodes: DataTableModuleCode[] = [
    "ALR",
    "UPT",
    "STP",
    "IAM",
    "TEN",
    "AUD",
    "NOT",
    "LLM",
  ];

  for (const code of allCodes) {
    const tables = getDataTablesByModule(code);
    result[code] = {
      total: tables.length,
      totalColumns: tables.reduce((acc, t) => acc + t.columns.length, 0),
      withPagination: tables.filter((t) => t.features.pagination).length,
      withSearch: tables.filter((t) => t.features.search).length,
    };
  }

  return result;
}

/**
 * Total datatable count
 */
export const TOTAL_DATATABLES = DATATABLE_REGISTRY.length;
