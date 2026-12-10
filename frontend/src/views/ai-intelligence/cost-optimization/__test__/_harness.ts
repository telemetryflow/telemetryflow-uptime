// Shared test harness for cost-optimization specs.
import { defineComponent, h } from "vue";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia } from "pinia";

// Text-rendering stub for TfoDataTable (wraps n-data-table → needs
// config-provider + ResizeObserver, which crash happy-dom).
export const TfoDataTableStub = defineComponent({
  name: "TfoDataTable",
  props: {
    data: { type: Array, default: () => [] },
    columns: { type: Array, default: () => [] },
  },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as any[]).map((r, i) =>
          h(
            "div",
            { key: i, class: "stub-row" },
            Object.values(r)
              .filter((v) => typeof v === "string" || typeof v === "number")
              .join(" "),
          ),
        ),
      );
  },
});

export const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });

export const globalMount = () => ({
  plugins: [makeRouter(), createPinia()],
  stubs: {
    TfoDataTable: TfoDataTableStub,
    TfoChart: true,
    TfoChartPanel: true,
    TfoSparkline: true,
    CostSankeyChart: true,
    VChart: true,
    Teleport: true,
    TfoPageHeader: { template: "<div><slot name='actions' /><slot name='subtitle' /></div>" },
    TfoTopListCard: { template: "<div class='stub-toplist' />", props: ["items", "title"] },
    TfoSeverityBanner: { template: "<div class='stub-banner'><slot name='actions' /></div>", props: ["severity", "count"] },
    TfoCard: { template: "<div><slot /></div>" },
    TfoStatCard: { template: "<div class='stub-stat' />", props: ["label", "value"] },
    TfoButton: { template: "<button><slot /></button>" },
    TfoBadge: { template: "<span><slot /></span>" },
    TfoIcon: { template: "<span />" },
    TfoFilterSection: { template: "<div><slot /></div>" },
    NModal: { template: "<div><slot /><slot name='footer' /></div>" },
    NForm: { template: "<form><slot /></form>" },
    NFormItem: { template: "<div><slot /></div>" },
    NInput: { template: "<input />" },
    NInputNumber: { template: "<input />" },
    NSelect: { template: "<select />" },
    NSwitch: { template: "<input type='checkbox' />" },
    NSpace: { template: "<div><slot /></div>" },
    NProgress: { template: "<div />" },
  },
});

// Mounts a composable inside a host component and exposes its return API on vm.
export function harnessFor(useFn: () => Record<string, unknown>) {
  return defineComponent({
    setup(_, { expose }) {
      const api = useFn();
      expose(api);
      return () => h("div");
    },
  });
}

export const harnessGlobal = () => ({ plugins: [makeRouter(), createPinia()] });
