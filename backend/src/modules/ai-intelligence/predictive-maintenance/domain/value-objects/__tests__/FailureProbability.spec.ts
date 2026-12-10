import { FailureProbability } from "../FailureProbability";

describe("FailureProbability", () => {
  it("should create with value 0 (lower bound)", () => {
    const fp = new FailureProbability(0);
    expect(fp.value).toBe(0);
  });

  it("should create with value 1 (upper bound)", () => {
    const fp = new FailureProbability(1);
    expect(fp.value).toBe(1);
  });

  it("should create with a mid-range value", () => {
    const fp = new FailureProbability(0.75);
    expect(fp.value).toBe(0.75);
  });

  it("should throw when value is below 0", () => {
    expect(() => new FailureProbability(-0.01)).toThrow(
      "FailureProbability must be 0-1",
    );
  });

  it("should throw when value is above 1", () => {
    expect(() => new FailureProbability(1.01)).toThrow(
      "FailureProbability must be 0-1",
    );
  });

  it("should throw for strongly negative values", () => {
    expect(() => new FailureProbability(-100)).toThrow();
  });

  it("should accept edge value 0.5 without throwing", () => {
    const fp = new FailureProbability(0.5);
    expect(fp.value).toBe(0.5);
  });
});
