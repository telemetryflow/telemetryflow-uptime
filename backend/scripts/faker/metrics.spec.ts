import { makeContext } from "./context";
import { generateMetrics, METRIC_NAMES } from "./metrics";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 4242 });
}

describe("metrics generator", () => {
  it("emits all 6 metrics per host per bucket with fleet consistency", () => {
    const ctx = makeCtx();
    const rows = generateMetrics(ctx);
    const hosts = ctx.hosts.slice(0, 8);
    const buckets = ctx.buckets + 1;
    expect(rows).toHaveLength(hosts.length * METRIC_NAMES.length * buckets);
    const seen = new Set(rows.map((r) => `${r.service_name}|${r.metric_name}|${r.timestamp}`));
    expect(seen.size).toBe(rows.length);
    for (const r of rows) {
      expect(hosts).toContain(r.service_name);
      expect(METRIC_NAMES).toContain(r.metric_name as (typeof METRIC_NAMES)[number]);
      expect(r.attributes.host).toBe(r.service_name);
      expect(r.attributes.instance).toBe(r.service_name);
    }
  });

  it("values respect physical bounds per metric", () => {
    const ctx = makeCtx();
    const rows = generateMetrics(ctx);
    for (const r of rows) {
      switch (r.metric_name) {
        case "cpu.usage":
        case "memory.usedPercent":
        case "disk.usedPercent":
          expect(r.value).toBeGreaterThanOrEqual(0);
          expect(r.value).toBeLessThanOrEqual(100);
          break;
        case "network.bytesSent":
        case "network.bytesRecv":
          expect(r.value).toBeGreaterThanOrEqual(1e4);
          expect(r.value).toBeLessThanOrEqual(9e6);
          break;
        case "http.requests.total":
          expect(Number.isInteger(r.value)).toBe(true);
          expect(r.value).toBeGreaterThanOrEqual(0);
          break;
      }
    }
  });

  it("disk usage is monotonically non-decreasing per host", () => {
    const ctx = makeCtx();
    const rows = generateMetrics(ctx);
    const byHost = new Map<string, number[]>();
    for (const r of rows.filter((r) => r.metric_name === "disk.usedPercent")) {
      const list = byHost.get(r.service_name) ?? [];
      list.push(r.value);
      byHost.set(r.service_name, list);
    }
    for (const [, list] of byHost) {
      for (let i = 1; i < list.length; i++) {
        expect(list[i]).toBeGreaterThanOrEqual(list[i - 1]);
      }
    }
  });

  it("per-host CPU stays near its own baseline (personality persists)", () => {
    const ctx = makeCtx();
    const rows = generateMetrics(ctx);
    const byHost = new Map<string, number[]>();
    for (const r of rows.filter((r) => r.metric_name === "cpu.usage")) {
      const list = byHost.get(r.service_name) ?? [];
      list.push(r.value);
      byHost.set(r.service_name, list);
    }
    // Host means should differ (personalities) but each stay within (1, 99.5)
    const means = [...byHost.values()].map((l) => l.reduce((a, b) => a + b, 0) / l.length);
    for (const m of means) {
      expect(m).toBeGreaterThan(1);
      expect(m).toBeLessThan(99.5);
    }
    const spread = Math.max(...means) - Math.min(...means);
    expect(spread).toBeGreaterThan(5); // not all hosts identical
  });

  it("is deterministic for the same context", () => {
    expect(generateMetrics(makeCtx())).toEqual(generateMetrics(makeCtx()));
  });
});
