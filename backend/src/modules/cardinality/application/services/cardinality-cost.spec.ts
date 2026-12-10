import { estimateCost, USD_PER_GB_MONTH } from "./cardinality-cost";

describe("cardinality-cost estimateCost", () => {
  it("estimates an index-add (T4→T2) as a storage increase with scan reduction", () => {
    const est = estimateCost({
      currentTier: "T4",
      recommendedTier: "T2",
      uniqEstimate: 1000,
      avgSelectivityEst: 0.01,
    });
    expect(est.direction).toBe("increase");
    expect(est.indexBytesBefore).toBe(0);
    expect(est.indexBytesAfter).toBe(8000); // 1000 * 8 B/value
    expect(est.storageDeltaBytes).toBe(8000);
    expect(est.scanReductionPct).toBeGreaterThan(0);
    expect(est.isEstimate).toBe(true);
  });

  it("estimates a demote (T2→T4) as reclaimed storage (decrease)", () => {
    const est = estimateCost({
      currentTier: "T2",
      recommendedTier: "T4",
      uniqEstimate: 5000,
      avgSelectivityEst: 0.2,
    });
    expect(est.direction).toBe("decrease");
    expect(est.storageDeltaBytes).toBeLessThan(0);
    expect(est.scanReductionPct).toBeLessThan(0); // removes a pruning index
  });

  it("translates byte delta to a monthly $ delta at the blended rate", () => {
    const est = estimateCost({
      currentTier: "T4",
      recommendedTier: "T2",
      uniqEstimate: 1_000_000_000, // ~8 GB delta at 8 B/value
      avgSelectivityEst: 0.5,
    });
    const expected =
      Math.round((est.storageDeltaBytes / 1_000_000_000) * USD_PER_GB_MONTH * 100) /
      100;
    expect(est.monthlyCostDeltaUsd).toBe(expected);
  });

  it("caps scan reduction at 95% for a highly selective column", () => {
    const est = estimateCost({
      currentTier: "T4",
      recommendedTier: "T2",
      uniqEstimate: 100,
      avgSelectivityEst: 0,
    });
    expect(est.scanReductionPct).toBeLessThanOrEqual(95);
  });
});
