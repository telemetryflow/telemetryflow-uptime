/**
 * Unit tests: useStatusPageOverview composable (pure computeds).
 */
import { describe, it, expect, vi } from "vitest";
import { ref } from "vue";
import { i18n } from "@/platform/i18n";

// The composable calls `useI18n()` internally. In a bare (non-mounted) unit test
// there is no active setup context, so route it to the app's real global
// composer — real translations, no component mount needed.
vi.mock("vue-i18n", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useI18n: () => i18n.global };
});
import { useStatusPageOverview } from "../composables/useStatusPageOverview";
import type { StatusPage } from "@/types/statuspage";

function page(partial: Partial<StatusPage>): StatusPage {
  return {
    id: "sp1",
    title: "Main",
    slug: "main",
    isPublic: true,
    overallStatus: "operational",
    monitors: [],
    activeIncidents: 0,
    ...partial,
  } as StatusPage;
}

describe("useStatusPageOverview.healthSegments", () => {
  it("counts each status bucket, drops zero buckets", () => {
    const statusPages = ref<StatusPage[]>([
      page({ overallStatus: "operational" }),
      page({ overallStatus: "degraded_performance" }),
      page({ overallStatus: "partial_outage" }),
      page({ overallStatus: "major_outage" }),
      page({ overallStatus: "maintenance" }),
    ]);
    const { healthSegments } = useStatusPageOverview({ statusPages });
    const map = Object.fromEntries(healthSegments.value.map((s) => [s.label, s.value]));
    expect(map).toEqual({ Operational: 1, Degraded: 1, Outage: 2, Maintenance: 1 });
  });
});

describe("useStatusPageOverview.incidentLeaders", () => {
  it("ranks by active incidents desc and caps at 5", () => {
    const statusPages = ref<StatusPage[]>([
      page({ title: "A", activeIncidents: 5 }),
      page({ title: "B", activeIncidents: 2 }),
      page({ title: "C", activeIncidents: 0 }),
    ]);
    const { incidentLeaders } = useStatusPageOverview({ statusPages });
    expect(incidentLeaders.value).toHaveLength(2);
    expect(incidentLeaders.value[0].label).toBe("A");
    expect(incidentLeaders.value[0].percent).toBe(100);
    expect(incidentLeaders.value[0].displayValue).toBe("5 active");
    expect(incidentLeaders.value[1].percent).toBe(40);
  });

  it("returns empty when no incidents", () => {
    const statusPages = ref<StatusPage[]>([page({ activeIncidents: 0 })]);
    const { incidentLeaders } = useStatusPageOverview({ statusPages });
    expect(incidentLeaders.value).toEqual([]);
  });
});

describe("useStatusPageOverview.banner + hasIncidents", () => {
  it("critical on outage", () => {
    const statusPages = ref<StatusPage[]>([
      page({ overallStatus: "major_outage", activeIncidents: 3 }),
    ]);
    const { banner, hasIncidents } = useStatusPageOverview({ statusPages });
    expect(hasIncidents.value).toBe(true);
    expect(banner.value.severity).toBe("critical");
    expect(banner.value.title).toContain("outage");
    expect(banner.value.count).toBe(3);
  });

  it("warning on incidents without outage", () => {
    const statusPages = ref<StatusPage[]>([
      page({ overallStatus: "degraded_performance", activeIncidents: 1 }),
    ]);
    const { banner } = useStatusPageOverview({ statusPages });
    expect(banner.value.severity).toBe("warning");
    expect(banner.value.title).toContain("1 active incident");
  });

  it("success when clear (singular grammar)", () => {
    const statusPages = ref<StatusPage[]>([page({ activeIncidents: 0 })]);
    const { banner, hasIncidents } = useStatusPageOverview({ statusPages });
    expect(hasIncidents.value).toBe(false);
    expect(banner.value.severity).toBe("success");
    expect(banner.value.description).toContain("1 status page");
  });
});
