import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import LogsPatternsDetail from "../LogsPatternsDetail.vue";
import type { LogPatternDetail } from "@/types";

const makePattern = (overrides: Partial<LogPatternDetail> = {}): LogPatternDetail => ({
  id: "pat-1",
  pattern: "Error connecting to database <*>",
  matches: 1234,
  volume: [10, 20, 15, 30],
  service: "api-service",
  level: "error",
  examples: [],
  firstSeen: Date.now() - 86400000,
  lastSeen: Date.now(),
  trend: "stable",
  trendPercentage: 0,
  ...overrides,
});

const stubs = {
  TfoCard: { name: "TfoCard", template: `<div class="tfo-card"><slot name="header" /><slot /></div>` },
  TfoIcon: { name: "TfoIcon", template: "<span />" },
  NScrollbar: { name: "NScrollbar", template: "<div><slot /></div>" },
  NTag: { name: "NTag", template: `<span class="n-tag"><slot /></span>` },
};

describe("LogsPatternsDetail", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("renders without crashing", () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    expect(wrapper.exists()).toBe(true);
  });

  it("displays the pattern text", () => {
    const pattern = makePattern({ pattern: "Connection timeout on host <*>" });
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("Connection timeout on host");
  });

  it("displays match count formatted with commas", () => {
    const pattern = makePattern({ matches: 12345 });
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("12,345");
  });

  it("displays the level in uppercase", () => {
    const pattern = makePattern({ level: "warn" });
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("WARN");
  });

  it("displays the service name", () => {
    const pattern = makePattern({ service: "payment-service" });
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("payment-service");
  });

  it("emits close event when close button is clicked", async () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    await wrapper.find(".tfo-icon-btn").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();
    expect(wrapper.emitted("close")).toHaveLength(1);
  });

  it("displays Pattern Details header text", () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("Pattern Details");
  });

  it("shows first seen and last seen labels", () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("First Seen");
    expect(wrapper.text()).toContain("Last Seen");
  });

  it("shows sample events section", () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("Sample Events");
  });

  it("shows search matching logs button", () => {
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern: makePattern() },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("Search Matching Logs");
  });

  it("renders different patterns correctly", () => {
    const pattern = makePattern({ pattern: "NULL pointer exception in module <*>", level: "fatal" });
    const wrapper = mount(LogsPatternsDetail, {
      props: { pattern },
      global: { stubs },
    });
    expect(wrapper.text()).toContain("NULL pointer exception");
    expect(wrapper.text()).toContain("FATAL");
  });
});
