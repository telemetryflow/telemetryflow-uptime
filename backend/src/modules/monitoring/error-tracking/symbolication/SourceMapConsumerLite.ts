/**
 * SourceMapConsumerLite — a dependency-free Source Map v3 consumer (spec §14.2,
 * "tfo-symbolicator for JS"). Parses a standard source map JSON
 * ({ version, sources, names, mappings }) and resolves a generated
 * (line, column) back to its original source position.
 *
 * Implemented from the public Source Map v3 grammar (Base64 VLQ `mappings`),
 * NOT ported from Sentry or Mozilla `source-map` code — the repo intentionally
 * carries no `source-map` dependency and the algorithm is small and well-known.
 *
 * Pure + synchronous: no I/O, no framework deps, fully unit-testable.
 */

const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const CHAR_TO_INT: Record<string, number> = (() => {
  const table: Record<string, number> = {};
  for (let i = 0; i < BASE64_CHARS.length; i++) table[BASE64_CHARS[i]] = i;
  return table;
})();

const VLQ_CONTINUATION_BIT = 32; // bit 5
const VLQ_VALUE_MASK = 31; // bits 0-4

/**
 * Decode one Base64-VLQ segment (e.g. "KACAC") into its ordered integer
 * fields. Uses arithmetic (not `<<`) when assembling the magnitude so values
 * wider than 31 bits — possible for large bundles' columns — never overflow.
 */
export function decodeVlqSegment(segment: string): number[] {
  const values: number[] = [];
  let i = 0;
  while (i < segment.length) {
    let result = 0;
    let shift = 0;
    let continuation: boolean;
    do {
      if (i >= segment.length) {
        throw new Error("Unexpected end of VLQ segment");
      }
      const char = segment[i++];
      const digit = CHAR_TO_INT[char];
      if (digit === undefined) {
        throw new Error(`Invalid Base64 VLQ character: ${char}`);
      }
      continuation = (digit & VLQ_CONTINUATION_BIT) !== 0;
      result += (digit & VLQ_VALUE_MASK) * Math.pow(2, shift);
      shift += 5;
    } while (continuation);

    const shouldNegate = (result & 1) === 1;
    result = Math.floor(result / 2);
    values.push(shouldNegate ? -result : result);
  }
  return values;
}

export interface SourceMapV3 {
  version?: number;
  file?: string;
  sourceRoot?: string;
  sources: string[];
  names: string[];
  mappings: string;
}

export interface OriginalPosition {
  source: string | null;
  line: number | null; // 1-based
  column: number | null; // 0-based
  name: string | null;
}

interface DecodedMapping {
  generatedColumn: number; // 0-based
  sourceIndex: number;
  originalLine: number; // 1-based
  originalColumn: number; // 0-based
  nameIndex: number; // -1 when absent
}

/**
 * Parses a Source Map v3 and answers {@link originalPositionFor}. Generated
 * columns reset per generated line; source/original/name indices are
 * continuous across the whole `mappings` string (per the v3 spec).
 */
export class SourceMapConsumerLite {
  private readonly sources: string[];
  private readonly names: string[];
  private readonly sourceRoot: string;
  /** generatedLine (1-based) -> mappings sorted by generatedColumn ascending. */
  private readonly byLine = new Map<number, DecodedMapping[]>();

  constructor(map: SourceMapV3) {
    if (!map || typeof map.mappings !== "string") {
      throw new Error("Invalid source map: missing `mappings`");
    }
    this.sources = Array.isArray(map.sources) ? map.sources : [];
    this.names = Array.isArray(map.names) ? map.names : [];
    this.sourceRoot = typeof map.sourceRoot === "string" ? map.sourceRoot : "";
    this.parse(map.mappings);
  }

  static fromJson(json: string | SourceMapV3): SourceMapConsumerLite {
    const map = typeof json === "string" ? (JSON.parse(json) as SourceMapV3) : json;
    return new SourceMapConsumerLite(map);
  }

  private parse(mappings: string): void {
    const lines = mappings.split(";");

    // Continuous accumulators across the whole file.
    let sourceIndex = 0;
    let originalLine = 0; // 0-based in VLQ
    let originalColumn = 0;
    let nameIndex = 0;

    for (let lineNo = 0; lineNo < lines.length; lineNo++) {
      let generatedColumn = 0; // resets each generated line
      const segments = lines[lineNo].split(",");
      const generatedLine = lineNo + 1;

      for (const segment of segments) {
        if (segment === "") continue;
        const fields = decodeVlqSegment(segment);

        generatedColumn += fields[0];

        // 1-field segments carry only a generated column (no source mapping).
        if (fields.length < 4) continue;

        sourceIndex += fields[1];
        originalLine += fields[2];
        originalColumn += fields[3];

        let resolvedNameIndex = -1;
        if (fields.length >= 5) {
          nameIndex += fields[4];
          resolvedNameIndex = nameIndex;
        }

        const bucket = this.byLine.get(generatedLine);
        const mapping: DecodedMapping = {
          generatedColumn,
          sourceIndex,
          originalLine: originalLine + 1, // VLQ original line is 0-based
          originalColumn,
          nameIndex: resolvedNameIndex,
        };
        if (bucket) bucket.push(mapping);
        else this.byLine.set(generatedLine, [mapping]);
      }
    }

    // Segments within a generated line are emitted in generated-column order,
    // but sort defensively so the greatest-<=-column lookup is correct.
    for (const bucket of this.byLine.values()) {
      bucket.sort((a, b) => a.generatedColumn - b.generatedColumn);
    }
  }

  /**
   * Resolve a generated position to its original source position.
   * @param generatedLine 1-based generated line.
   * @param generatedColumn 0-based generated column.
   * @returns the original position, or null when nothing maps at/before it.
   */
  originalPositionFor(
    generatedLine: number,
    generatedColumn: number,
  ): OriginalPosition | null {
    const bucket = this.byLine.get(generatedLine);
    if (!bucket || bucket.length === 0) return null;

    // Greatest mapping whose generatedColumn <= the requested column.
    let found: DecodedMapping | null = null;
    for (const mapping of bucket) {
      if (mapping.generatedColumn <= generatedColumn) found = mapping;
      else break;
    }
    if (!found) return null;

    const rawSource = this.sources[found.sourceIndex] ?? null;
    const source =
      rawSource !== null && this.sourceRoot
        ? `${this.sourceRoot.replace(/\/$/, "")}/${rawSource}`
        : rawSource;

    return {
      source,
      line: found.originalLine,
      column: found.originalColumn,
      name: found.nameIndex >= 0 ? this.names[found.nameIndex] ?? null : null,
    };
  }
}
