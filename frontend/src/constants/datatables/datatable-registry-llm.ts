/**
 * DataTable Registry — LLM (LLM)
 * 1 datatable registry definitions
 */

import type { DataTableDefinition } from "./types";

export const LLM_DATATABLE_REGISTRY: DataTableDefinition[] = [
  // │ LLM (LLM) — 1 datatable
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "LLM30001",
    module: "LLM",
    title: "LLM Providers",
    component: "NDataTable",
    columns: [
      {
        key: "displayName",
        title: "Provider",
        width: 280,
        sortable: true,
        renderType: "custom",
      },
      {
        key: "provider",
        title: "Type",
        width: 140,
        sortable: true,
        renderType: "tag",
      },
      {
        key: "enabled",
        title: "Status",
        width: 160,
        sortable: true,
        renderType: "switch",
      },
      {
        key: "isDefault",
        title: "Default",
        width: 100,
        sortable: true,
        align: "center",
        renderType: "badge",
      },
      {
        key: "maxTokens",
        title: "Max Tokens",
        width: 120,
        sortable: true,
        align: "center",
        renderType: "text",
      },
      {
        key: "temperature",
        title: "Temperature",
        width: 120,
        sortable: true,
        align: "center",
        renderType: "text",
      },
      {
        key: "actions",
        title: "",
        width: 80,
        sortable: false,
        fixed: "right",
        renderType: "actions",
      },
    ],
    dataSource: "paginatedData",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1200,
    },
    description:
      "LLM provider configurations with status toggle, default selection, and parameters",
    view: "settings/ai-assistant/index.vue",
    position: "main-table",
  },

  // │ AI Observability — LLM traces list + call stacks
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "LLM30002",
    module: "LLM",
    title: "LLM Traces",
    component: "NDataTable",
    columns: [
      { key: "startTime", title: "Time", width: 190, sortable: true, renderType: "text" },
      { key: "rootModel", title: "Model", width: 200, sortable: true, renderType: "tag" },
      { key: "rootOperation", title: "Operation", width: 180, sortable: true, renderType: "text" },
      { key: "spanCount", title: "Spans", width: 100, sortable: true, align: "center", renderType: "text" },
      { key: "durationMs", title: "Duration", width: 130, sortable: true, align: "center", renderType: "text" },
      { key: "totalTokens", title: "Tokens", width: 120, sortable: true, align: "center", renderType: "text" },
      { key: "totalCost", title: "Cost", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "status", title: "Status", width: 120, sortable: true, align: "center", renderType: "tag" },
      { key: "actions", title: "Action", width: 90, sortable: false, fixed: "right", renderType: "actions" },
    ],
    dataSource: "aiObs.traces",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: true,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1140,
    },
    description: "LLM traces with model, span count, latency, token and cost totals",
    view: "ai-obs/index.vue",
    position: "main-table",
  },
  {
    datatableId: "LLM30003",
    module: "LLM",
    title: "Call Stacks",
    component: "NDataTable",
    columns: [
      { key: "timestamp", title: "Time", width: 190, sortable: true, renderType: "text" },
      { key: "stackLabel", title: "Call Stack", width: 300, sortable: true, renderType: "text" },
      { key: "depth", title: "Depth", width: 90, sortable: false, renderType: "text" },
      { key: "service", title: "Model", width: 200, sortable: false, renderType: "tag" },
      { key: "spanName", title: "Operation", width: 300, sortable: false, renderType: "tag" },
      { key: "duration", title: "Duration", width: 130, sortable: false, renderType: "text" },
      { key: "statusCode", title: "Status", width: 120, sortable: false, renderType: "tag" },
    ],
    dataSource: "aiObs.callStacks",
    features: {
      pagination: false,
      search: true,
      filter: false,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: false,
      expandable: false,
      scrollX: 1330,
    },
    description: "Root-to-leaf LLM call stacks derived from the selected trace spans",
    view: "ai-obs/flame.vue",
    position: "stack-traces",
  },
];
