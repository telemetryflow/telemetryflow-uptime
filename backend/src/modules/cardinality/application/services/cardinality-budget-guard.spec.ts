import { evaluateBudget, type ResolvedBudget } from "./cardinality-budget-guard";

/**
 * Wave 7 — unit coverage for the pure OTLP-edge budget-guard decision.
 * Pillar 6: soft breach warns, hard breach sheds to T5 (never a silent drop),
 * notify threshold gives an early warning. Org is resolved by the caller — this
 * function is deterministic and side-effect free.
 */
describe("evaluateBudget", () => {
  const budget = (over: Partial<ResolvedBudget> = {}): ResolvedBudget => ({
    signalType: "metrics",
    softLimit: 1000,
    hardLimit: 5000,
    notifyThresholdPct: 80,
    ...over,
  });

  it("returns ok when observed is well within the soft limit", () => {
    // Arrange
    const b = budget();

    // Act
    const decision = evaluateBudget(b, 100);

    // Assert
    expect(decision.level).toBe("ok");
    expect(decision.shed).toBe(false);
    expect(decision.breachedLimit).toBeNull();
  });

  it("returns notify at the notify-threshold percentage of the soft limit", () => {
    // Arrange — 80% of 1000 = 800
    const b = budget();

    // Act
    const decision = evaluateBudget(b, 850);

    // Assert
    expect(decision.level).toBe("notify");
    expect(decision.shed).toBe(false);
    expect(decision.breachedLimit).toBe(1000);
  });

  it("returns soft (warn + profile, keep ingesting) at the soft limit", () => {
    // Act
    const decision = evaluateBudget(budget(), 1000);

    // Assert
    expect(decision.level).toBe("soft");
    expect(decision.shed).toBe(false);
    expect(decision.breachedLimit).toBe(1000);
    expect(decision.utilizationPct).toBe(1);
  });

  it("returns hard AND sheds when observed reaches the hard limit", () => {
    // Act
    const decision = evaluateBudget(budget(), 6000);

    // Assert
    expect(decision.level).toBe("hard");
    expect(decision.shed).toBe(true);
    expect(decision.breachedLimit).toBe(5000);
    expect(decision.utilizationPct).toBeGreaterThan(1);
  });

  it("prefers the hard breach over the soft breach when both are exceeded", () => {
    // Act — 6000 > soft(1000) and > hard(5000): hard must win
    const decision = evaluateBudget(budget(), 6000);

    // Assert
    expect(decision.level).toBe("hard");
  });

  it("never sheds when only a soft limit is configured", () => {
    // Act
    const decision = evaluateBudget(budget({ hardLimit: null }), 999_999);

    // Assert
    expect(decision.level).toBe("soft");
    expect(decision.shed).toBe(false);
  });

  it("returns ok with null utilization when no limits are configured", () => {
    // Act
    const decision = evaluateBudget(
      budget({ softLimit: null, hardLimit: null }),
      42,
    );

    // Assert
    expect(decision.level).toBe("ok");
    expect(decision.utilizationPct).toBeNull();
  });

  it("clamps an out-of-range notify percentage instead of misfiring", () => {
    // Arrange — bogus notifyPct should fall back to a sane range, not NaN
    const b = budget({ notifyThresholdPct: 9999 });

    // Act
    const decision = evaluateBudget(b, 500);

    // Assert — 500 < soft(1000) and below 100% of soft → ok
    expect(decision.level).toBe("ok");
  });

  it("treats negative / non-finite observed as zero (ok)", () => {
    // Act
    const decision = evaluateBudget(budget(), Number.NaN);

    // Assert
    expect(decision.level).toBe("ok");
    expect(decision.observed).toBe(0);
  });
});
