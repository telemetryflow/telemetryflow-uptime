import { defineComponent, h } from "vue";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia } from "pinia";

export const TfoDataTableStub = defineComponent({
  name: "TfoDataTable",
  props: {
    data: { type: Array, default: () => [] },
    columns: { type: Array, default: () => [] },
    title: { type: String, default: "" },
  },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table", "data-title": props.title },
        (props.data as any[]).map((r, i) =>
          h(
            "div",
            { key: i, class: "stub-row" },
            Object.values(r as Record<string, unknown>)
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
    TfoStatCard: { template: "<div class='stub-stat' />", props: ["label", "value"] },
    TfoButton: { template: "<button @click=\"$emit('click')\"><slot /></button>" },
    TfoIcon: { template: "<span />" },
    TfoBadge: { template: "<span><slot /></span>" },
    NModal: { template: "<div><slot /><slot name='footer' /></div>" },
    NCard: { template: "<div><slot /><slot name='footer' /></div>" },
    NForm: { template: "<form><slot /></form>" },
    NFormItem: { template: "<div><slot /></div>" },
    NInput: { template: "<input />" },
    NSelect: { template: "<select />" },
    NSwitch: { template: "<input type='checkbox' />" },
    NSpace: { template: "<div><slot /></div>" },
    NTag: { template: "<span><slot /></span>" },
    NDrawer: { template: "<div><slot /></div>" },
    NDrawerContent: { template: "<div><slot /><slot name='header' /></div>" },
    NSkeleton: { template: "<div />" },
    NDivider: { template: "<hr />" },
    Teleport: true,
    CorrectiveMaintenancePlansTable: {
      template: "<div class='stub-plans-table'><slot name='actions' /></div>",
      props: ["plans", "loading", "canWrite", "columns"],
      emits: ["generate"],
    },
    RemediationApprovalModal: { template: "<div class='stub-approval' />", props: ["plan", "action", "loading"] },
    RemediationTriggerModal: { template: "<div class='stub-trigger' />", props: [] },
    RemediationPlanDetail: { template: "<div class='stub-detail' />", props: ["plan"] },
  },
});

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
