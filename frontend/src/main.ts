/**
 * TelemetryFlow Uptime — Main Entry Point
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

// Legacy monitoring color variables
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

// Modal design system
import "@/styles/tfo-modal.scss";

// Alert rule form modal — TFO vertical-form popup (shared by Logs + Traces alerts).
import "@/styles/refactor/registry/alerts.scss";

// Chart zoom modal — full-screen expand popup (canvas + legend panel with
// per-series MIN/MAX/AVG/LAST stats). Lives in the refactor/registry tree and
// is not otherwise wired into the build, so the legend/stats-grid styling that
// TfoChartZoomModal.vue depends on must be imported explicitly here.
import "@/styles/refactor/registry/_chart-zoom-modal.scss";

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
    console.error("[TFO-Uptime Error]", err, { component: componentName, info });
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
