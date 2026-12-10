/**
 * Unit tests: StatusPageOverviewSection presentational component.
 */
import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { defineComponent, h } from "vue";
import StatusPageOverviewSection from "../components/StatusPageOverviewSection.vue";
import type { StatusPageBannerState } from "../composables/useStatusPageOverview";

const banner: StatusPageBannerState = {
  severity: "critical",
  title: "1 page reporting an outage",
  description: "1 active incident",
  count: 1,
};

const stub = (name: string, cls: string, clickable = false) =>
  defineComponent({
    name,
    props: ["title", "segments", "items", "loading", "severity", "description", "count"],
    emits: ["item-click"],
    setup: (p, { emit }) => () =>
      h(
        clickable ? "button" : "div",
        { class: cls, onClick: clickable ? () => emit("item-click", (p as any).items[0], 0) : undefined },
        (p as any).title ?? (p as any).severity,
      ),
  });

function factory(props: Record<string, unknown>) {
  return mount(StatusPageOverviewSection, {
    props: {
      banner,
      hasIncidents: true,
      healthSegments: [{ label: "Operational", value: 2, color: "#22c55e" }],
      incidentLeaders: [{ label: "P1", value: 3, percent: 100 }],
      ...props,
    } as any,
    global: {
      plugins: [createPinia()],
      stubs: {
        TfoSeverityBanner: stub("TfoSeverityBanner", "stub-banner"),
        TfoHealthDonut: stub("TfoHealthDonut", "stub-donut"),
        TfoTopListCard: stub("TfoTopListCard", "stub-toplist", true),
      },
    },
  });
}

describe("StatusPageOverviewSection", () => {
  it("shows the banner when incidents exist", () => {
    const w = factory({ hasIncidents: true });
    expect(w.find(".stub-banner").exists()).toBe(true);
    expect(w.find(".stub-donut").exists()).toBe(true);
  });

  it("hides banner when no incidents", () => {
    const w = factory({ hasIncidents: false });
    expect(w.find(".stub-banner").exists()).toBe(false);
  });

  it("re-emits select-page on item click", async () => {
    const w = factory({});
    await w.find(".stub-toplist").trigger("click");
    expect(w.emitted("select-page")).toBeTruthy();
    expect((w.emitted("select-page")![0][0] as any).label).toBe("P1");
  });
});
