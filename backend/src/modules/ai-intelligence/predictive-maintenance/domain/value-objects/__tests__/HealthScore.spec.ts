import { HealthScore } from "../HealthScore";

describe("HealthScore", () => {
  it("should create with value 0 (lower bound)", () => {
    const hs = new HealthScore(0);
    expect(hs.value).toBe(0);
  });

  it("should create with value 100 (upper bound)", () => {
    const hs = new HealthScore(100);
    expect(hs.value).toBe(100);
  });

  it("should create with a mid-range value", () => {
    const hs = new HealthScore(72);
    expect(hs.value).toBe(72);
  });

  it("should throw when value is below 0", () => {
    expect(() => new HealthScore(-1)).toThrow("HealthScore must be 0-100");
  });

  it("should throw when value is above 100", () => {
    expect(() => new HealthScore(101)).toThrow("HealthScore must be 0-100");
  });

  it("should throw for strongly negative values", () => {
    expect(() => new HealthScore(-999)).toThrow();
  });

  it("should accept decimal values within range", () => {
    const hs = new HealthScore(99.9);
    expect(hs.value).toBe(99.9);
  });
});
