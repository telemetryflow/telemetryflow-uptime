import {
  makeRng,
  pick,
  weighted,
  clamp,
  gauss,
  randInt,
  iso,
  trafficFactor,
  trafficWeightedTimestamp,
  generateIncidents,
  incidentAt,
  makeContext,
  SERVICES,
  VM_HOSTS,
} from "./context";

describe("faker context", () => {
  describe("makeRng", () => {
    it("is deterministic for the same seed", () => {
      const a = makeRng(42);
      const b = makeRng(42);
      const seqA = Array.from({ length: 10 }, () => a());
      const seqB = Array.from({ length: 10 }, () => b());
      expect(seqA).toEqual(seqB);
    });

    it("produces values in [0,1)", () => {
      const rng = makeRng(7);
      for (let i = 0; i < 1000; i++) {
        const v = rng();
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1);
      }
    });

    it("differs for different seeds", () => {
      const a = Array.from({ length: 5 }, () => makeRng(1)());
      const b = Array.from({ length: 5 }, () => makeRng(2)());
      expect(a).not.toEqual(b);
    });
  });

  describe("pick / weighted", () => {
    it("pick returns a member of the array", () => {
      const rng = makeRng(3);
      const arr = ["x", "y", "z"] as const;
      for (let i = 0; i < 50; i++) {
        expect(arr).toContain(pick(rng, arr));
      }
    });

    it("weighted respects zero-weight items", () => {
      const rng = makeRng(9);
      const items = ["a", "b"] as const;
      for (let i = 0; i < 100; i++) {
        expect(weighted(rng, items, [1, 0])).toBe("a");
      }
    });

    it("weighted with single item always returns it", () => {
      const rng = makeRng(11);
      expect(weighted(rng, ["only"] as const, [5])).toBe("only");
    });
  });

  describe("numeric helpers", () => {
    it("clamp bounds values", () => {
      expect(clamp(5, 0, 3)).toBe(3);
      expect(clamp(-2, 0, 3)).toBe(0);
      expect(clamp(2, 0, 3)).toBe(2);
    });

    it("gauss stays within reasonable sigma range", () => {
      const rng = makeRng(21);
      const draws = Array.from({ length: 2000 }, () => gauss(rng, 100, 10));
      const mean = draws.reduce((a, b) => a + b, 0) / draws.length;
      expect(mean).toBeGreaterThan(95);
      expect(mean).toBeLessThan(105);
      // ~99.7% within 3σ
      const within3s = draws.filter((d) => Math.abs(d - 100) < 30).length;
      expect(within3s / draws.length).toBeGreaterThan(0.99);
    });

    it("randInt is inclusive and in-range", () => {
      const rng = makeRng(31);
      const seen = new Set<number>();
      for (let i = 0; i < 500; i++) {
        const v = randInt(rng, 1, 5);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(5);
        seen.add(v);
      }
      expect(seen.size).toBe(5);
    });
  });

  describe("iso", () => {
    it("formats ClickHouse DateTime64 style (no Z suffix)", () => {
      expect(iso(Date.UTC(2026, 0, 2, 3, 4, 5))).toBe("2026-01-02T03:04:05.000");
    });
  });

  describe("trafficFactor (diurnal)", () => {
    it("night hours are quiet, midday is busy (local time)", () => {
      // trafficFactor works in LOCAL hours — construct local dates so the
      // assertion is timezone-independent.
      const night = trafficFactor(new Date(2026, 0, 15, 2, 0).getTime());
      const midday = trafficFactor(new Date(2026, 0, 15, 12, 0).getTime());
      expect(night).toBeLessThan(0.25);
      expect(midday).toBeGreaterThan(0.8);
    });

    it("always within [0.1, 1.5]", () => {
      for (let h = 0; h < 24; h++) {
        const f = trafficFactor(new Date(2026, 0, 15, h, 0).getTime());
        expect(f).toBeGreaterThanOrEqual(0.1);
        expect(f).toBeLessThanOrEqual(1.5);
      }
    });
  });

  describe("trafficWeightedTimestamp", () => {
    it("samples within the window", () => {
      const rng = makeRng(41);
      const from = Date.UTC(2026, 7, 17, 0, 0);
      const now = from + 6 * 3600_000;
      for (let i = 0; i < 100; i++) {
        const ts = trafficWeightedTimestamp(rng, from, now);
        expect(ts).toBeGreaterThanOrEqual(from);
        expect(ts).toBeLessThan(now);
      }
    });
  });

  describe("incidents", () => {
    it("generated windows are valid, bounded, and sorted", () => {
      const rng = makeRng(51);
      const from = Date.UTC(2026, 7, 17, 0, 0);
      const now = from + 24 * 3600_000;
      const incidents = generateIncidents(rng, from, now, SERVICES);
      expect(incidents.length).toBeLessThanOrEqual(2);
      for (let i = 0; i < incidents.length; i++) {
        const inc = incidents[i];
        expect(inc.from).toBeGreaterThanOrEqual(from);
        expect(inc.to).toBeLessThanOrEqual(now);
        expect(inc.to).toBeGreaterThan(inc.from);
        expect(SERVICES).toContain(inc.service);
        expect(["minor", "major", "critical"]).toContain(inc.severity);
        if (i > 0) expect(incidents[i].from).toBeGreaterThanOrEqual(incidents[i - 1].from);
      }
    });

    it("incidentAt matches only inside the window for the service", () => {
      const t0 = Date.UTC(2026, 7, 17, 10, 0);
      const inc = { service: "api-gateway", from: t0, to: t0 + 600_000, severity: "major" as const };
      expect(incidentAt([inc], "api-gateway", t0 + 1)).toBe(inc);
      expect(incidentAt([inc], "api-gateway", t0 + 600_000)).toBeNull();
      expect(incidentAt([inc], "auth-service", t0 + 1)).toBeNull();
    });
  });

  describe("makeContext", () => {
    it("builds a coherent context", () => {
      const from = Date.UTC(2026, 7, 17, 0, 0);
      const now = from + 6 * 3600_000;
      const ctx = makeContext({ orgId: "org-1", from, now, seed: 99 });
      expect(ctx.orgId).toBe("org-1");
      expect(ctx.from).toBe(from);
      expect(ctx.now).toBe(now);
      expect(ctx.hours).toBeCloseTo(6, 5);
      expect(ctx.buckets).toBeGreaterThanOrEqual(20);
      expect(ctx.incidents.length).toBeLessThanOrEqual(2);
      expect(ctx.hosts).toEqual(VM_HOSTS);
      expect(ctx.services).toEqual([...SERVICES]);
    });

    it("is deterministic for the same inputs", () => {
      const from = Date.UTC(2026, 7, 17, 0, 0);
      const now = from + 3600_000;
      const a = makeContext({ orgId: "o", from, now, seed: 5 });
      const b = makeContext({ orgId: "o", from, now, seed: 5 });
      const seqA = Array.from({ length: 10 }, () => a.rng());
      const seqB = Array.from({ length: 10 }, () => b.rng());
      expect(seqA).toEqual(seqB);
      expect(a.incidents).toEqual(b.incidents);
    });
  });
});
