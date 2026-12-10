import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useLogsStore } from "@/store";
import LogsAlertsTab from "../LogsAlertsTab.vue";
import type { LogAlertRule, TriggeredAlert } from "@/types";

const makeRule = (overrides: Partial<LogAlertRule> = {}): LogAlertRule => ({
  id: "rule-1",
  name: "High Error Rate",
  description: "Alert when errors exceed threshold",
  query: "level:error",
  severity: "critical",
  enabled: true,
  conditions: [{ field: "count", operator: ">", value: 100, timeWindow: 300 }],
  useDefaultChannels: true,
  channelIds: [],
  createdAt: Date.now() - 86400000,
  updatedAt: Date.now() - 3600000,
  ...overrides,
});

const makeTriggeredAlert = (overrides: Partial<TriggeredAlert> = {}): TriggeredAlert => ({
  id: "alert-1",
  ruleId: "rule-1",
  ruleName: "High Error Rate",
  status: "firing",
  message: "Error rate exceeded 100",
  value: 150,
  service: "api-service",
  firedAt: Date.now() - 600000,
  resolvedAt: undefined,
  ...overrides,
});

const globalStubs = {
  TfoStatCard: { name: "TfoStatCard", template: `<div class="tfo-stat-card" :data-label="label" :data-value="String(value)" />`, props: ["label", "value", "icon", "accent"] },
  TfoDataTable: { name: "TfoDataTable", template: `<div class="tfo-data-table"><slot name="header-extra-left" /></div>`, props: ["columns", "data", "loading", "pagination"] },
  TfoCard: { name: "TfoCard", template: `<div class="tfo-card"><slot name="actions" /><slot /></div>`, props: ["title", "icon"] },
  TfoEmptyState: { name: "TfoEmptyState", template: `<div class="tfo-empty-state"><slot name="actions" /></div>`, props: ["icon", "title", "body"] },
  TfoIcon: { name: "TfoIcon", template: `<span class="tfo-icon" :data-icon="icon" />`, props: ["icon", "width", "height"] },
  NTag: { name: "NTag", template: `<span class="n-tag"><slot /></span>`, props: ["size", "type", "bordered"] },
  NSwitch: { name: "NSwitch", template: `<input type="checkbox" class="n-switch" :checked="value" @change="$emit('update:value', !value)" />`, props: ["value", "size"] },
  NButton: { name: "NButton", template: `<button class="n-button" @click="$emit('click')"><slot /><slot name="icon" /></button>`, props: ["type", "size", "quaternary"] },
  NButtonGroup: { name: "NButtonGroup", template: `<div class="n-button-group"><slot /></div>`, props: ["size"] },
  NInput: { name: "NInput", template: `<input class="n-input" />`, props: ["modelValue", "value"] },
  NTooltip: { name: "NTooltip", template: `<div><slot name="trigger" /><slot /></div>` },
  AlertRuleFormModal: { name: "AlertRuleFormModal", template: `<div class="alert-modal" />`, props: ["show", "rule"], emits: ["update:show", "save"] },
};

const makeGlobal = () => ({ global: { stubs: globalStubs } });

describe("LogsAlertsTab", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.exists()).toBe(true);
  });

  it("renders 4 stat cards", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.findAll(".tfo-stat-card")).toHaveLength(4);
  });

  it("shows correct stat card labels", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    const labels = wrapper.findAll(".tfo-stat-card").map((c) => c.attributes("data-label"));
    expect(labels).toContain("Alert Rules");
    expect(labels).toContain("Enabled");
    expect(labels).toContain("Firing");
    expect(labels).toContain("Resolved Today");
  });

  it("shows empty state when no rules", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".tfo-empty-state").exists()).toBe(true);
  });

  it("does not show empty state when rules exist", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule()] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".tfo-empty-state").exists()).toBe(false);
  });

  it("renders a rule card for each rule", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ id: "r1" }), makeRule({ id: "r2", name: "Low Disk" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.findAll(".rule-card")).toHaveLength(2);
  });

  it("displays rule name in rule card", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ name: "DB Error Rate Alert" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.text()).toContain("DB Error Rate Alert");
  });

  it("displays rule severity in uppercase", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ severity: "warning" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.text()).toContain("WARNING");
  });

  it("displays rule description when present", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ description: "Alerts when error rate is high for 5 minutes" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.text()).toContain("Alerts when error rate is high");
  });

  it("renders switch for each rule", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ id: "r1" }), makeRule({ id: "r2", name: "Rule 2" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.findAll(".tfo-toggle-row__check")).toHaveLength(2);
  });

  it("adds disabled class for disabled rules", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ enabled: false })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".rule-card.disabled").exists()).toBe(true);
  });

  it("does not add disabled class for enabled rules", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ enabled: true })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".rule-card.disabled").exists()).toBe(false);
  });

  it("shows correct total rules count in stat card", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ id: "r1" }), makeRule({ id: "r2", name: "R2" }), makeRule({ id: "r3", name: "R3" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    const rulesCard = wrapper.findAll(".tfo-stat-card").find((c) => c.attributes("data-label") === "Alert Rules");
    expect(rulesCard?.attributes("data-value")).toBe("3");
  });

  it("shows correct enabled rules count", () => {
    const store = useLogsStore();
    store.$patch({
      logAlertRules: [
        makeRule({ id: "r1", enabled: true }),
        makeRule({ id: "r2", name: "R2", enabled: false }),
        makeRule({ id: "r3", name: "R3", enabled: true }),
      ] as any,
    });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    const enabledCard = wrapper.findAll(".tfo-stat-card").find((c) => c.attributes("data-label") === "Enabled");
    expect(enabledCard?.attributes("data-value")).toBe("2");
  });

  it("shows correct firing count in stats", () => {
    const store = useLogsStore();
    store.$patch({
      triggeredAlerts: [
        makeTriggeredAlert({ id: "a1", status: "firing" }),
        makeTriggeredAlert({ id: "a2", status: "firing" }),
        makeTriggeredAlert({ id: "a3", status: "resolved" }),
      ] as any,
    });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    const firingCard = wrapper.findAll(".tfo-stat-card").find((c) => c.attributes("data-label") === "Firing");
    expect(firingCard?.attributes("data-value")).toBe("2");
  });

  it("shows view mode toggle buttons (list/grid)", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".tfo-btn-group").exists()).toBe(true);
  });

  it("renders alert history data table", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".tfo-data-table").exists()).toBe(true);
  });

  it("renders Create Rule button in toolbar", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.text()).toContain("Create Rule");
  });

  it("renders alert modal component", () => {
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".alert-modal").exists()).toBe(true);
  });

  it("renders triggered alerts as triggers on rule cards", () => {
    const store = useLogsStore();
    store.$patch({
      logAlertRules: [makeRule({ id: "rule-1" })] as any,
      triggeredAlerts: [makeTriggeredAlert({ id: "a1", ruleId: "rule-1", status: "firing" })] as any,
    });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.find(".trigger-item").exists()).toBe(true);
  });

  it("shows query code in rule details", () => {
    const store = useLogsStore();
    store.$patch({ logAlertRules: [makeRule({ query: "level:error AND service:api" })] as any });
    const wrapper = mount(LogsAlertsTab, makeGlobal());
    expect(wrapper.text()).toContain("level:error AND service:api");
  });
});
