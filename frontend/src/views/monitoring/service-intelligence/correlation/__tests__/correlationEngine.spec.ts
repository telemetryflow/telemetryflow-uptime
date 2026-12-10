import { describe, it, expect } from "vitest";
import {
  pearson,
  bucketStart,
  chooseStep,
  resampleToGrid,
  correlatePair,
  correlationMatrix,
  rankAgainst,
  normalizeForOverlay,
  logCountsSeries,
  strengthOf,
  MIN_OVERLAP,
  type SignalSeries,
} from "../correlationEngine";

const mk = (
  key: string,
  points: [number, number][],
  source: SignalSeries["source"] = "infra",
): SignalSeries => ({ key, label: key, source, unit: "", points });

describe("pearson", () => {
  it("returns 1 for a perfectly increasing linear relationship", () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBe(1);
  });

  it("returns -1 for a perfectly inverse relationship", () => {
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBe(-1);
  });

  it("returns null when fewer than MIN_OVERLAP pairs", () => {
    const short = Array.from({ length: MIN_OVERLAP - 1 }, (_, i) => i);
    expect(pearson(short, short)).toBeNull();
  });

  it("returns null when a series has zero variance", () => {
    expect(pearson([5, 5, 5, 5], [1, 2, 3, 4])).toBeNull();
  });

  it("clamps to [-1, 1]", () => {
    const r = pearson([1, 2, 3, 4, 5], [1.1, 1.9, 3.2, 3.8, 5.1]);
    expect(r).not.toBeNull();
    expect(r as number).toBeLessThanOrEqual(1);
    expect(r as number).toBeGreaterThanOrEqual(-1);
  });
});

describe("bucketStart", () => {
  it("floors a timestamp to its step bucket", () => {
    expect(bucketStart(1_000_500, 1_000)).toBe(1_000_000);
  });
});

describe("resampleToGrid", () => {
  it("averages values landing in the same bucket", () => {
    const grid = resampleToGrid(
      [
        [1_000, 10],
        [1_400, 20],
        [2_000, 5],
      ],
      1_000,
    );
    expect(grid.get(1_000)).toBe(15); // (10 + 20) / 2
    expect(grid.get(2_000)).toBe(5);
  });

  it("ignores non-finite points", () => {
    const grid = resampleToGrid(
      [
        [NaN, 10],
        [1_000, Infinity],
        [1_000, 4],
      ],
      1_000,
    );
    expect(grid.get(1_000)).toBe(4);
  });
});

describe("chooseStep", () => {
  it("falls back to one minute when there is no data", () => {
    expect(chooseStep([mk("a", [])])).toBe(60_000);
  });

  it("derives a step from the combined time range", () => {
    const step = chooseStep([mk("a", [[0, 1], [600_000, 2]])]);
    expect(step).toBeGreaterThan(0);
  });
});

describe("correlatePair", () => {
  it("correlates only on overlapping buckets", () => {
    const a = mk("a", [[0, 1], [1000, 2], [2000, 3], [3000, 4]]);
    const b = mk("b", [[0, 2], [1000, 4], [2000, 6], [3000, 8]]);
    const { r, n } = correlatePair(a, b, 1000);
    expect(r).toBe(1);
    expect(n).toBe(4);
  });

  it("reports a low overlap count and null r when buckets barely meet", () => {
    const a = mk("a", [[0, 1], [10_000, 2]]);
    const b = mk("b", [[50_000, 1], [60_000, 2]]);
    const { r, n } = correlatePair(a, b, 1000);
    expect(n).toBe(0);
    expect(r).toBeNull();
  });
});

describe("correlationMatrix", () => {
  it("has r=1 on the diagonal and is symmetric", () => {
    const list = [
      mk("a", [[0, 1], [1000, 2], [2000, 3]]),
      mk("b", [[0, 2], [1000, 4], [2000, 6]]),
    ];
    const cells = correlationMatrix(list, 1000);
    const diag = cells.find((c) => c.a === "a" && c.b === "a");
    expect(diag?.r).toBe(1);
    const ab = cells.find((c) => c.a === "a" && c.b === "b");
    const ba = cells.find((c) => c.a === "b" && c.b === "a");
    expect(ab?.r).toBe(ba?.r);
  });
});

describe("rankAgainst", () => {
  it("ranks the strongest absolute correlation first", () => {
    const primary = mk("p", [[0, 1], [1000, 2], [2000, 3], [3000, 4]]);
    const strongInverse = mk("inv", [[0, 8], [1000, 6], [2000, 4], [3000, 2]]);
    const weak = mk("weak", [[0, 1], [1000, 1.1], [2000, 0.9], [3000, 5]]);
    const ranked = rankAgainst([primary, strongInverse, weak], "p", 1000);
    expect(ranked[0].key).toBe("inv");
    expect(ranked[0].r).toBe(-1);
  });
});

describe("normalizeForOverlay", () => {
  it("scales values to 0..100 preserving timestamps", () => {
    const out = normalizeForOverlay([[0, 10], [1, 20], [2, 30]]);
    expect(out[0]).toEqual([0, 0]);
    expect(out[2]).toEqual([2, 100]);
  });

  it("maps a flat series to a constant 50", () => {
    const out = normalizeForOverlay([[0, 7], [1, 7]]);
    expect(out.every(([, v]) => v === 50)).toBe(true);
  });
});

describe("logCountsSeries", () => {
  const logs = [
    { timestamp: new Date(1000).toISOString(), severityNumber: 9 },
    { timestamp: new Date(1500).toISOString(), severityNumber: 17 },
    { timestamp: new Date(1800).toISOString(), severityNumber: 21 },
    { timestamp: null, severityNumber: 17 },
  ];

  it("counts all logs per bucket", () => {
    const series = logCountsSeries(logs, 1000);
    expect(series).toEqual([[1000, 3]]);
  });

  it("filters to error-severity logs when minSeverity is set", () => {
    const series = logCountsSeries(logs, 1000, 17);
    expect(series).toEqual([[1000, 2]]);
  });
});

describe("strengthOf", () => {
  it("buckets by absolute magnitude", () => {
    expect(strengthOf(0.9)).toBe("strong");
    expect(strengthOf(-0.5)).toBe("moderate");
    expect(strengthOf(0.25)).toBe("weak");
    expect(strengthOf(0.05)).toBe("none");
    expect(strengthOf(null)).toBe("none");
  });
});
