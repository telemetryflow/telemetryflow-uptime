/**
 * Unit tests: useUptimeOverview composable (pure computeds).
 */
import { describe, it, expect, vi } from "vitest";
import { ref, computed } from "vue";
import { i18n } from "@/platform/i18n";

// The composable calls `useI18n()` internally. In a bare (non-mounted) unit test
// there is no active setup context, so route it to the app's real global
// composer — real translations, no component mount needed.
vi.mock("vue-i18n", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useI18n: () => i18n.global };
});
import {
  useUptimeOverview,
  monitorResponseTime,
  type UptimeOverviewSummary,
} from "../composables/useUptimeOverview";
import type { Monitor } from "@/types/uptime";

function monitor(partial: Partial<Monitor>): Monitor {
  return {
    id: "m1",
    name: "Monitor 1",
    url: "https://a.example.com/health",
    type: "https",
    status: "up",
    interval: 60,
    timeout: 30,
    retries: 3,
    isActive: true,
    isPaused: false,
    tags: [],
    lastResponseTime: 100,
    ...partial,
  } as Monitor;
}

function summary(partial: Partial<UptimeOverviewSummary>): UptimeOverviewSummary {
  return {
    up: 0,
    down: 0,
    degraded: 0,
    paused: 0,
    avgUptime: 100,
    avgResponseTime: 0,
    total: 0,
    ...partial,
  };
}

describe("monitorResponseTime", () => {
  it("prefers avgResponseTime24h over lastResponseTime", () => {
    const m = monitor({ lastResponseTime: 100, uptimeStats: { avgResponseTime24h: 250 } as any });
    expect(monitorResponseTime(m)).toBe(250);
  });
  it("falls back to lastResponseTime then 0", () => {
    expect(monitorResponseTime(monitor({ lastResponseTime: 77 }))).toBe(77);
    expect(monitorResponseTime(monitor({ lastResponseTime: 0 }))).toBe(0);
  });
});

describe("useUptimeOverview.healthSegments", () => {
  it("only includes non-zero segments", () => {
    const monitors = ref<Monitor[]>([]);
    const stats = computed(() => summary({ up: 5, down: 2, degraded: 0, paused: 1 }));
    const { healthSegments } = useUptimeOverview({ monitors, stats });
    expect(healthSegments.value.map((s) => s.label)).toEqual(["Up", "Down", "Paused"]);
    expect(healthSegments.value[0].color).toBe("#22c55e");
  });
});

describe("useUptimeOverview.slowestMonitors", () => {
  it("ranks by response time desc, caps at 5, formats + colors", () => {
    const monitors = ref<Monitor[]>([
      monitor({ id: "a", name: "A", lastResponseTime: 1200 }),
      monitor({ id: "b", name: "B", lastResponseTime: 600 }),
      monitor({ id: "c", name: "C", lastResponseTime: 100 }),
      monitor({ id: "z", name: "Z", lastResponseTime: 0 }),
    ]);
    const stats = computed(() => summary({}));
    const { slowestMonitors } = useUptimeOverview({ monitors, stats });
    const items = slowestMonitors.value;
    expect(items).toHaveLength(3);
    expect(items[0].label).toBe("A");
    expect(items[0].displayValue).toBe("1200ms");
    expect(items[0].percent).toBe(100);
    expect(items[0].color).toBe("#ef4444"); // > 1000
    expect(items[1].color).toBe("#f59e0b"); // > 500
    expect(items[2].color).toBe("#22c55e"); // fast
  });

  it("returns empty when no response data", () => {
    const monitors = ref<Monitor[]>([monitor({ lastResponseTime: 0 })]);
    const stats = computed(() => summary({}));
    const { slowestMonitors } = useUptimeOverview({ monitors, stats });
    expect(slowestMonitors.value).toEqual([]);
  });
});

describe("useUptimeOverview.banner + hasIssues", () => {
  const monitors = ref<Monitor[]>([]);

  it("critical when down > 0 (with degraded detail)", () => {
    const stats = computed(() => summary({ down: 2, degraded: 1 }));
    const { banner, hasIssues } = useUptimeOverview({ monitors, stats });
    expect(hasIssues.value).toBe(true);
    expect(banner.value.severity).toBe("critical");
    expect(banner.value.title).toContain("2 monitors down");
    expect(banner.value.description).toContain("degraded");
  });

  it("critical without degraded detail", () => {
    const stats = computed(() => summary({ down: 1 }));
    const { banner } = useUptimeOverview({ monitors, stats });
    expect(banner.value.description).toContain("impacted");
  });

  it("warning when only degraded", () => {
    const stats = computed(() => summary({ degraded: 3 }));
    const { banner, hasIssues } = useUptimeOverview({ monitors, stats });
    expect(hasIssues.value).toBe(true);
    expect(banner.value.severity).toBe("warning");
    expect(banner.value.title).toContain("3 monitors degraded");
  });

  it("success when all healthy (singular grammar)", () => {
    const stats = computed(() => summary({ up: 1 }));
    const { banner, hasIssues } = useUptimeOverview({ monitors, stats });
    expect(hasIssues.value).toBe(false);
    expect(banner.value.severity).toBe("success");
    expect(banner.value.description).toContain("1 monitor reporting");
  });
});
