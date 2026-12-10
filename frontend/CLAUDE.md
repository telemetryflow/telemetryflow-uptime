# CLAUDE.md — Frontend (Vue 3 / TFO design system)

> Frontend-specific conventions for TelemetryFlow. Loaded automatically when working under `frontend/`. Universal rules (Agent Committee, security audit, RBAC, graphify) live in the repo-root `CLAUDE.md`.

### Frontend File Naming

| Type                    | Pattern                                                   | Example                                 |
| ----------------------- | --------------------------------------------------------- | --------------------------------------- |
| TFO Platform Components | PascalCase                                                | `TfoChartPanel.vue`                     |
| Reusable Components     | PascalCase                                                | `TimeSeriesChart.vue`                   |
| Page Components         | kebab-case                                                | `index.vue`, `detail.vue`               |
| Section Components      | PascalCase + `Section`/`Panel`/`Tab`/`Card`/`View` suffix | `OverviewTab.vue`, `StorageSection.vue` |
| Composables             | camelCase + `use`                                         | `useChartGroup.ts`                      |
| Stores                  | kebab-case                                                | `metrics.ts`                            |
| Types                   | kebab-case                                                | `metric.ts`                             |
| API Clients             | kebab-case                                                | `metrics.ts`                            |
| Registry constants      | kebab-case + `-registry`                                  | `graph-registry-db-clickhouse.ts`       |
| Stylesheets (SCSS)      | kebab-case                                                | `_tfo-datatable.scss`                   |
| Barrel exports          | `index.ts`                                                | `components/index.ts`                   |

**Acronyms in PascalCase:** Multi-letter acronyms at the START of a component name are allowed (`AIChatbot.vue`, `QANLoadBar.vue`, `XIDWraparoundGauge.vue`, `PXCTopology.vue`). The TFO prefix is always `Tfo` (not `TFO`).

**`__tests__/` folder:** All `*.spec.ts` files MUST live in a `__tests__/` subfolder (one per module directory). Never co-locate spec files next to source files.

## Frontend Conventions

### Internationalization / Multilanguage (CRITICAL — enforce on every `.vue`)

The frontend is **fully multilingual** across **10 locales: `en` (default), `en-GB` (British English), `id`, `ar`, `ko`, `ja`, `zh` (Simplified), `zh-TW` (Traditional), `de` (German), `ru` (Russian)**. Every user-facing string MUST be translatable — no hardcoded copy anywhere in views, components, columns, chart titles, stat labels, placeholders, tooltips, empty states, or `h()`-rendered cells.

1. **Always use `useI18n()` + `t()`.** In `<script setup>`: `const { t } = useI18n()`; in templates and render functions reference keys, never literals: `t('monitoring.infra.cpu.title')`. `useI18n` is auto-imported.
2. **Add keys to ALL TEN locale files** for every new string — `en`, `en-GB`, `id`, `ar`, `ko`, `ja`, `zh`, `zh-TW`, `de`, `ru` — in the same PR (`en-GB` mirrors `en` with British spelling/term conventions: colour, organisation, licence, customise, analyse, catalogue, centre, etc.) (each is a 39-file per-module subdir under `src/platform/i18n/locales/<loc>/`, aggregated by `locales/<loc>.ts`). A key present in one locale but missing in another is a bug (blocks the i18n quality gate). vue-i18n `fallbackLocale` is `en`, so a missing key renders English rather than the raw key, but a complete set is still required. Arabic (`ar`) is RTL; keep values natural, not literal transliterations. For `ko`/`ja`/`zh`/`zh-TW`, keep brand/product/proper nouns (TelemetryFlow, TFO, Telemetri Data, Kubernetes, ClickHouse, …), metric identifiers, and TFQL/SQL/PromQL keywords untranslated; `zh` is Simplified (mainland), `zh-TW` is Traditional (Taiwan conventions).
3. **Key naming** — dot-namespaced by module/feature, mirroring the view path: `monitoring.<module>.<section>.<field>` (e.g. `monitoring.infra.table.cpu.title`, `monitoring.infra.filter.allProviders`). Reuse shared keys (`common.apply`, `common.refresh`, `common.search`) instead of duplicating.
4. **Interpolation, not concatenation** — pass params: `t('monitoring.agent.subtitle', { company: brandDefaults.companyName })`. Never build sentences by joining translated fragments (word order differs per language, especially `ar`).
5. **Plurals / dynamic labels** go through `t()` with named params; do not switch on hardcoded English words.
6. **No English fallback literals** in `??`/ternary defaults (e.g. avoid `label || 'Unknown'` → use `label || t('common.unknown')`).

> Reference: `views/monitoring/agent/` and `views/monitoring/infra/` are fully migrated — every string flows through `t()` with matching en/id/ar keys.

### Component & Styling Architecture (CRITICAL — enforce on every `.vue`)

The frontend is a **component-driven, DRY** system. `.vue` files describe composition and behavior only — never presentation styling and never bespoke markup that a component should own.

1. **NO styles inside `.vue` files.** Do NOT add `<style>` or `<style scoped>` blocks (CSS/SCSS) to any `.vue` file. All styling lives in external stylesheets:
   - Reusable/platform styling → `src/platform/styles/**` (loaded via `<style scoped src="@/platform/styles/components/_x.scss">` on the owning TFO component, or globally via `globals.scss`).
   - View-specific styling that truly can't be a component → an external `.scss` imported through the platform style pipeline, never inlined in the view.
   - Do NOT use inline `style="..."` attributes for anything beyond a trivial one-off dynamic value; prefer a class backed by an external stylesheet.

2. **Everything visual is a TFO component (NON-NEGOTIABLE).** Markup in a view must be composed from `Tfo*` components (`TfoCard`, `TfoDataTable`, `TfoStatCard`, `TfoPageHeader`, `TfoChartPanel`, `TfoBadge`, `TfoButton`, `TfoIcon`, `TfoEmptyState`, `TfoDetailPanel`, `TfoFilterSection`, `TfoRawJsonSection`, …). The decision is always: **use the TFO component → if none exists, CREATE a new `Tfo*` one (rule 3) → otherwise REUSE/extend the closest existing one.** NEVER hand-roll `<div>` + class + scoped-style clusters, and NEVER use raw Naive UI (`n-card`, `n-data-table`, `n-collapse`, `n-select` outside a `Tfo*` wrapper, …) where a `Tfo*` equivalent exists or could exist.
   - **Tables:** ALL tabular data MUST use `TfoDataTable` — never a bare `<n-data-table>`/`<NDataTable>` in a view or component. If `TfoDataTable` lacks a feature the table needs (tree rows, server-side sort, row selection, …), **extend `TfoDataTable` with a passthrough prop** and use it — do NOT drop back to raw `n-data-table`.
   - This rule is retroactive: when you touch a file still using a raw Naive equivalent, convert it to the `Tfo*` component as part of the change.

