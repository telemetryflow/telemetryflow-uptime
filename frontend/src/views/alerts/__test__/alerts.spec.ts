/**
 * Unit tests — Operations → Alerts feature (index, rules, composables, sections).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

// ── Mocks ──────────────────────────────────────────────────────────────────
const alertingApi = vi.hoisted(() => ({
  listInstancesAsAlerts: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  listRules: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  createRule: vi.fn().mockResolvedValue({}),
  updateRule: vi.fn().mockResolvedValue({}),
  getStats: vi.fn().mockResolvedValue({}),
  acknowledgeIncident: vi.fn().mockResolvedValue(true),
  resolveIncident: vi.fn().mockResolvedValue(true),
  silenceIncident: vi.fn().mockResolvedValue(true),
}));
vi.mock("@/api/alerting", () => ({ alertingApi, default: alertingApi }));

vi.mock("@/api/notification-channels", () => ({
  notificationChannelsApi: {
    listChannels: vi.fn().mockResolvedValue([]),
    getDefaultChannels: vi.fn().mockResolvedValue([]),
    setDefaultChannels: vi.fn().mockResolvedValue(undefined),
    createChannel: vi.fn().mockResolvedValue({}),
    updateChannel: vi.fn().mockResolvedValue({}),
    deleteChannel: vi.fn().mockResolvedValue(undefined),
    testChannel: vi.fn().mockResolvedValue({ success: true }),
  },
}));

vi.mock("@/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/config")>();
  return {
    ...actual,
    config: { ...actual.config, useMock: false },
    default: { ...actual.config, useMock: false },
  };
});

import { config } from "@/config";
import { useAlertsStore } from "@/store";
import { useAlertsData, renderAlertTemplate, formatAlertDuration, alertSource } from "../useAlertsData";
import { useAlertRulesData } from "../useAlertRulesData";
import type { Alert, AlertRule } from "@/types";

// ── Helpers ──────────────────────────────────────────────────────────────────
const TfoDataTableStub = defineComponent({
  name: "TfoDataTable",
  props: { data: { type: Array, default: () => [] } },
  emits: ["row-click"],
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as any[]).map((r, i) =>
          h("div", { key: i }, Object.values(r).filter((v) => typeof v === "string" || typeof v === "number").join(" ")),
        ),
      );
  },
});

const makeRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });

const globalOpts = () => ({
  global: {
    plugins: [createPinia(), makeRouter()],
    stubs: { TfoDataTable: TfoDataTableStub, TfoChart: true, TfoChartPanel: true, Teleport: true, TfoEvents: true },
  },
});

function makeAlert(over: Partial<Alert> = {}): Alert {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    ruleId: "rule-1",
    ruleName: "High CPU",
    status: "firing",
    severity: "critical",
    value: 92.5,
    labels: { service: "api" },
    annotations: {},
    startsAt: Date.now() - 3_600_000,
    updatedAt: Date.now(),
    ...over,
  };
}

function makeRule(over: Partial<AlertRule> = {}): AlertRule {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    name: "High Error Rate",
    description: "err rate",
    enabled: true,
    query: "rate(errors[5m])",
    condition: { operator: "gt", threshold: 5 },
    duration: "5m",
    severity: "critical",
    labels: {},
    annotations: {},
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...over,
  };
}

const HostAlerts = defineComponent({ setup: () => ({ api: useAlertsData() }), render: () => h("div") });
const HostRules = defineComponent({ setup: () => ({ api: useAlertRulesData() }), render: () => h("div") });

async function mountHost(Host: any) {
  const wrapper = mount(Host, globalOpts());
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  config.useMock = false;
  vi.clearAllMocks();
});

// ── Helpers unit ─────────────────────────────────────────────────────────────
describe("alert helpers", () => {
  it("renderAlertTemplate substitutes labels and value", () => {
    const a = makeAlert({ labels: { service: "web" }, value: 3.14159 });
    expect(renderAlertTemplate("{{ $labels.service }} at {{ $value }}", a)).toBe("web at 3.14");
    expect(renderAlertTemplate('{{ $value | printf "%.2f" }}', a)).toBe("3.14");
    expect(renderAlertTemplate("", a)).toBe("");
    expect(renderAlertTemplate("{{ $labels.missing }}", a)).toBe("");
  });

  it("renderAlertTemplate falls back monitor → monitor_id", () => {
    const a = makeAlert({ labels: { monitor_id: "m-9" } });
    expect(renderAlertTemplate("{{ $labels.monitor }}", a)).toBe("m-9");
  });

  it("formatAlertDuration covers days/hours/minutes/seconds", () => {
    const now = Date.now();
    expect(formatAlertDuration(makeAlert({ startsAt: now - 90_000_000, endsAt: now }))).toMatch(/d/);
    expect(formatAlertDuration(makeAlert({ startsAt: now - 7_200_000, endsAt: now }))).toMatch(/h/);
    expect(formatAlertDuration(makeAlert({ startsAt: now - 120_000, endsAt: now }))).toMatch(/m/);
    expect(formatAlertDuration(makeAlert({ startsAt: now - 5_000, endsAt: now }))).toMatch(/s/);
  });

  it("alertSource resolves label priority and unknown", () => {
    expect(alertSource(makeAlert({ labels: { service: "svc" } }))).toBe("svc");
    expect(alertSource(makeAlert({ labels: { monitor: "mon" } }))).toBe("mon");
    // Falls back to the rule name, then "unknown".
    expect(alertSource(makeAlert({ labels: {}, ruleName: "Monitor Down" }))).toBe("Monitor Down");
    expect(alertSource(makeAlert({ labels: {}, ruleName: "" }))).toBe("unknown");
  });
});

// ── useAlertsData ─────────────────────────────────────────────────────────────
describe("useAlertsData", () => {
  it("computes severity counts and stat cards", async () => {
    const wrapper = await mountHost(HostAlerts);
    const store = useAlertsStore();
    store.alerts = [
      makeAlert({ severity: "critical", status: "firing" }),
      makeAlert({ severity: "warning", status: "firing" }),
      makeAlert({ severity: "info", status: "firing" }),
      makeAlert({ severity: "critical", status: "resolved", endsAt: Date.now() }),
      makeAlert({ severity: "warning", status: "firing", annotations: { acknowledged: "true" } }),
      makeAlert({ severity: "info", status: "firing", annotations: { silenced: "true" } }),
    ];
    await nextTick();
    const api = (wrapper.vm as any).api;
    expect(api.criticalCount.value).toBe(1);
    expect(api.warningCount.value).toBe(2);
    expect(api.infoCount.value).toBe(2);
    expect(api.resolvedCount.value).toBe(1);
    expect(api.acknowledgedCount.value).toBe(1);
    expect(api.silencedCount.value).toBe(1);
    expect(api.statCards.value.length).toBe(8);
    expect(api.severityColor("critical")).toBe("#ef4444");
  });

  it("ranks noisiest sources and buckets trend series", async () => {
    const wrapper = await mountHost(HostAlerts);
    const store = useAlertsStore();
    store.alerts = [
      makeAlert({ labels: { service: "api" } }),
      makeAlert({ labels: { service: "api" } }),
      makeAlert({ labels: { service: "db" } }),
    ];
    await nextTick();
    const api = (wrapper.vm as any).api;
    expect(api.topSources.value[0]).toMatchObject({ label: "api", value: 2, percent: 100 });
    expect(api.topSources.value[1].label).toBe("db");
    const series = api.trendSeries.value;
    expect(series.critical.length).toBe(24);
    // most recent bucket has the 3 firing alerts (startsAt ~1h ago falls in a bucket)
    const total = series.critical.reduce((n: number, p: [number, number]) => n + p[1], 0);
    expect(total).toBe(3);
  });

  it("filters alerts by severity and search", async () => {
    const wrapper = await mountHost(HostAlerts);
    const store = useAlertsStore();
    store.alerts = [
      makeAlert({ ruleName: "Alpha", severity: "critical", labels: { service: "api" } }),
      makeAlert({ ruleName: "Beta", severity: "warning", labels: { service: "db" } }),
    ];
    await nextTick();
    const api = (wrapper.vm as any).api;
    api.severityFilter.value = ["warning"];
    await nextTick();
    expect(api.filteredAlerts.value).toHaveLength(1);
    api.severityFilter.value = [];
    api.searchQuery.value = "db";
    await nextTick();
    expect(api.filteredAlerts.value[0].ruleName).toBe("Beta");
  });

  it("select/acknowledge/silence/resolve delegate to the store", async () => {
    const wrapper = await mountHost(HostAlerts);
    const store = useAlertsStore();
    const ackSpy = vi.spyOn(store, "acknowledgeAlert");
    const silSpy = vi.spyOn(store, "silenceAlert");
    const resSpy = vi.spyOn(store, "resolveAlert");
    const api = (wrapper.vm as any).api;
    const a = makeAlert({ id: "a1" });
    api.selectAlert(a);
    expect(api.selectedAlert.value?.id).toBe("a1");
    expect(api.drawerOpen.value).toBe(true);
    api.acknowledge("a1");
    api.silence("a1");
    api.resolve("a1");
    expect(ackSpy).toHaveBeenCalledWith("a1");
    expect(silSpy).toHaveBeenCalledWith("a1");
    expect(resSpy).toHaveBeenCalledWith("a1");
  });

  it("refresh swallows fetch errors", async () => {
    const wrapper = await mountHost(HostAlerts);
    const store = useAlertsStore();
    vi.spyOn(store, "fetchBackendAlerts").mockRejectedValueOnce(new Error("boom"));
    await expect((wrapper.vm as any).api.refresh()).resolves.toBeUndefined();
  });
});

// ── useAlertRulesData ─────────────────────────────────────────────────────────
describe("useAlertRulesData", () => {
  it("filters by severity, status and search + reset", async () => {
    const wrapper = await mountHost(HostRules);
    const store = useAlertsStore();
    store.rules = [
      makeRule({ name: "CPU", severity: "critical", enabled: true }),
      makeRule({ name: "Mem", severity: "warning", enabled: false }),
    ];
    await nextTick();
    const api = (wrapper.vm as any).api;
    api.severityFilter.value = "critical";
    await nextTick();
    expect(api.filteredRules.value).toHaveLength(1);
    api.severityFilter.value = "all";
    api.statusFilter.value = "disabled";
    await nextTick();
    expect(api.filteredRules.value[0].name).toBe("Mem");
    api.statusFilter.value = "all";
    api.searchQuery.value = "cpu";
    await nextTick();
    expect(api.filteredRules.value[0].name).toBe("CPU");
    api.resetFilters();
    await nextTick();
    expect(api.filteredRules.value).toHaveLength(2);
  });

  it("open create/edit and store delegations", async () => {
    const wrapper = await mountHost(HostRules);
    const store = useAlertsStore();
    const toggleSpy = vi.spyOn(store, "toggleRule");
    const dupSpy = vi.spyOn(store, "duplicateRule");
    const delSpy = vi.spyOn(store, "deleteRule");
    const api = (wrapper.vm as any).api;
    api.openCreate();
    expect(api.showModal.value).toBe(true);
    expect(api.editingRule.value).toBeNull();
    const rule = makeRule({ id: "r9" });
    api.openEdit(rule);
    expect(api.editingRule.value?.id).toBe("r9");
    api.toggle("r9");
    api.duplicate("r9");
    api.remove("r9");
    expect(toggleSpy).toHaveBeenCalledWith("r9");
    expect(dupSpy).toHaveBeenCalledWith("r9");
    expect(delSpy).toHaveBeenCalledWith("r9");
  });

  it("save creates and updates via backend api", async () => {
    const wrapper = await mountHost(HostRules);
    const api = (wrapper.vm as any).api;
    const payload = {
      name: "New", query: "q", condition: { operator: "gt", threshold: 1 },
      severity: "warning", duration: "5m", useDefaultChannels: false, channelIds: ["c1"],
    } as any;
    await api.save(payload);
    expect(alertingApi.createRule).toHaveBeenCalled();
    api.editingRule.value = makeRule({ id: "r1" });
    await api.save(payload);
    expect(alertingApi.updateRule).toHaveBeenCalledWith("r1", expect.any(Object));
  });

  it("save uses the store in mock mode", async () => {
    const wrapper = await mountHost(HostRules);
    const store = useAlertsStore();
    const createSpy = vi.spyOn(store, "createRule");
    const updateSpy = vi.spyOn(store, "updateRule");
    config.useMock = true;
    const api = (wrapper.vm as any).api;
    const payload = {
      name: "MockRule", query: "q", condition: { operator: "gt", threshold: 2 },
      severity: "info", duration: "10m", useDefaultChannels: true,
    } as any;
    await api.save(payload);
    expect(createSpy).toHaveBeenCalled();
    api.editingRule.value = makeRule({ id: "r2" });
    await api.save(payload);
    expect(updateSpy).toHaveBeenCalledWith("r2", expect.any(Object));
  });
});

// ── Views ────────────────────────────────────────────────────────────────────
import AlertsIndex from "../index.vue";
import AlertRules from "../rules.vue";

describe("Alerts views", () => {
  it("index mounts and renders seeded alerts", async () => {
    const wrapper = mount(AlertsIndex, globalOpts());
    await flushPromises();
    // The mounted app installs its own pinia; seed that instance then re-render.
    useAlertsStore().alerts = [makeAlert({ ruleName: "Disk full" })];
    await flushPromises();
    expect(wrapper.find(".stub-data-table").exists()).toBe(true);
    expect(wrapper.text()).toContain("Disk full");
  });

  it("rules mounts and renders seeded rules", async () => {
    const wrapper = mount(AlertRules, globalOpts());
    await flushPromises();
    useAlertsStore().rules = [makeRule({ name: "Latency SLO" })];
    await flushPromises();
    expect(wrapper.text()).toContain("Latency SLO");
  });
});

// ── Section components ────────────────────────────────────────────────────────
import { AlertsStatPanels, AlertsSeverityBanner, AlertsTrendChart, AlertsTopSources, AlertsListSection, RulesFilterBar, RulesListSection } from "../components";
import AlertRuleFormModal from "../components/AlertRuleFormModal.vue";

describe("section components", () => {
  it("AlertsStatPanels renders cards", () => {
    const wrapper = mount(AlertsStatPanels, { ...globalOpts(), props: { cards: [{ label: "Critical", value: 3 } as any] } });
    expect(wrapper.text()).toContain("Critical");
  });

  it("AlertsSeverityBanner escalates severity", async () => {
    const crit = mount(AlertsSeverityBanner, { ...globalOpts(), props: { criticalCount: 2, warningCount: 0 } });
    expect(crit.text()).toContain("2 critical");
    const warn = mount(AlertsSeverityBanner, { ...globalOpts(), props: { criticalCount: 0, warningCount: 1 } });
    expect(warn.text()).toContain("1 warning");
    const ok = mount(AlertsSeverityBanner, { ...globalOpts(), props: { criticalCount: 0, warningCount: 0 } });
    expect(ok.text()).toContain("All clear");
    await ok.find("button").trigger("click");
    expect(ok.emitted("manage-rules")).toBeTruthy();
  });

  it("AlertsTrendChart mounts with series", () => {
    const empty: [number, number][] = [];
    const wrapper = mount(AlertsTrendChart, { ...globalOpts(), props: { series: { critical: empty, warning: empty, info: empty } } });
    expect(wrapper.exists()).toBe(true);
  });

  it("AlertsTopSources emits item-click", async () => {
    const wrapper = mount(AlertsTopSources, {
      ...globalOpts(),
      props: { items: [{ label: "api", value: 2, percent: 100 } as any] },
    });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("item-click")).toBeTruthy();
  });

  it("AlertsListSection renders rows and emits row-click", async () => {
    const wrapper = mount(AlertsListSection, {
      ...globalOpts(),
      props: { alerts: [makeAlert({ ruleName: "Node down" })], selectedAlert: makeAlert({ id: "s1" }) },
    });
    expect(wrapper.text()).toContain("Node down");
    (wrapper.findComponent(TfoDataTableStub).vm as any).$emit("row-click", makeAlert());
    expect(wrapper.emitted("row-click")).toBeTruthy();
  });

  it("RulesFilterBar emits apply", async () => {
    const wrapper = mount(RulesFilterBar, { ...globalOpts(), props: { search: "", severity: [], status: [], filteredCount: 0, totalCount: 0 } });
    await wrapper.find("button").trigger("click");
    expect(wrapper.emitted("apply")).toBeTruthy();
  });

  it("RulesListSection renders rules", () => {
    const store = useAlertsStore();
    store.notificationChannels = [{ id: "c1", name: "Slack", type: "slack", enabled: true } as any];
    const wrapper = mount(RulesListSection, {
      ...globalOpts(),
      props: { rules: [makeRule({ name: "Rule A", useDefaultChannels: false, channelIds: ["c1"] })] },
    });
    expect(wrapper.text()).toContain("Rule A");
  });
});

// ── AlertRuleFormModal ────────────────────────────────────────────────────────
describe("AlertRuleFormModal", () => {
  it("does not emit save when invalid, emits when valid", async () => {
    const wrapper = mount(AlertRuleFormModal, { ...globalOpts(), props: { show: true } });
    await flushPromises();
    (wrapper.vm as any).saveRule();
    expect(wrapper.emitted("save")).toBeFalsy();
    (wrapper.vm as any).form.name = "My Rule";
    (wrapper.vm as any).form.query = "up == 0";
    await nextTick();
    (wrapper.vm as any).saveRule();
    expect(wrapper.emitted("save")).toBeTruthy();
    expect(wrapper.emitted("saved")).toBeTruthy();
  });

  it("populates form in edit mode and closes", async () => {
    const wrapper = mount(AlertRuleFormModal, {
      ...globalOpts(),
      props: { show: false, rule: makeRule({ name: "Edit me", channelIds: ["c1"], useDefaultChannels: false }) },
    });
    await wrapper.setProps({ show: true });
    await flushPromises();
    expect((wrapper.vm as any).form.name).toBe("Edit me");
    (wrapper.vm as any).close();
    expect(wrapper.emitted("update:show")?.[0]).toEqual([false]);
  });

  it("computes condition preview", async () => {
    const wrapper = mount(AlertRuleFormModal, { ...globalOpts(), props: { show: true } });
    await flushPromises();
    (wrapper.vm as any).form.operator = "gte";
    (wrapper.vm as any).form.threshold = 80;
    await nextTick();
    expect((wrapper.vm as any).conditionPreview).toContain(">= 80");
  });
});
