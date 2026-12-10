import { makeContext } from "./context";
import { generateTraces } from "./traces";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 909 });
}

describe("traces generator", () => {
  it("every trace has exactly one root (empty parent_span_id)", () => {
    const rows = generateTraces(makeCtx(), 200);
    const byTrace = new Map<string, typeof rows>();
    for (const r of rows) {
      const list = byTrace.get(r.trace_id) ?? [];
      list.push(r);
      byTrace.set(r.trace_id, list);
    }
    expect(byTrace.size).toBeGreaterThan(50);
    for (const [traceId, spans] of byTrace) {
      const roots = spans.filter((s) => s.parent_span_id === "");
      expect(roots).toHaveLength(1);
      expect(roots[0].service_name).toBe("api-gateway");
      expect(roots[0].span_kind).toBe("SERVER");
      expect(traceId).toMatch(/^[0-9a-f]{32}$/);
    }
  });

  it("parent_span_id always references a real span in the same trace", () => {
    const rows = generateTraces(makeCtx(), 300);
    const byTrace = new Map<string, Set<string>>();
    for (const r of rows) {
      const set = byTrace.get(r.trace_id) ?? new Set<string>();
      set.add(r.span_id);
      byTrace.set(r.trace_id, set);
    }
    for (const r of rows) {
      if (r.parent_span_id === "") continue;
      expect(byTrace.get(r.trace_id)!.has(r.parent_span_id)).toBe(true);
    }
  });

  it("children start within the parent's time window (root covers all)", () => {
    const rows = generateTraces(makeCtx(), 300);
    const byTrace = new Map<string, typeof rows>();
    for (const r of rows) {
      const list = byTrace.get(r.trace_id) ?? [];
      list.push(r);
      byTrace.set(r.trace_id, list);
    }
    for (const spans of byTrace.values()) {
      const root = spans.find((s) => s.parent_span_id === "")!;
      const rootStart = Date.parse(root.timestamp + "Z");
      const rootEnd = rootStart + root.duration_ns / 1e6;
      for (const s of spans) {
        const start = Date.parse(s.timestamp + "Z");
        expect(start).toBeGreaterThanOrEqual(rootStart);
        expect(start).toBeLessThanOrEqual(rootEnd);
      }
    }
  });

  it("schema fields are valid", () => {
    const rows = generateTraces(makeCtx(), 100);
    for (const r of rows) {
      expect(r.organization_id).toBe("org-1");
      expect(r.span_id).toMatch(/^[0-9a-f]{16}$/);
      expect(["UNSET", "OK", "ERROR"]).toContain(r.status_code);
      expect(["SERVER", "CLIENT", "INTERNAL", "PRODUCER"]).toContain(r.span_kind);
      expect(r.duration_ns).toBeGreaterThan(0);
      expect(Number.isInteger(r.duration_ns)).toBe(true);
      expect(r.span_attributes["http.status_code"]).toMatch(/^(200|500)$/);
    }
  });

  it("error rows carry http 500 and unset carries 200", () => {
    const rows = generateTraces(makeCtx(), 400);
    for (const r of rows) {
      if (r.status_code === "ERROR") expect(r.span_attributes["http.status_code"]).toBe("500");
      else expect(r.span_attributes["http.status_code"]).toBe("200");
    }
  });

  it("is deterministic for the same context", () => {
    expect(generateTraces(makeCtx(), 50)).toEqual(generateTraces(makeCtx(), 50));
  });
});