3. **If no suitable TFO component exists, CREATE one.** When a view needs a UI construct with no `Tfo*` equivalent (e.g. a split filter-sidebar layout, a toolbar, a metric tile row), generate a new reusable component under `src/platform/components/<group>/Tfo<Name>.vue` with its styles in `src/platform/styles/components/_tfo-<name>.scss` — then use it in the view. Do NOT solve it with inline markup + a scoped `<style>` in the view.

4. **Scripts stay clean & DRY.** Extract repeated logic into composables (`src/composables/useX.ts`) or the owning component; no copy-pasted render helpers or duplicated fetch/format logic across views.

5. **NEVER delete a `Tfo*` component, even when unused (CRITICAL).** The TFO design system is a maintained catalog — an unused `Tfo*` component today is still a reusable building block and a rollback anchor when a surface was migrated off it. Do NOT delete, and do NOT propose deleting, an unused `Tfo*` component under `src/platform/components/**`, and KEEP its `@/platform` (`platform/index.ts`) export. When a migration leaves one unused (e.g. `TfoEvents.vue` after moving consumers to the `TfoHistoryTimeline` family), leave it in place; at most add a one-line `// deprecated: use <X>` comment. Dead-code / refactor-cleaner passes MUST skip `platform/components/**`.

> Rationale: keeps views thin and swappable, keeps the design system the single source of visual truth, and prevents the per-page style drift that the v2 migration is eliminating. A `<style>` block in a view is a signal that a component is missing — build the component instead.

### Page Decomposition Standard (CRITICAL — enforce on every page)

Every page (`views/**/index.vue`) MUST be decomposed into a **thin orchestrator** + **composable(s)** + **self-contained section components**. A monolithic `index.vue` with 300+ lines of inline state + template is a violation.

**Required structure for every page:**

```
views/<module>/
├── index.vue                    # Thin orchestrator (~50–80 lines)
├── use<Module>Data.ts           # Composable — ALL state, fetch, handlers, timers
└── components/
    ├── <Module>StatPanels.vue   # Stat cards row (uses useStatPanelsFromRegistry)
    ├── <Module>ListSection.vue  # Datatable / list section (uses TfoDataTable)
    ├── <Module>ChartXxx.vue     # Each chart as a SEPARATE component (uses TfoChartPanel)
    └── index.ts                 # Barrel exports
```

**Rules:**

