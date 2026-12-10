/**
 * DataTable Registry — RUM / Real User Monitoring (RUM)
 * 3 datatable registry definitions — sessions list, session views, session
 * resources (Wave 6 Overview + Sessions surfaces).
 */

import type { DataTableDefinition } from "./types";

export const RUM_DATATABLE_REGISTRY: DataTableDefinition[] = [
  // │ RUM (RUM) — sessions list (Overview + Sessions pages)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30001",
    module: "RUM",
    title: "Sessions",
    component: "NDataTable",
    columns: [
      { key: "sessionId", title: "Session", width: 220, sortable: true, renderType: "tag" },
      { key: "userRef", title: "User", width: 140, sortable: true, renderType: "text" },
      { key: "country", title: "Country", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "deviceType", title: "Device", width: 130, sortable: true, renderType: "tag" },
      { key: "browser", title: "Browser / OS", width: 140, sortable: true, renderType: "text" },
      { key: "viewCount", title: "Views", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "errorCount", title: "Errors", width: 110, sortable: true, align: "center", renderType: "tag" },
      { key: "durationMs", title: "Duration", width: 130, sortable: true, align: "center", renderType: "text" },
      { key: "startedAt", title: "Started", width: 190, sortable: true, renderType: "date" },
      { key: "actions", title: "Action", width: 100, sortable: false, fixed: "right", renderType: "actions" },
    ],
    dataSource: "rum.sessions",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: true,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1390,
    },
    description: "Paginated org-scoped RUM sessions with device, geo, view/error counts and duration",
    view: "rum/sessions/index.vue",
    position: "main-table",
  },

  // │ RUM (RUM) — session views (Session Detail timeline)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30002",
    module: "RUM",
    title: "Session Views",
    component: "NDataTable",
    columns: [
      { key: "urlPath", title: "Path", width: 260, sortable: true, renderType: "text" },
      { key: "lcpMs", title: "LCP", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "inpMs", title: "INP", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "cls", title: "CLS", width: 100, sortable: true, align: "center", renderType: "text" },
      { key: "loadMs", title: "Load", width: 120, sortable: true, align: "center", renderType: "text" },
      { key: "timestamp", title: "Time", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "rum.session.views",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 890,
    },
    description: "Per-view Core Web Vitals timeline for a single RUM session",
    view: "rum/sessions/detail.vue",
    position: "views-table",
  },

  // │ RUM (RUM) — session resources (Session Detail timeline)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30003",
    module: "RUM",
    title: "Session Resources",
    component: "NDataTable",
    columns: [
      { key: "method", title: "Method", width: 100, sortable: true, align: "center", renderType: "tag" },
      { key: "urlHost", title: "Host", width: 200, sortable: true, renderType: "text" },
      { key: "urlPath", title: "Path", width: 260, sortable: true, renderType: "text" },
      { key: "statusCode", title: "Status", width: 110, sortable: true, align: "center", renderType: "tag" },
      { key: "durationMs", title: "Duration", width: 120, sortable: true, align: "center", renderType: "text" },
      { key: "timestamp", title: "Time", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "rum.session.resources",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 980,
    },
    description: "Per-resource timing (fetch/XHR) timeline for a single RUM session",
    view: "rum/sessions/detail.vue",
    position: "resources-table",
  },

  // │ RUM (RUM) — by-page performance (Performance page, Wave 7)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30004",
    module: "RUM",
    title: "Page Performance",
    component: "NDataTable",
    columns: [
      { key: "urlPath", title: "Path", width: 300, sortable: true, renderType: "text" },
      { key: "lcpMs", title: "LCP", width: 130, sortable: true, align: "center", renderType: "tag" },
      { key: "inpMs", title: "INP", width: 130, sortable: true, align: "center", renderType: "tag" },
      { key: "cls", title: "CLS", width: 110, sortable: true, align: "center", renderType: "text" },
      { key: "fcpMs", title: "FCP", width: 130, sortable: true, align: "center", renderType: "tag" },
      { key: "ttfbMs", title: "TTFB", width: 130, sortable: true, align: "center", renderType: "tag" },
      { key: "loadMs", title: "Load", width: 130, sortable: true, align: "center", renderType: "text" },
      { key: "timestamp", title: "Time", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "rum.views",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1250,
    },
    description: "Per-view Core Web Vitals (LCP/INP/CLS/FCP/TTFB/load) for the Performance page",
    view: "rum/performance/index.vue",
    position: "main-table",
  },

  // │ RUM (RUM) — JS error groups (Errors page, Wave 7)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30005",
    module: "RUM",
    title: "Error Groups",
    component: "NDataTable",
    columns: [
      { key: "type", title: "Type", width: 160, sortable: true, renderType: "tag" },
      { key: "message", title: "Message", width: 360, sortable: true, renderType: "text" },
      { key: "release", title: "Release", width: 140, sortable: true, renderType: "tag" },
      { key: "count", title: "Count", width: 120, sortable: true, align: "center", renderType: "text" },
      { key: "affectedSessions", title: "Sessions", width: 140, sortable: true, align: "center", renderType: "text" },
      { key: "firstSeen", title: "First Seen", width: 190, sortable: true, renderType: "date" },
      { key: "lastSeen", title: "Last Seen", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "rum.errors",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1300,
    },
    description: "Fingerprinted JS error groups with occurrence + affected-session counts",
    view: "rum/errors/index.vue",
    position: "main-table",
  },

  // │ RUM (RUM) — resource timing (Resources page, Wave 7)
  // └──────────────────────────────────────────────────────────────────────────────
  {
    datatableId: "RUM30006",
    module: "RUM",
    title: "Resource Timing",
    component: "NDataTable",
    columns: [
      { key: "method", title: "Method", width: 100, sortable: true, align: "center", renderType: "tag" },
      { key: "urlHost", title: "Host", width: 220, sortable: true, renderType: "text" },
      { key: "urlPath", title: "Path", width: 320, sortable: true, renderType: "text" },
      { key: "statusCode", title: "Status", width: 110, sortable: true, align: "center", renderType: "tag" },
      { key: "durationMs", title: "Duration", width: 130, sortable: true, align: "center", renderType: "text" },
      { key: "timestamp", title: "Time", width: 190, sortable: true, renderType: "date" },
    ],
    dataSource: "rum.resources",
    features: {
      pagination: true,
      search: true,
      filter: true,
      export: true,
      rowClick: false,
      rowSelection: false,
      striped: true,
      expandable: false,
      scrollX: 1070,
    },
    description: "Org-scoped resource-timing rows (fetch/XHR) with host, status and duration",
    view: "rum/resources/index.vue",
    position: "main-table",
  },
];
