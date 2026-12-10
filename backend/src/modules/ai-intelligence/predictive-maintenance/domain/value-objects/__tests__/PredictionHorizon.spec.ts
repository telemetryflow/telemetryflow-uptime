import { HORIZON_MS, type PredictionHorizon } from "../PredictionHorizon";

describe("PredictionHorizon", () => {
  it("should map 1h to 3,600,000 ms", () => {
    expect(HORIZON_MS["1h"]).toBe(3_600_000);
  });

  it("should map 6h to 21,600,000 ms", () => {
    expect(HORIZON_MS["6h"]).toBe(21_600_000);
  });

  it("should map 24h to 86,400,000 ms", () => {
    expect(HORIZON_MS["24h"]).toBe(86_400_000);
  });

  it("should map 7d to 604,800,000 ms", () => {
    expect(HORIZON_MS["7d"]).toBe(604_800_000);
  });

  it("should define exactly four horizons", () => {
    expect(Object.keys(HORIZON_MS)).toHaveLength(4);
  });

  it("should have 7d as the largest horizon", () => {
    const values = Object.values(HORIZON_MS);
    expect(Math.max(...values)).toBe(HORIZON_MS["7d"]);
  });

  it("should have 1h as the smallest horizon", () => {
    const values = Object.values(HORIZON_MS);
    expect(Math.min(...values)).toBe(HORIZON_MS["1h"]);
  });

  it("should accept a valid PredictionHorizon type assignment", () => {
    const horizon: PredictionHorizon = "24h";
    expect(HORIZON_MS[horizon]).toBeGreaterThan(0);
  });
});
