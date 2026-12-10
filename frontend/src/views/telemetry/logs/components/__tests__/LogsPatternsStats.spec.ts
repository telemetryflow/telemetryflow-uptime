import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import LogsPatternsStats from "../LogsPatternsStats.vue";
import type { StatPanelConfig } from "@/utils";

const makeStat = (title: string, value: number): StatPanelConfig => ({
  title,
  value,
  icon: "information",
  color: "primary",
  size: "small",
});

const stubs = {
  TfoStatCard: {
    name: "TfoStatCard",
    template: `<div class="stat-card" :data-label="label" :data-value="String(value)"><slot /></div>`,
    props: ["label", "value", "icon", "accent", "valueColor"],
  },
};

describe("LogsPatternsStats", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("renders without crashing when given empty arrays", () => {
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: [], levelGroup2Cards: [], summaryStatCards: [] },
      global: { stubs },
    });
    expect(wrapper.exists()).toBe(true);
  });

  it("renders a stat card for each levelStatCard", () => {
    const group1 = [makeStat("Info", 10), makeStat("Warn", 5), makeStat("Error", 2)];
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: group1, levelGroup2Cards: [], summaryStatCards: [] },
      global: { stubs },
    });
    expect(wrapper.findAll(".stat-card")).toHaveLength(3);
  });

  it("renders a stat card for each summaryStatCard", () => {
    const summary = [makeStat("Total Logs", 100), makeStat("Patterns", 15)];
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: [], levelGroup2Cards: [], summaryStatCards: summary },
      global: { stubs },
    });
    expect(wrapper.findAll(".stat-card")).toHaveLength(2);
  });

  it("renders both level and summary stat cards together", () => {
    const group1 = [makeStat("Info", 10), makeStat("Error", 2)];
    const summary = [makeStat("Total Logs", 200), makeStat("Services", 5)];
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: group1, levelGroup2Cards: [], summaryStatCards: summary },
      global: { stubs },
    });
    expect(wrapper.findAll(".stat-card")).toHaveLength(4);
  });

  it("passes label and value props to stat cards", () => {
    const group1 = [makeStat("Fatal", 3)];
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: group1, levelGroup2Cards: [], summaryStatCards: [] },
      global: { stubs },
    });
    const card = wrapper.find(".stat-card");
    expect(card.attributes("data-label")).toBe("Fatal");
    expect(card.attributes("data-value")).toBe("3");
  });

  it("renders two stats-row containers", () => {
    const wrapper = mount(LogsPatternsStats, {
      props: { levelGroup1Cards: [makeStat("Info", 1)], levelGroup2Cards: [], summaryStatCards: [makeStat("Total", 5)] },
      global: { stubs },
    });
    expect(
      wrapper.findAll(".patterns-stats__level-row, .patterns-stats__summary-row"),
    ).toHaveLength(2);
  });
});
