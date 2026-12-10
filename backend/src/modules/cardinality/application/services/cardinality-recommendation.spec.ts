import {
  recommendTier,
  sortRecommendations,
  LOW_CARD_MAX,
  HIGH_CARD_MIN,
  FREQUENTLY_FILTERED_MIN,
  EXPLOSIVE_GROWTH_PCT,
} from "./cardinality-recommendation";

const base = {
  tableName: "logs",
  columnName: "level",
  collectorCapability: "otlp_logs",
  avgSelectivityEst: 0.1,
};

describe("recommendTier", () => {
  it("recommends T2 for a low-card, frequently-filtered T4 column", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T4",
      uniqEstimate: LOW_CARD_MAX - 1,
      growthPct7d: 5,
      filterQueryCount: FREQUENTLY_FILTERED_MIN,
    });
    expect(rec).not.toBeNull();
    expect(rec?.recommendedTier).toBe("T2");
    expect(rec?.priority).toBe("high");
  });

  it("recommends T3 for a high-card, frequently-filtered T4 column", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T4",
      uniqEstimate: HIGH_CARD_MIN + 1,
      growthPct7d: 5,
      filterQueryCount: FREQUENTLY_FILTERED_MIN + 5,
    });
    expect(rec?.recommendedTier).toBe("T3");
  });

  it("recommends T5 sampling for an exploding high-card column", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T4",
      uniqEstimate: HIGH_CARD_MIN + 1,
      growthPct7d: EXPLOSIVE_GROWTH_PCT + 50,
      filterQueryCount: 0,
    });
    expect(rec?.recommendedTier).toBe("T5");
    expect(rec?.priority).toBe("high");
  });

  it("recommends demotion to T4 for a cold indexed column", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T2",
      uniqEstimate: 500,
      growthPct7d: 0,
      filterQueryCount: 0,
    });
    expect(rec?.recommendedTier).toBe("T4");
  });

  it("returns null when the current tier is already optimal", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T2",
      uniqEstimate: 500,
      growthPct7d: 1,
      filterQueryCount: FREQUENTLY_FILTERED_MIN + 1,
    });
    expect(rec).toBeNull();
  });

  it("does not recommend indexing a plain high-card cold T4 column", () => {
    const rec = recommendTier({
      ...base,
      currentTier: "T4",
      uniqEstimate: HIGH_CARD_MIN + 1,
      growthPct7d: 1,
      filterQueryCount: 0,
    });
    expect(rec).toBeNull();
  });
});

describe("sortRecommendations", () => {
  it("orders by priority then by uniq estimate desc", () => {
    const recs = [
      { priority: "medium", uniqEstimate: 10 },
      { priority: "high", uniqEstimate: 5 },
      { priority: "high", uniqEstimate: 50 },
    ] as Parameters<typeof sortRecommendations>[0];
    const sorted = sortRecommendations(recs);
    expect(sorted[0].priority).toBe("high");
    expect(sorted[0].uniqEstimate).toBe(50);
    expect(sorted[2].priority).toBe("medium");
  });
});
