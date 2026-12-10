import { makeContext, incidentAt } from "./context";
import { generateLogs, LEVELS, SEVERITY_NUMBER, drawLevel } from "./logs";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function ctxWith(overrides: Partial<Parameters<typeof makeContext>[0]> = {}) {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 1234, ...overrides });
}

describe("logs generator", () => {
  it("generates the requested count, sorted by timestamp", () => {
    const ctx = ctxWith();
    const rows = generateLogs(ctx, 500);
    expect(rows).toHaveLength(500);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].timestamp >= rows[i - 1].timestamp).toBe(true);
    }
  });

  it("every row is schema-valid", () => {
    const ctx = ctxWith();
    const rows = generateLogs(ctx, 300);
    for (const r of rows) {
      expect(r.organization_id).toBe("org-1");
      expect(ctx.services).toContain(r.service_name);
      expect(LEVELS.map((l) => l.toUpperCase())).toContain(r.severity_text);
      expect(SEVERITY_NUMBER[r.severity_text.toLowerCase() as keyof typeof SEVERITY_NUMBER]).toBe(r.severity_number);
      expect(r.body.length).toBeGreaterThan(0);
      expect(r.trace_id).toMatch(/^[0-9a-f]{32}$/);
      expect(r.span_id).toMatch(/^[0-9a-f]{16}$/);
      expect(r.resource_attributes["service.name"]).toBe(r.service_name);
      expect(r.resource_attributes["deployment.environment"]).toBe("production");
    }
  });

  it("timestamps land inside the window", () => {
    const ctx = ctxWith();
    const rows = generateLogs(ctx, 400);
    for (const r of rows) {
      const ts = Date.parse(r.timestamp + "Z");
      expect(ts).toBeGreaterThanOrEqual(FROM);
      expect(ts).toBeLessThanOrEqual(NOW);
    }
  });

  it("severity distribution is realistic (info dominates, trace/fatal rare)", () => {
    const ctx = ctxWith();
    const rows = generateLogs(ctx, 3000);
    const count: Record<string, number> = {};
    for (const r of rows) count[r.severity_text] = (count[r.severity_text] ?? 0) + 1;
    const pct = (l: string) => (count[l] ?? 0) / rows.length;
    expect(pct("INFO")).toBeGreaterThan(0.5);
    expect(pct("TRACE")).toBeLessThan(0.08);
    expect(pct("DEBUG")).toBeLessThan(0.2);
    expect(pct("FATAL")).toBeLessThan(0.05);
  });

  it("drawLevel amplifies errors under incident multiplier", () => {
    const rng = makeContext({ orgId: "o", from: FROM, now: NOW, seed: 77 }).rng;
    const baseline = Array.from({ length: 5000 }, () => drawLevel(rng, 1));
    const amplified = Array.from({ length: 5000 }, () => drawLevel(rng, 10));
    const errRate = (a: string[]) => a.filter((l) => l === "error" || l === "fatal").length / a.length;
    expect(errRate(amplified)).toBeGreaterThan(errRate(baseline) * 2);
  });

  it("error share spikes on the incident service only", () => {
    const from = Date.UTC(2026, 7, 17, 9, 0);
    const now = from + 2 * 3600_000;
    const ctx = makeContext({ orgId: "org-1", from, now, seed: 31337 });
    // Force a critical incident on auth-service covering the whole window
    ctx.incidents.push({
      service: "auth-service",
      from: from + 600_000,
      to: from + 3600_000,
      severity: "critical",
    });
    const rows = generateLogs(ctx, 4000);
    const inWindow = rows.filter((r) => {
      const ts = Date.parse(r.timestamp + "Z");
      return ts >= from + 600_000 && ts < from + 3600_000;
    });
    const auth = inWindow.filter((r) => r.service_name === "auth-service");
    const others = inWindow.filter((r) => r.service_name !== "auth-service");
    const errPct = (arr: typeof rows) =>
      arr.filter((r) => r.severity_text === "ERROR" || r.severity_text === "FATAL").length /
      Math.max(arr.length, 1);
    expect(errPct(auth)).toBeGreaterThan(errPct(others));
    expect(errPct(auth)).toBeGreaterThan(0.15);
    // incidentAt sanity used implicitly by the generator
    expect(incidentAt(ctx.incidents, "auth-service", from + 700_000)?.severity).toBe("critical");
  });

  it("is deterministic for the same context", () => {
    const a = generateLogs(ctxWith(), 100);
    const b = generateLogs(ctxWith(), 100);
    expect(a).toEqual(b);
  });
});
