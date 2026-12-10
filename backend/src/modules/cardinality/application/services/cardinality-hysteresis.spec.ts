import {
  evaluateHysteresis,
  MIN_SUSTAINED_SAMPLES,
  COOLDOWN_DAYS,
} from "./cardinality-hysteresis";

const NOW = Date.parse("2026-09-27T00:00:00Z");

describe("cardinality-hysteresis evaluateHysteresis", () => {
  it("is sustained for a stable signal with enough samples", () => {
    const res = evaluateHysteresis({
      recommendedTier: "T2",
      stability: { sampleCount: 5, avgUniq: 1000, stddevUniq: 100 }, // CV 0.1
      lastTierChange: null,
      now: NOW,
    });
    expect(res.sustained).toBe(true);
  });

  it("is NOT sustained with too few samples", () => {
    const res = evaluateHysteresis({
      recommendedTier: "T2",
      stability: { sampleCount: MIN_SUSTAINED_SAMPLES - 1, avgUniq: 1000, stddevUniq: 10 },
      lastTierChange: null,
      now: NOW,
    });
    expect(res.sustained).toBe(false);
    expect(res.reason).toContain("sample");
  });

  it("is NOT sustained for an unstable (high-CV) non-explosion signal", () => {
    const res = evaluateHysteresis({
      recommendedTier: "T2",
      stability: { sampleCount: 6, avgUniq: 1000, stddevUniq: 900 }, // CV 0.9
      lastTierChange: null,
      now: NOW,
    });
    expect(res.sustained).toBe(false);
    expect(res.reason).toContain("unstable");
  });

  it("exempts explosion (T5) recommendations from the stability check", () => {
    const res = evaluateHysteresis({
      recommendedTier: "T5",
      stability: { sampleCount: 4, avgUniq: 1000, stddevUniq: 5000 }, // very volatile
      lastTierChange: null,
      now: NOW,
    });
    expect(res.sustained).toBe(true);
  });

  it("blocks a re-recommendation during the cooldown window", () => {
    const recent = new Date(NOW - (COOLDOWN_DAYS - 1) * 24 * 3_600_000).toISOString();
    const res = evaluateHysteresis({
      recommendedTier: "T2",
      stability: { sampleCount: 10, avgUniq: 1000, stddevUniq: 10 },
      lastTierChange: recent,
      now: NOW,
    });
    expect(res.sustained).toBe(false);
    expect(res.reason).toContain("cooldown");
  });

  it("allows a recommendation once the cooldown has elapsed", () => {
    const old = new Date(NOW - (COOLDOWN_DAYS + 5) * 24 * 3_600_000).toISOString();
    const res = evaluateHysteresis({
      recommendedTier: "T2",
      stability: { sampleCount: 10, avgUniq: 1000, stddevUniq: 10 },
      lastTierChange: old,
      now: NOW,
    });
    expect(res.sustained).toBe(true);
  });
});