0. **STAT PANEL ROW IS MANDATORY & FIRST (CRITICAL).** Every main page (`views/**/index.vue`, i.e. any top-level feature/list/overview page) MUST render a **TFO Card Stat Panel row as the very first content block after `TfoPageHeader`, BEFORE any other object/component** (before filters, charts, datatables, sections — everything). The row uses `TfoStatCard` (via `useStatPanelsFromRegistry` or an explicit `<div class="grid grid--stats">` of `TfoStatCard`s). **Card count rounding rule** — the row MUST contain exactly 4, 8, or 12 cards (never 3, 5, 6, 7, 9, 10, or 11):
   - If the natural metric count `x < 4` → **pad to 4** (add complementary metrics or summary roll-ups).
   - If `4 < x < 8` → **round up to 8** (drill deeper: split a composite metric, add per-status breakdowns).
   - If `8 < x < 12` → **round up to 12** (only when the page genuinely has 9–11 distinct KPIs that each earn their slot).
   - `x = 4`, `x = 8`, or `x = 12` are the ONLY valid counts.

   Values MUST come from **real data** (derived from the page's response/store), with a guaranteed non-empty fallback (derive counts from store data when the backend returns an empty stat array) so the row is **never blank in live mode**. A page that opens with a filter, chart, or table before a stat-panel row is a violation.

1. **`index.vue` is a thin orchestrator** — imports the composable + child components, renders them, wires events. Target ≤80 lines. NO inline data logic, NO fetch calls, NO chart option computations.

2. **All state/data logic lives in a composable** (`use<Module>Data.ts`) — refs, computeds, API calls, timers, watchers, event handlers. Returns everything the view + components need. The composable owns `onMounted`/`onUnmounted` lifecycle for data loading + refresh.

3. **Each visual section is a self-contained component** — receives data via props, emits events. A section = stat panel row, chart panel, filter sidebar, datatable, quick-links card, etc. Each chart (`TfoChartPanel`) is its OWN component (not bundled in a multi-chart wrapper).

4. **Charts** — each chart uses `TfoChartPanel` with `widget-id`, `signal`, `description`, `show-query-bar`, `:queries`, and a proper `tooltip` in the ECharts option. Multiple charts render side-by-side via `<div class="grid grid--2">`.

   **Chart grouping is MANDATORY (CRITICAL).** EVERY chart MUST live inside a `TfoSectionCard` (renders `tfo-card tfo-section-card`) — a chart is never rendered bare or in a plain `<div>`/`<n-card>`. The reference is `views/monitoring/agent/agent-components/AgentGraphs.vue` ("Resources Metrics"):
   - Wrap each logical group of charts in `<TfoSectionCard :title="t(...)" icon="carbon:..." v-model:collapsed="collapsed">` (title is always i18n; add en/id/ar keys). Optional `#actions` count badge.
   - **Layout depends on chart count — this is a DIFFERENT section-card shape:**
     - **Multiple charts** → a 2-column grid inside the section (`<div class="graphs-grid">` / `<div class="charts-grid-2">` / `<div class="grid grid--2">`).
     - **A single full-width chart** → a full-width single-column section (no 2-col grid).
   - **Group at the section/parent level, NOT per leaf.** A leaf `*Chart.vue` (one `TfoChartPanel`) is grouped by its parent section — do NOT give each leaf its own `TfoSectionCard` (no tiny-card explosion), and **never nest a `TfoSectionCard` inside another `TfoSectionCard`**.
   - **EXACTLY ONE `TfoSectionCard` per graph group — never zero, never double/multiple (NON-NEGOTIABLE).** Every graph MUST be wrapped by a `TfoSectionCard` (the graph's header/group card). The two failure modes are BOTH blocking violations:
     1. **Zero** — a graph rendered bare (in a plain `<div>`/`<n-card>`/`TfoCard`) with no `TfoSectionCard` group header.
     2. **Double / multiple** — a graph wrapped in more than one `TfoSectionCard` (e.g. a parent `TfoSectionCard` wrapping child sections that each already self-wrap a `TfoSectionCard`, or a leaf that adds its own `TfoSectionCard` inside an already-sectioned parent). One graph group = one, and only one, `TfoSectionCard`.
   - This applies to every module (SIGNALS, Network, Data Platform, Synthetic, Operations, Platform). Reva verifies it on every chart-bearing surface.

   **EVERY content block on a page MUST live inside a TFO Group Section (`TfoSectionCard`) — NEVER rendered "bebas"/bare (CRITICAL, NON-NEGOTIABLE).** This is the general form of the chart-grouping rule: it applies to ALL page content, not just charts. After the mandatory stat-panel row (rule 0), **every** subsequent block — a card grid, a finding/insight list, a key-value panel, a node graph, a datatable, an empty-state ("No findings", "No data", "No anomalies…"), a summary/results panel, an AI/composer surface — MUST be wrapped in a `TfoSectionCard` (title is i18n, optional `#actions` count badge) so it carries a proper group header. A block rendered bare in a plain `<div>`/`TfoCard`/`n-card`, or a bare `TfoEmptyState` sitting directly in the page/orchestrator with no section header, is a **blocking violation** — fix it by wrapping the block (both its populated AND its empty state) in one `TfoSectionCard`. The one-and-only-one rule from charts still holds: exactly ONE `TfoSectionCard` per group — never zero (bare), never nested/double. Stat-panel rows (rule 0) and the `TfoPageHeader` are the only top-level blocks exempt from a wrapping section. Reva verifies this on EVERY section of EVERY page, not just chart surfaces.

5. **Datatables** — use `TfoDataTable` with `TfoTableHeaderCell` headers (title + subtitle pattern). Action columns use `TfoTableActions`. Never hand-roll `<n-data-table>`.

6. **Stat panels** — use `TfoStatCard` via `useStatPanelsFromRegistry`, with `accent` + `valueColor` for colorful values.

7. **No `<style>` blocks** in ANY file under `views/` — all styling comes from TFO Components or global platform stylesheets.

8. **Barrel exports** — `components/index.ts` exports every component for clean imports.

**Reference implementations:** `views/home/` (Overview split), `views/telemetry/traces/` (Traces split).

### TFO Component Graph Standard (CRITICAL — enforce on every chart)

**Reference implementation: `K8S10001`** in `views/monitoring/kubernetes/clusters.vue`. Every chart in the platform MUST match this reference — same props, same height, same query-bar, same visual structure. When in doubt, open K8S10001 and copy its prop set.

#### Canonical `TfoChartPanel` template (match K8S10001 exactly)

```html
<TfoChartPanel
  widget-id="K8S10001"
  signal="metrics"
  icon="chart-line"
  unit="%"
  :title="t('...')"
  :subtitle="t('...')"
  :description="t('...')"
  :option="cpuTrendOption"
  :loading="loading"
  show-query-bar
  :query-collapsed="true"
/>
```

#### Required props (MANDATORY on EVERY `TfoChartPanel`)

| Prop                 | Value                                                | Notes                                                                                       |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `widget-id`          | `"XXX1####"` (e.g. `K8S10001`, `KFQ10001`, `MET10001`) | Unique registry ID. No duplicates. No kebab-case (`"kafka-throughput"` is BANNED).        |
| `signal`             | `"metrics"` / `"logs"` / `"traces"` / `"events"`    | Always the signal type, never an engine-specific string.                                    |
| `icon`               | Carbon icon (e.g. `"chart-line"`)                    | Panel header icon.                                                                          |
| `unit`               | `"%"`, `"ms"`, `"msg/s"`, `"B/s"`, …                 | Appended to tooltip values + y-axis. Omit only for unitless counts.                         |
| `:title`             | `t('module.chart.title')`                            | i18n key — never a hardcoded string.                                                        |
| `:subtitle`          | `t('module.chart.subtitle')`                         | Two-line header (title + subtitle).                                                         |
| `:description`       | `t('module.chart.description')`                      | Rendered in the panel header.                                                               |
| `:option`            | `computed<EChartsOption>`                            | MUST NOT set `grid`, `legend`, or `dataZoom`.                                               |
| `:loading`           | `loading` (wired to page/composable ref)             | Shows skeleton during fetch.                                                                |
| `show-query-bar`     | Present (no value = `true`)                          | **MANDATORY** — not optional. Every chart gets the collapsible TFQL query bar.              |
| `:query-collapsed`   | `true`                                               | **MANDATORY** — collapsed by default so the chart opens clean.                              |

> **`show-query-bar="false"` is BANNED.** Every full-size chart MUST show the query bar (collapsed). This is the K8S10001 standard.

#### Chart Size Tiers (3 levels)

| Tier | Component | Height | show-query-bar | Reference | Use Case |
| ------ | ----------- | -------- | ---------------- | ----------- | ---------- |
| **Full** | `TfoChartPanel` | `400` (default — omit `:height`) | ✅ `show-query-bar :query-collapsed="true"` | **K8S10001** | Main page charts, overview trends |
| **Mini** | `TfoChartPanel` with `:height="240"` | `240` | ✅ `show-query-bar :query-collapsed="true"` | **AGT10013** | Detail-panel mini charts (CPU/Mem/Disk side-by-side in a drawer) |
| **Mini (component)** | `TfoMiniGraph` | `120` default, `300` cap | ❌ N/A (different component) | `TfoMiniGraph.vue` | Dense monitoring grids with value badges |
| **Tiny** | `TfoTinyGraph` | `60` default, `150` cap | ❌ N/A (different component) | `TfoTinyGraph.vue` | Inline sparkline-style, supports any ECharts type (donut/gauge/scatter) |

**CRITICAL — Mini and Tiny charts still require ALL standard props** (`widget-id`, `signal`, `:description`, `:loading`, `icon`, `unit`, `:title`, `:subtitle`). The registry entry (Series Queries, Widget Properties, defaultQueries) is **MANDATORY**.

**Detail-panel Mini (`TfoChartPanel` @ 240) MUST expose the query metadata sections** — set `show-query-bar` + `:query-collapsed="true"` (NOT `show-query-bar="false"`). The **Series Queries / Widget Properties / Queries** sections render collapsed BELOW the chart, so the 240px height never limits them, and every detail-panel chart stays consistent with the full charts (from the registry `defaultQueries`). Only `TfoMiniGraph`/`TfoTinyGraph` (different components) omit the query bar. Reva flags any detail-panel `TfoChartPanel` with `show-query-bar="false"`.

**Resource-related trend section cards** use the title **`monitoring.kubernetes.shared.resourceUsageTrends`** ("Resource Usage Trends"), never a bare "Trends" (`shared.trends`), when the charts are CPU/Memory/Disk/Network/storage usage.

> **BANNED**: `:height="280"` / `"260"` / `"160px"` on `TfoChartPanel` — these are neither Full (400) nor detail-panel Mini (240). If the chart is a full panel → omit height (400). If it's a detail-panel mini → `:height="240"` (the **AGT10013** reference — `AgentDetailsCharts.vue` uses 240; this is the canonical mini height, matching the real UI).

#### Series Queries + Widget Properties + Queries (registry contract)

Every `widget-id` MUST have a corresponding entry in the graph registry at `src/constants/graphs/graph-registry-<module>.ts` with **all three query layers**:

```typescript
{
  graphId: "K8S10001",              // matches widget-id
  module: "K8S",                    // 3-letter module code
  title: "Cluster CPU Utilisation",  // chart title
  component: "BarChart",            // renderer type
  chartType: "bar",                 // ECharts type
  signalType: "metrics",            // signal source
  unit: "percent",                  // unit
  description: "...",               // what it shows
  dataSource: "kubernetes_metrics", // backend source

  // ── Series Queries (REQUIRED) ──────────────────────────────
  // The TFQL/PromQL expressions that power each line/series.
  // Every chart MUST have at least one; multi-series charts have one per line.
  defaultQueries: [
    {
      dialect: "tfql",
      expression: "FETCH metrics WHERE metric_name = 'k8s.node.cpu.usage' ...",
      legendFormat: "{{node_name}}",
      seriesKey: "node_name",
    },
  ],

  view: "monitoring/kubernetes/clusters.vue",  // view path
  position: "cluster-trends",                   // layout position key
}
```

A chart WITHOUT a registry entry (missing `defaultQueries`, missing `graphId`, or using a non-standard widget-id) is a **blocking violation**.

#### ECharts Option Rules (CRITICAL)

- **NEVER** set `grid`, `legend`, or `dataZoom` in the caller's `:option` — `TfoChart` injects the standard TFO bottom stack:
  - `grid.bottom: 58` — reserves room for the slider + legend below the x-axis
  - `dataZoom: [{ type: "inside" }, { type: "slider", bottom: 34, height: 18 }]`
  - `legend: { bottom: 6, left: "center" }`
- The stacking order from top to bottom: **plot area → x-axis → zoom-slider → legend**
- Overriding any of these keys re-stacks the elements and causes overlaps
- For time-axis charts: use `xAxis: { type: "time" }` — TfoChart auto-injects timezone-aware axis labels
- **Drag-to-select-time is the STANDARD on EVERY time-axis graph — no size/tier exception (ON by default).** `TfoChart` injects an ECharts `brush` (lineX) auto-activated via `takeGlobalCursor` — click-drag an area over the plot to set the GLOBAL absolute time window (`timeRangeStore.setAbsolute` → `appStore.globalTimeRange` → every chart + query refetches). This applies to ALL sizes: full `TfoChartPanel`, detail-panel minis, AND the compact `TfoMiniGraph`/`TfoTinyGraph` (their series-mode auto-switches to a `type:'time'` x-axis when the data are `[ts,value]` pairs, so a drag maps to a real window). The ONLY graphs without it are those with **no time dimension to select** — a non-time axis (pie/gauge/donut/scatter/radar, or a plain `number[]` sparkline like `TfoSparkline` that carries no timestamps). That is a data impossibility, not a policy exception. Do NOT add `brush`/`toolbox` in a consumer `:option` (TfoChart owns it) and do NOT re-implement it per view. Wheel/slider dataZoom stay purely visual; the drag = time filter. Opt a single chart out with `:time-brush="false"` on `TfoChart` (rare). The legacy `components/charts/TimeSeriesChart.vue` mirrors the same behavior (prop `time-brush`, default on; its x-axis is always `type:'time'`).

### TFO Node Graph Standard (CRITICAL — service/topology/hierarchy canvas graphs)

Applies to EVERY canvas-drawn **Node Graph** (`*NodeGraph.vue`): Tenancy (Region / Organization / Workspace / Tenant), Traces / Traces Detail / Traces Waterfall (Trace Service Map), Service Map, Network Map, API-Keys. These are distinct from `TfoChartPanel` charts — they render nodes/edges on a `<canvas>` inside `.node-graph-wrapper` with a legend + zoom overlay, and an "Expand" popup (`NModal`, class `node-graph-zoom-modal`).

**Overlay placement (inline graph AND popup — identical):**

1. **Legend → BOTTOM-LEFT, VERTICAL.** `flex-direction: column`, styled box (bg / border / radius / shadow), inset `bottom: 24px; left: 24px`. Each `.legend-item` is a row (colour swatch + label); swatches keep their semantic colours.
2. **Zoom controls → TOP-RIGHT, VERTICAL, COMPACT.** `flex-direction: column` (+ / − stacked), `top: 24px; right: 24px`, `height: fit-content`. NEVER a horizontal row, NEVER stretched full height.
3. **SINGLE-AXIS PIN (anti-stretch, NON-NEGOTIABLE).** An absolutely-positioned overlay MUST pin only ONE vertical axis. Setting BOTH `top` and `bottom` stretches the box top-to-bottom (the classic "zoom bar spans the whole height" bug). Always reset the other axis: zoom = `top: 24px; bottom: auto`, legend = `bottom: 24px; top: auto`. When overriding a lower-specificity rule that set the opposite axis, explicitly write `bottom: auto` / `top: auto`.

**Popup teleport rule (CRITICAL):** `NModal` teleports its content to `<body>`, OUTSIDE any page-scoped wrapper (`.trace-detail-page`, `.node-graph-wrapper`). So popup legend/zoom styling — box, position, AND `.legend-color` swatch colours — MUST be defined by **UNSCOPED** global rules (`.modal-legend` / `.modal-zoom-controls` / `.modal-legend .legend-color`). A selector like `.node-graph-wrapper .legend-color.total-time` or `.trace-detail-page .legend` will NOT reach the popup, so the popup loses its box/colours. Mirror every scoped legend/zoom rule onto an unscoped `.modal-*` equivalent.

**Reuse consistency:** when one `*NodeGraph.vue` component is rendered on multiple pages (e.g. `TraceNodeGraph` on Traces, Traces Detail, Traces Waterfall via `TraceNodeGraphCard`), style legend/zoom at the SHARED level (`.node-graph-wrapper .legend/.zoom-controls`), NOT under a page-only wrapper — otherwise the same component looks different per page. Fixing at the shared level keeps all pages + popups identical.

**Fit-to-canvas (MANDATORY, inline + popup):** node graphs draw at a fixed layout, so a bare `scale = 1` leaves the graph small/sparse in a tall canvas and SHRUNKEN in the large popup. Every node graph MUST scale+center to fill its canvas:

- Add `fitInlineView()` (bounding box over `graphData.value.nodes` using `getNodeRadius` + positions → set `scale`/`offset` to fill `containerRef`) and call it via `fitAndDraw()` in `onMounted`, the data/layout `watch`, and the `resize` listener.
- Add `fitModalView()` (same, for `modalContainerRef` → `modalScale`/`modalOffset`) and call it in `openZoomModal()` BEFORE `drawModal()`.
- Clamp scale (e.g. `Math.max(0.5, Math.min(2.4, s))`) with padding so few-node graphs don't over-zoom. Manual wheel/drag still overrides.

**Owning stylesheets:** `src/styles/tfo-node-graph-styles.scss` (base + `.modal-*`), `src/styles/refactor/registry/_traces-index.scss` (`.node-graph-wrapper .legend/.zoom-controls/.legend-color`), `src/platform/styles/components/_trace-detail.scss` (`.trace-detail-page .*` scoped + unscoped `.modal-*` for the teleported trace popup). Reva verifies all of the above on every node-graph surface.

### Vue 3 Patterns

- **ALWAYS** use `<script setup lang="ts">` for new components
- **ALWAYS** use `withDefaults(defineProps<Props>(), {...})` for typed props
- **ALWAYS** use `defineEmits<{...}>()` with kebab-case event names
- **ALWAYS** use Pinia setup syntax: `defineStore("name", () => {...})` with `ref()` / `computed()` / async functions
- **ALWAYS** use `storeToRefs()` in components for reactive store state
- **ALWAYS** lazy-load routes: `component: () => import("@/views/...")`
- Props: camelCase in script, kebab-case in templates
- Events: kebab-case (e.g., `@update:value`, `@chart-zoom`)
- Path alias: `@/` maps to `frontend/src/`
- Auto-imports: Vue APIs + composables are auto-imported (no manual import needed for `ref`, `computed`, etc.)

### Global Auto-Refresh (MANDATORY — every data poll)

EVERY periodic data refresh MUST use the GLOBAL refresh interval from the topbar
auto-refresh dropdown — **NEVER a hardcoded `setInterval(fn, 30000)`**. Source of
truth: `useAppStore().refreshInterval` (ms; **0 = OFF**). Canonical pattern
(reference `views/alerts/useAlertsData.ts`):

```ts
const appStore = useAppStore();
let timer: ReturnType<typeof setInterval> | null = null;
function startTimer() {
  if (timer) clearInterval(timer);
  if (appStore.refreshInterval > 0) {
    timer = setInterval(() => void refresh(), appStore.refreshInterval);
  }
}
onMounted(() => { /* initial load */; startTimer(); });
onUnmounted(() => { if (timer) clearInterval(timer); });
watch(() => appStore.refreshInterval, () => startTimer());   // re-arm on change
```

- Always guard `> 0` (skip arming when off) and **re-arm** via a `watch` on
  `appStore.refreshInterval` so changing the dropdown takes effect live.
- A composable that accepts an interval PARAM may honor an explicit caller
  override, but its DEFAULT must fall back to `appStore.refreshInterval`.
- Preserve any visibility/interaction pause. Non-data timers (countdowns,
  cooldowns, clocks, cache-TTL) are exempt. Reva flags any hardcoded data poll.

### Frontend Global Components

**Events Timeline** (for detail drawers):

- Use `.tfo-events-container` class (global styles in `src/styles/tfo-events.scss`)
- ALWAYS include `v-if="events.length > 0"` on `n-timeline` + `v-else` empty state with `.tfo-no-events`
- Title MUST be "Events", icon MUST be `carbon:event-schedule`
- DO NOT create local/scoped styles for events — all from global CSS

**View Raw JSON (GLOBAL STANDARD — `TfoRawJsonSection`):**

Any "Raw JSON" / "View Raw JSON" block in a detail drawer, right panel, or detail
view MUST use the standard **`TfoRawJsonSection`** component
(`@/platform/components/detail/TfoRawJsonSection.vue`) — NEVER a hand-rolled
`n-collapse` + `<pre>`, ad-hoc JSON `<div>`s, or a raw code block. It renders the
canonical framed **RAW JSON** section header + a collapsible **"View Raw JSON"**
toggle + a **Copy** button + syntax-highlighted, line-numbered JSON, fully
theme-aware, depending on NO global `.section`/`.json-*` classes. **Reference
implementation: `views/telemetry/logs/detail.vue`** (Logs Detail).

Canonical usage (copy this — the `tfo-rawjson-section detail-section` wrapper is
the standard):

```vue
<TfoRawJsonSection
  :data="record"
  :label="t('...rawJson')"          <!-- framed section header, e.g. "Raw JSON" -->
  :title="t('...viewRawJson')"      <!-- toggle title, e.g. "View Raw JSON" -->
  icon="code"
  :default-open="false"
  class="tfo-rawjson-section detail-section"
/>
```

- Import it directly: `import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue"` (also re-exported from `@/platform`).
- `data` is the real object to dump; `label`/`title` are i18n (`t(...)`), never literals.
- Pass `:hide-label` when the caller already provides its own `.detail-section`/`.section-label` header (avoids a double header).
- Do NOT re-style `.json-code-wrapper` / `.json-key` / `.line-number` etc. — all owned by the component. The older `raw-json-collapse` + `useRawJsonView` pattern is superseded by this component; migrate any raw-JSON block you touch to `TfoRawJsonSection`.

**Key-Value Color table (GLOBAL STANDARD — `TfoKeyValueColor`):**

Any "key: value" info section in a detail drawer / panel MUST use the standard
**`TfoKeyValueColor`** component (`@/platform` → `platform/components/tables/TfoKeyValueColor.vue`) — NEVER a hand-rolled `<table class="info-table">`, raw `<dl>`, or ad-hoc key/value `<div>` rows. It renders each row as a **colorful svg-icon + colorful font-color label** on the left and the value on the right, with a header (title + section icon + auto count badge), and is fully theme-aware (light/dark). It is the named, discoverable wrapper over `TfoKeyValueTable variant="info"` — use the wrapper, not the raw variant, in views.

- Pass `:rows` as `ColorKeyValueRow[]` (`{ key, value?, icon?, iconColor?, valueColor?, mono?, slot? }`), plus `title` + `icon` (section header) and optional `empty-text`. `key` and every string are i18n (`t(...)`), never literals.
- `icon` (carbon:*) + `iconColor` give the label its svg icon + colorful font-color; `valueColor` colors the value text; `mono` renders the value monospace (IDs, key hints, timestamps).
- **Tag-color values are PRESERVED via slots**: set `slot: '<name>'` on the row and render the rich value in `#value-<name>` — keep `NTag`/badge/progress with their own colors (semantic tags, entity `getEntityColor` pills, status/type tags) exactly as-is. Never flatten a tag value to plain text.
- `TfoKeyValueTable` keeps its default `variant="json"` (key | type | value, click-to-copy) for raw JSON dumps — that variant and its existing consumers are unchanged. Reference implementation: `views/settings/api-keys/components/api-key-detail/` (Info / Access / Usage).

**Usage / breakdown meter (GLOBAL STANDARD — `TfoUsageMeter`):**

Any per-level usage / quota / distribution breakdown (icon + name + value + progress bar rows) MUST use **`TfoUsageMeter`** (`@/platform` → `platform/components/data/TfoUsageMeter.vue`) — never hand-rolled `<div>` + `<NProgress>` rows. Pass `:items` as `UsageMeterItem[]` (`{ icon, color?, name, type?, value?, percentage }`); each row renders a tinted colored icon tile, name + type caption, right-aligned value + `%`, and a colored progress bar. Theme-aware, single-sourced styling. Reference: `api-key-detail/ApiKeyDetailUsage.vue` (Usage Breakdown by Level).

**Buttons (GLOBAL — `TfoButton`):** action buttons MUST be `TfoButton`, never raw `<NButton>`. Variants: `primary | secondary | ghost | danger | info | warning | success` — use the semantic colors (`info`/`warning`/`success`) for edit/rotate/activate-style actions and `danger` for destructive ones; leading icon via the `#icon-left` slot, `size="sm"` for dense action rows. A confirm step (e.g. revoke) may wrap the `TfoButton` in `NPopconfirm` (no TFO equivalent) via its `#trigger` slot.

**Datatable standard (GLOBAL — enforce on every `TfoDataTable`):**

1. **Header** — left cluster `[icon] TITLE (ALL CAPS) / subtitle`; right cluster colored **count tag (formatted number)** → **search input** → **Export CSV** → **Export JSON**. Enable via props: `title`, `subtitle`, `icon`, `show-count` + `count-label`, `searchable` (+ `search-placeholder`), `exportable` (+ `export-filename`). Never hand-roll the toolbar.
2. **Horizontal scroll — ADAPTIVE, never forced (CRITICAL).** A `TfoDataTable` MUST be able to scroll horizontally **only when the table is genuinely wider than the available screen/container**; it MUST NOT force an x-scrollbar (or over-wide inner content) when the viewport is wide enough to show every column comfortably. Concretely:
   - Set `:scroll-x="<totalColumnWidthPx>"` to the **real sum of column widths** so the x-slider appears (and `fixed` columns pin correctly) **when, and only when, that sum exceeds the container width**. On a wide screen where the sum fits, the table renders full-width with **no horizontal scrollbar and no wasted right-hand gutter** — columns flex to fill, they do not stay crammed at a fixed narrow width forcing a needless scroll.
   - NEVER hardcode a `scroll-x` larger than the true column-width sum (that manufactures a phantom scroll on wide screens), and NEVER omit it on tables that legitimately overflow on smaller screens (that crams columns). The value must track the actual columns.
   - Rationale: scroll-x is a **responsiveness affordance for narrow viewports**, not a default look. Wide screen → fits → no scroll; narrow screen / many columns → overflow → scroll. Both behaviors come from the same correctly-sized `scroll-x`, so size it to the columns and let the width decide.
3. **Action column** — build it with the global `createActionColumn(actions, onAction, options)` from `@/platform`. It enforces the standard automatically:
   - Header labeled **"Action"**, `align: 'center'`, and **`fixed: 'right'`** so it stays pinned at the far right of horizontal scroll.
   - **≤ 2 actions** → inline icon buttons + tooltip (`TfoTableActions`).
   - **> 2 actions** → overflow (⋮) dropdown (`TfoTableActionMenu`), with a **dashed divider** auto-inserted before the first `danger: true` action, which renders in the danger color (red). e.g. `Edit / View --- (dashed) --- Delete`.
   - Do NOT hand-wire `h(TfoTableActions | TfoTableActionMenu, …)` in views — pass `{ key, icon, label, danger?, disabled? }[]` to `createActionColumn` and let it pick the render mode.
4. **NEVER use the "eye" icon** (`carbon:view` / bare `view`) for view/detail — use **`magnify`** (`carbon:magnify`). App-wide, not just tables.
5. **Column header captions** (two-line header/subheader) — declare a `subtitle` on the column (e.g. `{ title: 'Type', subtitle: 'Instrument kind', key: 'type' }`); `TfoDataTable` auto-renders it via `TfoTableHeaderCell` — do NOT hand-wire `h(TfoTableHeaderCell, …)`.
6. **Time / datetime cells** — ANY row value tied to time (last seen, created/updated, `checked_at`, timestamps, …) MUST render via the global `timeCell()` from `@/platform` in a column `render`: `render: (row) => timeCell(row.lastSeen)`. It outputs the standard timezone-aware **`yyyy-mm-dd hh:mm:ss`** format with the `.tfo-time-cell` typography (**font-family `Inter`, font-size `11.52px`**, tabular figures). Do NOT hand-format time strings or apply ad-hoc `.timestamp-cell` styles in views.
7. **Action column background is OPAQUE — never transparent (CRITICAL).** Because the action column is `fixed: 'right'`, it floats over horizontally-scrolled cells; a transparent background lets scrolled content bleed through and read as overlapping. The fixed action column (header + body cells) MUST carry a **solid, theme-aware background** matching the table surface (light + dark) so scrolled rows never show through. This is owned by the global `TfoDataTable`/`createActionColumn` styling — do NOT leave the action cell background unset/`transparent`, and do NOT override it to a transparent value in a view.

**The 6 mandatory `TfoDataTable` guarantees** (a table is non-compliant if ANY is missing): (1) it IS a `TfoDataTable` (never raw `<n-data-table>`/`<NDataTable>`/hand-rolled `<table>`); (2) every column has a **`title` + `subtitle`** (two-line header); (3) **adaptive horizontal x-scroll** via a correctly-sized `:scroll-x` (= real sum of column widths) — scrolls only when columns exceed the viewport, and stays full-width with NO forced scrollbar/gutter when the screen is wide enough (rule 2 above); (4) an **action column** built with `createActionColumn` — >2 actions collapse into the (⋮) dropdown, with a separator before any `danger`/delete action rendered in the danger color; (5) the action column background is **opaque** (rule 7 above); (6) the toolbar has at minimum a **search/filter input** (`searchable`) plus **Export CSV and Export JSON** (`exportable`).

**Filter panels**:

- Use the global `TfoFilterSection` component (`@/platform`) for any "filters" region. It provides a theme-aware header bar (distinct background in light/dark) + a controls slot. Do NOT hand-roll `<div class="filters">` + scoped styles.

**Dropdown / Select standard (GLOBAL — `TfoSelect`):**

EVERY dropdown/select MUST be the global `TfoSelect` (`@/platform` → `platform/components/inputs/TfoSelect.vue`) — never a raw `<NSelect>`/`<n-select>` or `h(NSelect, …)` in a view/component (retroactive: convert any raw Naive select you touch). `TfoSelect` is a full passthrough wrapper over `NSelect` (same props/slots/filtering).

- **Multi-select is COMPACT by default (do NOT let tags grow / "memakan sizing").** The reference is the **Logs discover filters** (service / level / source multi-selects): a `multiple` select renders the tags that fit inline and collapses the rest into a **`+N`** counter — it never grows to multiple rows. `TfoSelect` enforces this: when `multiple` is set and the caller does NOT pass `max-tag-count`, it **defaults `max-tag-count="responsive"`** automatically. So a plain `<TfoSelect multiple …>` is already compliant.
- Pass `:max-tag-count="1"` only when you want a hard single-chip + `+N` cap (the Logs *service* dropdown look). Any explicit `max-tag-count` is respected over the default.
- Standard compact filter select: `<TfoSelect multiple size="small" clearable :options="…" :value="…" @update:value="…" class="filter-select-inline" />` (reference: `views/telemetry/logs/components/LogsDiscoverTab.vue`). A `multiple` select WITHOUT `max-tag-count` that grows past one row is a **blocking violation** (now prevented globally by the `TfoSelect` default — do not re-introduce a raw `NSelect` that bypasses it).

**Style import order in `main.ts`** (CRITICAL):

```typescript
import "virtual:uno.css";
import "@/styles/tfo-variables.scss";
import "@/styles/responsive-global.scss";
import "@/styles/tfo-line-number.scss";
import "@/styles/tfo-events.scss";
```

### Component Registry System

Frontend uses a centralized registry for UI components:

- **Graph Registry**: 260+ graph definitions (ID scheme: `XXX1####`)
- **Stat Panel Registry**: 158 stat panel definitions (ID scheme: `XXX2####`)
- **DataTable Registry**: 41 datatable definitions (ID scheme: `XXX3####`)

Module codes: HOM, DSH, MET, TRC, LOG, COR, EXP, ALR, RPT, UPT, STP, SVM, NWM, K8S, INF, AGT, RET, SUB, IAM, TEN, AUD, APK, NOT, LLM

Registry location: `frontend/src/constants/`

- `graphs/` - Per-module graph definitions
- `stat-panels/` - Per-module stat panel definitions
- `datatables/` - Per-module datatable definitions

#### Graph Registry — split-by-context file layout (MANDATORY)

A per-module graph registry (`graphs/graph-registry-<module>.ts`) MUST NOT grow into one giant `GraphDefinition[]` literal. When a registry file gets large (**rule of thumb: > ~400–500 LOC, or more than a handful of logical sections**), split it **by context** into a subfolder, exactly like `graphs/k8s/` + `graph-registry-k8s.ts`:

1. **Subfolder per module** — `graphs/<module-slug>/` (e.g. `k8s/`, `db-mssql/`, `infra/`, `service-map/`). One file per logical **section/context** (a page, a metric category, a detail-drawer group, an engine sub-area — mirror the file's existing `// ── section ──` comment groups). Each section file:
   - starts with `import type { GraphDefinition } from "../types";`
   - exports a **named** array `export const <BASE>_<SECTION>_GRAPHS: GraphDefinition[] = [ … ]` (e.g. `K8S_POD_GRAPHS`, `DBM_MSSQL_WAIT_STATS_GRAPHS`).
   - Target each section file at **a few hundred LOC max**.
2. **The `graph-registry-<module>.ts` becomes a THIN AGGREGATOR** — it keeps the **exact same public export symbol and file path** (e.g. `export const K8S_GRAPHS: GraphDefinition[]`, `DBM_MSSQL_GRAPHS`), `import type { GraphDefinition } from "./types";`, imports every section array from `./<module-slug>/*`, and spreads them **in the original order**:
   ```ts
   import type { GraphDefinition } from "./types";
   import { K8S_CLUSTER_GRAPHS } from "./k8s/clusters";
   // …
   export const K8S_GRAPHS: GraphDefinition[] = [ ...K8S_CLUSTER_GRAPHS, /* …in original order */ ];
   ```
3. **Lossless & non-breaking** — the split is a pure refactor: entry content copied **verbatim** (no graphId/title/query edits), the aggregated array has the **same entries, same count, same order** as before (verify: `graphId:` count and order unchanged vs the pre-split file). NEVER change the exported symbol name or the file path — `constants/graph-registry.ts` and other consumers import `<MODULE>_GRAPHS` by that exact name/path and MUST stay untouched.
4. **Verify before done** — run `vue-tsc --noEmit` (all aggregator imports must resolve) and confirm no duplicate `graphId`s were introduced. Reference: `graphs/k8s/` (13 context files + aggregator, 135 entries).

Apply the same layout to any new large module registry; small registries (well under the threshold) may stay single-file.

Composables bridge registries → components:

- `useGraphFromRegistry(graphId)` → ChartSeries[]
- `useStatPanelsFromRegistry(ids, valueMap)` → StatPanelConfig[]
- `useDataTableFromRegistry(datatableId)` → columns + pagination

### Frontend API Files

Structure: endpoint constants + mock data + `config.useMock` branching

```typescript
export const ENDPOINTS = {
  LIST_USERS: "/api/v2/iam/users",
  GET_USER: (id: string) => `/api/v2/iam/users/${id}`,
};

export const mockUsers = [
  /* ... */
];

export async function listUsers(): Promise<User[]> {
  if (config.useMock) return mockUsers;
  return api.get(ENDPOINTS.LIST_USERS);
}
```

## TFO Chart Legend Standard (global)

- Semua chart legend menggunakan `type: 'scroll'` (satu baris, tidak word-wrap ke atas).
- Saat jumlah item legend melebihi lebar grafik, slider legend aktif dan **tombol page (◀ ▶) harus di sisi KIRI** — `pageButtonPosition: 'start'` — posisinya di bawah zoom slider, tidak boleh di kanan (bertabrakan dengan time-duration detail readout).
- Implementasi tunggal ada di `frontend/src/platform/components/charts/TfoChart.vue` (legend config + grid bottom stack: legend 6 · slider 34 · x-axis 58). JANGAN override `legend`/`grid`/`dataZoom` di `:option` consumer.
- Tombol page hanya muncul saat overflow — sedikit series (muat dalam satu baris) = tanpa tombol, legend tetap center. Ini expected.

## TFO Right Panel & Vertical-Tab Form Standard

Setiap Right Panel (TfoDetailPanel) dan form Vertical Tab (TfoVerticalTabs modal) HARUS punya:

1. **Header** — `.detail-panel__head`: icon + title (line 1) + optional `title-extra` chip (line 2, code-style bordered monospace, ellipsis + tooltip), tombol `icon-btn close` di kanan, bottom-line divider.
2. **Footer** — tinted background strip (`--bg-section-head`), tinggi FIX **78px**, satu top divider. (Modal: `.n-card__action` + `tfo-modal-footer`; panel: `.detail-panel__foot`.)
3. **Buttons** — TFO Button standard: default action = primary filled (brand bg, font putih); lainnya primary **ghost** outline; height 38px, min-width 140px; icon-only (panah/close) = square `icon-only`. JANGAN pakai `quaternary` untuk action footer.

### Right Panel MINIMUM Content Standard (MANDATORY — every detail Right Panel)

Setiap Right Panel Details (TfoDetailPanel) WAJIB memenuhi struktur minimum berikut. Reva memverifikasi tiap poin pada setiap right-panel surface:

1. **Ukuran** — panel lebar (referensi saat ini ± **1028 × 1006 px**); panel details harus cukup lebar untuk 4 kolom stat-card, bukan drawer sempit.
2. **Header** — **Title + subtitle** (baris judul + caption), dan tombol **Close di pojok kanan atas** (`icon-btn close`).
3. **Header stat strip** — **Card Stat Panel (small)** (`TfoStatCard size="small"`) via slot `#stats`: **minimum 2×2 (4 kartu)**; boleh tumbuh sampai **maksimum 4×2 (4 kolom × 2 baris = 8 kartu)** — **JANGAN pernah lebih dari 2 baris**. Kolom = ceil(count / 2) dibatasi 4; lebar kartu mengecil saat kolom bertambah. Count valid: **4, 6, atau 8**, nilai dari data nyata.
4. **Body**:
   - 4.1. **`status-banner`** — banner status ringkas (`class="status-banner"`) di awal body.
   - 4.2. **Section header SERAGAM** — SEMUA heading section memakai **`TfoSectionLabel`** (`@/platform`, gaya `tfo-rawjson-section__header`: icon primary + label UPPERCASE 0.7rem di bar tinted). **`class="section-label"` dan `class="tfo-history__head"` DILARANG** — migrasikan ke `TfoSectionLabel` (opsional `:count` + slot `#actions`). Info tabel key/value tetap `TfoKeyValueColor`.
   - 4.3. **View Raw JSON** — WAJIB ada, memakai **`TfoRawJsonSection`** (`class="tfo-rawjson-section detail-section"`) — lihat standar "View Raw JSON" di atas.
5. **Footer** — strip footer ber-background tinted (`--bg-section-head`), memakai **`TfoButton` Component**: aksi footer = variant **ghost** (border outline), termasuk tombol **Close = `ghost`** border. JANGAN raw `NButton`/`quaternary`.

> Reference lengkap: `views/monitoring/kubernetes/resource-topology-components/ResourceDetailDrawer.vue` (stat strip + trends + `TfoRawJsonSection` + footer `TfoButton`). Header section pakai `TfoSectionLabel`.
