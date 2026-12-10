/**
 * Unit tests: UptimeOverviewSection presentational component.
 */
import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { defineComponent, h } from "vue";
import UptimeOverviewSection from "../components/UptimeOverviewSection.vue";
import type { UptimeBannerState } from "../composables/useUptimeOverview";

const banner: UptimeBannerState = {
  severity: "critical",
  title: "1 monitor down",
  description: "impacted",
  count: 1,
};

const TfoSeverityBannerStub = defineComponent({
  name: "TfoSeverityBanner",
  props: ["severity", "title", "description", "count"],
  setup: (p) => () => h("div", { class: "stub-banner" }, p.title),
});
const TfoHealthDonutStub = defineComponent({
  name: "TfoHealthDonut",
  props: ["title", "segments", "loading"],
  setup: (p) => () => h("div", { class: "stub-donut" }, p.title),
});
const TfoTopListCardStub = defineComponent({
  name: "TfoTopListCard",
  props: ["title", "items", "loading"],
  emits: ["item-click"],
  setup: (p, { emit }) => () =>
    h("button", { class: "stub-toplist", onClick: () => emit("item-click", p.items[0], 0) }, p.title),
});

function factory(props: Record<string, unknown>) {
  return mount(UptimeOverviewSection, {
    props: {
      banner,
      hasIssues: true,
      healthSegments: [{ label: "Up", value: 3, color: "#22c55e" }],
      slowestMonitors: [{ label: "A", value: 900, percent: 100 }],
      ...props,
    } as any,
    global: {
      plugins: [createPinia()],
      stubs: {
        TfoSeverityBanner: TfoSeverityBannerStub,
        TfoHealthDonut: TfoHealthDonutStub,
        TfoTopListCard: TfoTopListCardStub,
      },
    },
  });
}

describe("UptimeOverviewSection", () => {
  it("renders the severity banner when hasIssues", () => {
    const w = factory({ hasIssues: true });
    expect(w.find(".stub-banner").exists()).toBe(true);
    expect(w.find(".stub-donut").exists()).toBe(true);
    expect(w.find(".stub-toplist").exists()).toBe(true);
  });

  it("hides the banner when no issues", () => {
    const w = factory({ hasIssues: false });
    expect(w.find(".stub-banner").exists()).toBe(false);
  });

  it("re-emits select-slow when a top-list item is clicked", async () => {
    const w = factory({});
    await w.find(".stub-toplist").trigger("click");
    expect(w.emitted("select-slow")).toBeTruthy();
    expect((w.emitted("select-slow")![0][0] as any).label).toBe("A");
  });
});
