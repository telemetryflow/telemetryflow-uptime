/**
 * DataTable Registry — Cardinality (CRD)
 * 3 datatable registry definitions — profiles, filter usage, recommendations.
 */

import type { DataTableDefinition } from "./types";

export const CRD_DATATABLE_REGISTRY: DataTableDefinition[] = [
  // │ Cardinality (CRD) — column profiles (grouped by collector capability)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "CRD30001",
    module: "CRD",
    title: "Column Profiles",
    component: "NDataTable",
    columns: [
      { key: "columnName", title: "Column", width: 200, sortable: true, renderType: "text" },
      { key: "tableName", title: "Table", width: 200, sortable: true, renderType: "text" },
      { key: "collectorCapability", title: "Capability", width: 160, sortable: true, renderType: "tag" },
      { key: "tier", title: "Tier", width: 120, sortable: true, align: "center", renderType: "tag" },
      { key: "uniqEstimate", title: "Cardinality", width: 140, sortable: true, align: "center", renderType: "text" },
      { key: "growthPct7d", title: "7d Growth", width: 120, sortable: true, align: "center", renderType: "text" },
      { key: "filterQueryCount", title: "Filter Usage", width: 130, sortable: true, align: "center", renderType: "text" },
      { key: "lastProfiledAt", title: "Last Profiled", width: 190, sortable: true, renderType: "date" },
      { key: "actions", title: "Action", width: 90, sortable: false, fixed: "right", renderType: "actions" },
    ],
    dataSource: "cardinality.profiles",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: true,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1350,
    },
    description: "Per-column cardinality profiles with tier, uniq estimate, 7d growth and filter usage",
    view: "cardinality/index.vue",
    position: "main-table",
  },

  // │ Cardinality (CRD) — filter usage stats
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "CRD30002",
    module: "CRD",
    title: "Filter Usage",
    component: "NDataTable",
    columns: [
      { key: "columnName", title: "Column", width: 200, sortable: true, renderType: "text" },
      { key: "tableName", title: "Table", width: 200, sortable: true, renderType: "text" },
      { key: "collectorCapability", title: "Capability", width: 160, sortable: true, renderType: "tag" },
      { key: "filterQueryCount", title: "Filter Queries", width: 140, sortable: true, align: "center", renderType: "text" },
      { key: "avgSelectivityEst", title: "Avg Selectivity", width: 150, sortable: true, align: "center", renderType: "text" },
      { key: "p95ScanRows", title: "P95 Scan Rows", width: 150, sortable: true, align: "center", renderType: "text" },
      { key: "intervalStart", title: "Interval", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "cardinality.usage",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1190,
    },
    description: "Per-column filter-usage stats mined from system.query_log (column statistics only)",
    view: "cardinality/index.vue",
    position: "usage-table",
  },

  // │ Cardinality (CRD) — tier recommendations (advisory)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "CRD30003",
    module: "CRD",
    title: "Tier Recommendations",
    component: "NDataTable",
    columns: [
      { key: "columnName", title: "Column", width: 190, sortable: true, renderType: "text" },
      { key: "tableName", title: "Table", width: 190, sortable: true, renderType: "text" },
      { key: "collectorCapability", title: "Capability", width: 150, sortable: true, renderType: "tag" },
      { key: "currentTier", title: "Current", width: 110, sortable: true, align: "center", renderType: "tag" },
      { key: "recommendedTier", title: "Recommended", width: 130, sortable: true, align: "center", renderType: "tag" },
      { key: "priority", title: "Priority", width: 110, sortable: true, align: "center", renderType: "tag" },
      { key: "reason", title: "Reason", width: 380, sortable: false, renderType: "text" },
    ],
    dataSource: "cardinality.recommendations",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1260,
    },
    description: "Deterministic, read-only tier recommendations (advisory in Wave 3 — nothing is applied)",
    view: "cardinality/index.vue",
    position: "recommendations-table",
  },
];
