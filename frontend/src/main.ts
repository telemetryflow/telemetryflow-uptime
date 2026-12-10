/**
 * TFO-Viz Main Entry Point
 */

import { createApp } from "vue";
import pinia from "@/store";
import router from "@/router";
import { i18n } from "@/platform/i18n";
import { registerPermissionDirectives } from "@/directives";
import { config, whiteLabelConfig, applyWhiteLabelTheme } from "@/config";
import App from "./App.vue";

// ECharts renderer + chart/component registration (must be before any VChart mount)
import { setupECharts } from "@/platform/charts/echarts-setup";
setupECharts();

// dayjs UTC + timezone plugin (global setup — must be before any dayjs usage)
import "@/plugins/dayjs";

// UnoCSS
import "virtual:uno.css";

// TFO Platform v2 design system — full CSS cascade (tokens → root → base → layout → components → auth → responsive)
import "@/platform/styles/globals.scss";

// Legacy K8S / monitoring color variables (still used by old monitoring views)
import "@/styles/tfo-variables.scss";

// Line-numbered editor and JSON viewer (tfo-line-number.scss)
import "@/styles/tfo-line-number.scss";

// Events section styles
import "@/styles/tfo-events.scss";

// Global chart tooltip primitives — bold time header + dashed divider shared by
// every chart tooltip (ECharts `tooltip.formatter` HTML via tfoTooltipHtml and
// the TfoVolumeBars DOM tooltip). Loaded globally so the rules reach tooltips
// teleported to <body> by both surfaces.
import "@/styles/tfo-chart-tooltip.scss";

// Global filter layout (shared across DB, infra, agent, overview) — loaded
// globally so filter markup authored inside child components (e.g.
// InfraVmFilterSection) and inline in pages (Agent Monitoring) renders
// identically; a page's scoped styles cannot reach a child component's DOM.
import "@/platform/styles/components/_tfo-filter-layout.scss";

// Global section content layout (chart/stat grids inside TfoSectionCard bodies).
import "@/platform/styles/components/_tfo-section-layout.scss";

// Trace visualization styles (waterfall, flamegraph, service map, network map)
import "@/styles/tfo-trace-visualizations.scss";

// Modal design system
import "@/styles/tfo-modal.scss";

// Metrics Explorer page styles (query bar, examples, catalog table cells).
// Self-contained, page-scoped under `.metrics-page`. This partial lives in the
// refactor/registry tree which is not otherwise wired into the build, so the
// metrics view's custom classes need it imported explicitly here.
import "@/styles/refactor/registry/_metrics-index.scss";

// Alert rule form modal — TFO vertical-form popup (shared by Logs + Traces alerts).
import "@/styles/refactor/registry/alerts.scss";

// Logs page styles (discover tab, stream tab, patterns tab, alerts tab, analytics,
// fields sidebar, detail page). These partials live in the refactor/registry tree
// and are not otherwise wired into the build.
import "@/styles/refactor/registry/_logs-core.scss";
import "@/styles/refactor/registry/_logs-index.scss";
import "@/styles/refactor/registry/_logs-detail.scss";
import "@/styles/refactor/registry/_logs-fields-sidebar.scss";
import "@/styles/refactor/registry/_logs-discover-tab.scss";
import "@/styles/refactor/registry/_logs-patterns-tab.scss";

// Correlations page styles (correlations/index.vue, TimeBasedCorrelation, TraceBasedCorrelation).
import "@/styles/refactor/registry/_correlations-index.scss";

// Exemplars page styles (exemplars/index.vue — stat row, filter tags, datatable, drawer).
import "@/styles/refactor/registry/_exemplars-index.scss";

// Traces pages styles (tab nav, viz-page layout, RED monitor, detail page).
// These partials live in the refactor/registry tree and are not otherwise
// wired into the build, so they must be imported explicitly here.
import "@/styles/refactor/registry/_traces-core.scss";
import "@/styles/refactor/registry/_traces-index.scss";
import "@/styles/refactor/registry/_traces-detail.scss";
import "@/styles/refactor/registry/_traces-graphs.scss";

// Chart zoom modal — full-screen expand popup (canvas + legend panel with
// per-series MIN/MAX/AVG/LAST stats). Lives in the refactor/registry tree and
// is not otherwise wired into the build, so the legend/stats-grid styling that
// TfoChartZoomModal.vue depends on must be imported explicitly here.
import "@/styles/refactor/registry/_chart-zoom-modal.scss";

// Host Map region density grid — cartesian box layout grouping hosts by region.
import "@/styles/sfc/views/monitoring/infra/host-map/RegionGroupSection.scss";

// Offline icon library — registers the bundled Iconify collections (carbon eager)
// so every <Icon>/TfoIcon resolves from local data, never the Iconify CDN.
import "@/platform/icons/offline-icons";

// Create app
// Rebrand CSS vars (--primary etc.) before any component mounts
applyWhiteLabelTheme();

const app = createApp(App);

// Install plugins
app.use(pinia);
app.use(router);
app.use(i18n);

// Register custom directives
registerPermissionDirectives(app);

// Global error handler. Never log `vm` (the full reactive component instance):
// it can hold auth tokens, the user object, and other PII via its store
// references, which any console hook could then read. Log only the component's
// name, and gate verbose output to development builds.
app.config.errorHandler = (err, vm, info) => {
  if (import.meta.env.DEV) {
    const componentName =
      (vm as { $options?: { name?: string } } | null)?.$options?.name ??
      "unknown";
    console.error("[TFO-Viz Error]", err, { component: componentName, info });
  }
};

// Mount app
app.mount("#app");


// Set page title and meta from whitelabel config
document.title = config.appTitle;
const metaDesc = document.querySelector('meta[name="description"]');
if (metaDesc) {
  metaDesc.setAttribute("content", `${whiteLabelConfig.brandName} - ${whiteLabelConfig.brandTagline}`);
}

// Log app info
console.log(
  `%c ${config.appCode} %c ${whiteLabelConfig.brandTagline} `,
  "background: #3b82f6; color: white; padding: 4px 8px; border-radius: 4px 0 0 4px; font-weight: bold;",
  "background: #1e293b; color: white; padding: 4px 8px; border-radius: 0 4px 4px 0;",
);
