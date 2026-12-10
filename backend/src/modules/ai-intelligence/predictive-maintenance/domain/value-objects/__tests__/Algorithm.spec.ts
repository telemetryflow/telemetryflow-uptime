import { ALGORITHMS, type Algorithm } from "../Algorithm";

describe("Algorithm", () => {
  it("should export exactly two algorithms", () => {
    expect(ALGORITHMS).toHaveLength(2);
  });

  it("should include linear-regression", () => {
    expect(ALGORITHMS).toContain("linear-regression");
  });

  it("should include holt-winters", () => {
    expect(ALGORITHMS).toContain("holt-winters");
  });

  it("should not include any unknown algorithm strings", () => {
    const unknown = ["random-forest", "arima", "lstm"];
    unknown.forEach((algo) => {
      expect(ALGORITHMS).not.toContain(algo);
    });
  });

  it("should accept valid Algorithm type at compile-time", () => {
    const algo: Algorithm = "holt-winters";
    expect(ALGORITHMS.includes(algo)).toBe(true);
  });

  it("should contain all algorithms as strings", () => {
    ALGORITHMS.forEach((a) => expect(typeof a).toBe("string"));
  });
});
