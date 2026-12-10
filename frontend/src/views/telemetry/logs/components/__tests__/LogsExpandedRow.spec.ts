import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import LogsExpandedRow from "../LogsExpandedRow.vue";
import type { LogRecord } from "@/types";

const makeLog = (overrides: Partial<LogRecord> = {}): LogRecord => ({
  id: "log-abc123",
  timestamp: 1700000000000,
  observedTimestamp: 1700000001000,
  severityText: "error",
  severityNumber: 17,
  body: "Connection refused to database host",
  traceId: "trace-xyz789",
  spanId: "span-001",
  traceFlags: 1,
  resource: { "service.name": "api-service", "host.name": "node-1" },
  attributes: { "http.method": "GET", "http.status_code": 500 },
  scopeName: "opentelemetry",
  ...overrides,
});

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });
}

const stubs = {
  TfoIcon: { name: "TfoIcon", template: `<span class="tfo-icon" :data-icon="icon" />`, props: ["icon"] },
  TfoBadge: { name: "TfoBadge", template: `<span class="tfo-badge"><slot /></span>`, props: ["variant"] },
  NTooltip: { name: "NTooltip", template: `<div><slot name="trigger" /><slot /></div>` },
  NTabs: { name: "NTabs", template: `<div class="n-tabs" v-bind="$attrs"><slot /></div>`, props: ["value", "type", "size"] },
  NTabPane: { name: "NTabPane", template: `<div class="n-tab-pane" :data-name="name"><slot name="tab" /><slot /></div>`, props: ["name"] },
};

describe("LogsExpandedRow", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("renders without crashing", () => {
    const router = makeRouter();
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    expect(wrapper.exists()).toBe(true);
  });

  it("displays the log body message", () => {
    const router = makeRouter();
    const log = makeLog({ body: "Connection refused to database host" });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Connection refused to database host");
  });

  it("renders severity text in uppercase in header badge", () => {
    const router = makeRouter();
    const log = makeLog({ severityText: "warn" });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.find(".tfo-badge").text()).toContain("WARN");
  });

  it("shows service name badge when resource has service.name", () => {
    const router = makeRouter();
    const log = makeLog({ resource: { "service.name": "payment-service" } });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("payment-service");
  });

  it("does not show service badge when no service.name in resource", () => {
    const router = makeRouter();
    const log = makeLog({ resource: {} });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    const badges = wrapper.findAll(".tfo-badge");
    expect(badges).toHaveLength(1);
  });

  it("shows View Trace button when traceId is present", () => {
    const router = makeRouter();
    const log = makeLog({ traceId: "trace-123" });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("View Trace");
  });

  it("does not show View Trace button when traceId is absent", () => {
    const router = makeRouter();
    const log = makeLog({ traceId: undefined });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).not.toContain("View Trace");
  });

  it("shows Details button always", () => {
    const router = makeRouter();
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Details");
  });

  it("shows Copy button", () => {
    const router = makeRouter();
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Copy");
  });

  it("renders Fields and JSON tabs", () => {
    const router = makeRouter();
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Fields");
    expect(wrapper.text()).toContain("JSON");
  });

  it("shows Core Fields section", () => {
    const router = makeRouter();
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Core Fields");
  });

  it("shows Resource section when resource has entries", () => {
    const router = makeRouter();
    const log = makeLog({ resource: { "service.name": "api", "host.name": "node-1" } });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Resource");
  });

  it("shows Attributes section when attributes has entries", () => {
    const router = makeRouter();
    const log = makeLog({ attributes: { "http.method": "GET" } });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.text()).toContain("Attributes");
  });

  it("navigates to trace when View Trace is clicked", async () => {
    const router = makeRouter();
    await router.push("/");      // trigger initial navigation so isReady() resolves
    await router.isReady();
    const pushSpy = vi.spyOn(router, "push");
    const log = makeLog({ traceId: "trace-xyz" });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    const buttons = wrapper.findAll("button");
    const traceBtn = buttons.find((b) => b.text().includes("View Trace"));
    await traceBtn!.trigger("click");
    expect(pushSpy).toHaveBeenCalledWith("/traces/trace-xyz");
  });

  it("navigates to log detail when Details button is clicked", async () => {
    const router = makeRouter();
    await router.push("/");      // trigger initial navigation so isReady() resolves
    await router.isReady();
    const pushSpy = vi.spyOn(router, "push");
    const log = makeLog({ id: "log-detail-99" });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    const buttons = wrapper.findAll("button");
    const detailBtn = buttons.find((b) => b.text().includes("Details"));
    await detailBtn!.trigger("click");
    expect(pushSpy).toHaveBeenCalledWith("/logs/log-detail-99");
  });

  it("calls clipboard API on copy click", async () => {
    const router = makeRouter();
    const writeMock = vi.fn().mockResolvedValue(undefined);
    // Object.assign can't override the getter-only clipboard property in happy-dom;
    // use Object.defineProperty instead.
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeMock },
      writable: true,
      configurable: true,
    });
    const wrapper = mount(LogsExpandedRow, { props: { log: makeLog() }, global: { plugins: [router], stubs } });
    const buttons = wrapper.findAll("button");
    const copyBtn = buttons.find((b) => b.text().includes("Copy"));
    await copyBtn!.trigger("click");
    expect(writeMock).toHaveBeenCalled();
  });

  it("renders log with no traceId and no spanId gracefully", () => {
    const router = makeRouter();
    const log = makeLog({ traceId: undefined, spanId: undefined });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.exists()).toBe(true);
    expect(wrapper.text()).not.toContain("View Trace");
  });

  it("renders info level log", () => {
    const router = makeRouter();
    const log = makeLog({ severityText: "info", severityNumber: 9 });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.find(".tfo-badge").text()).toContain("INFO");
  });

  it("renders log with empty resource gracefully", () => {
    const router = makeRouter();
    const log = makeLog({ resource: {} });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.exists()).toBe(true);
  });

  it("renders log with empty attributes gracefully", () => {
    const router = makeRouter();
    const log = makeLog({ attributes: {} });
    const wrapper = mount(LogsExpandedRow, { props: { log }, global: { plugins: [router], stubs } });
    expect(wrapper.exists()).toBe(true);
  });
});
