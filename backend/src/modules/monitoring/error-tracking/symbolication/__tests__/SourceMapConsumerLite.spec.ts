import {
  SourceMapConsumerLite,
  decodeVlqSegment,
  SourceMapV3,
} from "../SourceMapConsumerLite";

/**
 * Hand-authored Source Map v3 fixture (verified by the VLQ grammar):
 *
 *   mappings "AAAAA,KACAC"
 *     segment 1 "AAAAA" -> [0,0,0,0,0]
 *        genLine 1, genCol 0 -> source[0], origLine 1, origCol 0, name[0]
 *     segment 2 "KACAC" -> [5,0,1,0,1]
 *        genLine 1, genCol 5 -> source[0], origLine 2, origCol 0, name[1]
 */
const FIXTURE: SourceMapV3 = {
  version: 3,
  file: "bundle.js",
  sources: ["app.ts"],
  names: ["foo", "bar"],
  mappings: "AAAAA,KACAC",
};

describe("decodeVlqSegment", () => {
  it("decodes an all-zero segment to five zeros", () => {
    expect(decodeVlqSegment("AAAAA")).toEqual([0, 0, 0, 0, 0]);
  });

  it("decodes KACAC to [5,0,1,0,1]", () => {
    expect(decodeVlqSegment("KACAC")).toEqual([5, 0, 1, 0, 1]);
  });

  it("decodes a negative value (sign bit set)", () => {
    // 'D' = 3 -> value 3: sign bit 1, magnitude 1 -> -1
    expect(decodeVlqSegment("D")).toEqual([-1]);
  });

  it("throws on an invalid character", () => {
    expect(() => decodeVlqSegment("*")).toThrow(/Invalid Base64 VLQ/);
  });
});

describe("SourceMapConsumerLite.originalPositionFor", () => {
  let consumer: SourceMapConsumerLite;

  beforeEach(() => {
    consumer = new SourceMapConsumerLite(FIXTURE);
  });

  it("resolves the first mapping at generated (1,0)", () => {
    expect(consumer.originalPositionFor(1, 0)).toEqual({
      source: "app.ts",
      line: 1,
      column: 0,
      name: "foo",
    });
  });

  it("resolves to the greatest mapping at or before the column", () => {
    // column 3 is between genCol 0 and 5 -> first mapping still applies
    expect(consumer.originalPositionFor(1, 3)).toEqual({
      source: "app.ts",
      line: 1,
      column: 0,
      name: "foo",
    });
  });

  it("resolves the second mapping at generated (1,5)", () => {
    expect(consumer.originalPositionFor(1, 5)).toEqual({
      source: "app.ts",
      line: 2,
      column: 0,
      name: "bar",
    });
  });

  it("resolves to the second mapping for a column past it", () => {
    expect(consumer.originalPositionFor(1, 7)).toEqual({
      source: "app.ts",
      line: 2,
      column: 0,
      name: "bar",
    });
  });

  it("returns null for a generated line with no mappings", () => {
    expect(consumer.originalPositionFor(2, 0)).toBeNull();
  });

  it("applies sourceRoot when present", () => {
    const rooted = new SourceMapConsumerLite({ ...FIXTURE, sourceRoot: "src/" });
    expect(rooted.originalPositionFor(1, 0)?.source).toBe("src/app.ts");
  });

  it("throws on a map without mappings", () => {
    expect(
      () => new SourceMapConsumerLite({ sources: [], names: [] } as unknown as SourceMapV3),
    ).toThrow(/Invalid source map/);
  });
});
