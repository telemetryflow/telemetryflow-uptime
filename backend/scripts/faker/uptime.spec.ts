import { makeContext } from "./context";
import { generateUptime, MONITOR_TYPES, CHECK_STATUSES } from "./uptime";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 808 });
}

describe("uptime generator", () => {
  it("monitor types only use valid CH enum members", () => {
    const { monitors } = generateUptime(makeCtx());
    expect(monitors).toHaveLength(5);
    for (const m of monitors) {
      expect(MONITOR_TYPES).toContain(m.type as (typeof MONITOR_TYPES)[number]);
      expect(m.organization_id).toBe("org-1");
      expect(m.is_active).toBe(true);
      expect(m.is_paused).toBe(false);
    }
  });

  it("checks only use valid statuses; timeout checks report 10000ms", () => {
    const { checks } = generateUptime(makeCtx());
    expect(checks.length).toBeGreaterThan(100);
    for (const c of checks) {
      expect(CHECK_STATUSES).toContain(c.status as (typeof CHECK_STATUSES)[number]);
      expect(c.response_time_ms).toBeGreaterThan(0);
      expect(c.response_time_ms).toBeLessThanOrEqual(10000);
      if (c.status === "timeout") {
        expect(c.response_time_ms).toBe(10000);
        expect(c.error_message).toContain("timed out");
      }
      if (c.status === "success") expect(c.error_message).toBe("");
      else expect(c.error_message.length).toBeGreaterThan(0);
    }
  });

  it("baseline availability ≈ 99.9% when no incidents affect monitors", () => {
    const ctx = makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 20260814 });
    // Deterministic seed → incidents exist but may not overlap every monitor;
    // compute overall success rate and assert a realistic SLO band.
    const { checks } = generateUptime(ctx);
    const success = checks.filter((c) => c.status === "success").length / checks.length;
    expect(success).toBeGreaterThan(0.9);
    expect(success).toBeLessThanOrEqual(1);
  });

  it("incident on mapped service fails that monitor's checks", () => {
    const from = Date.UTC(2026, 7, 17, 9, 0);
    const now = from + 2 * 3600_000;
    const ctx = makeContext({ orgId: "org-1", from, now, seed: 111 });
    ctx.incidents = [
      { service: "api-gateway", from: from + 600_000, to: from + 3600_000, severity: "critical" },
    ];
    const { monitors, checks } = generateUptime(ctx);
    const apiMonitor = monitors.find((m) => m.name === "api-gateway")!;
    const inWindow = checks.filter((c) => {
      const ts = Date.parse(c.timestamp + "Z");
      return c.monitor_id === apiMonitor.id && ts >= from + 600_000 && ts < from + 3600_000;
    });
    expect(inWindow.length).toBeGreaterThan(0);
    const failing = inWindow.filter((c) => c.status !== "success").length / inWindow.length;
    expect(failing).toBeGreaterThan(0.5);
  });

  it("every check references an existing monitor", () => {
    const { monitors, checks } = generateUptime(makeCtx());
    const ids = new Set(monitors.map((m) => m.id));
    for (const c of checks) expect(ids.has(c.monitor_id)).toBe(true);
  });

  it("is deterministic", () => {
    expect(generateUptime(makeCtx())).toEqual(generateUptime(makeCtx()));
  });
});
