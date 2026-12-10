import { createHash } from "crypto";
import { ParsedFrame } from "./types";

/**
 * Fingerprinter v1 (spec §5.5, Gate 1). Pure + deterministic. Groups events
 * into issues by a stable 40-hex key (sha1 → matches CH `FixedString(40)` and
 * PG `char(40)`).
 *
 * Strategy, in priority order:
 *  1. exception type + the in-app frames (function@normalized-file) — the
 *     signal that survives line-number drift between releases.
 *  2. if no in-app frames, the top 5 frames of any kind.
 *  3. if no frames at all, exception type + a normalized message (digits, hex,
 *     uuids and quoted literals collapsed) so "User 42 not found" and
 *     "User 99 not found" group together.
 *
 * Normalizing the filename (basename, drop line/col, drop query/hash) keeps the
 * key stable across absolute-path and bundling differences.
 */
export const FINGERPRINT_VERSION = 1;

const TOP_FRAME_LIMIT = 5;

function basenameNoQuery(filename: string): string {
  const noQuery = filename.split(/[?#]/)[0];
  const parts = noQuery.split(/[\\/]/);
  return parts[parts.length - 1] || noQuery;
}

function frameKey(f: ParsedFrame): string {
  const fn = f.function || "?";
  const file = basenameNoQuery(f.filename || "");
  const mod = f.module ? `${f.module}.` : "";
  return `${mod}${fn}@${file}`;
}

/** Collapse volatile tokens in a message so same-shape messages group. */
export function normalizeMessage(message: string): string {
  return message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<uuid>")
    .replace(/0x[0-9a-f]+/gi, "<hex>")
    .replace(/\b\d+\b/g, "<n>")
    .replace(/'[^']*'/g, "<str>")
    .replace(/"[^"]*"/g, "<str>")
    .replace(/\s+/g, " ")
    .trim();
}

function sha1Hex40(input: string): string {
  // sha1 is 40 hex chars — exactly the FixedString(40) / char(40) width.
  return createHash("sha1").update(input).digest("hex");
}

export interface FingerprintResult {
  fingerprint: string;
  version: number;
}

/**
 * Compute the grouping fingerprint for an exception. `frames` are the parsed
 * frames (innermost/throwing first). Returns a 40-hex key + the version used.
 */
export function computeFingerprint(
  exceptionType: string,
  message: string,
  frames: ParsedFrame[],
): FingerprintResult {
  const type = (exceptionType || "").trim();

  const inApp = frames.filter((f) => f.in_app);
  let basis: string;

  if (inApp.length > 0) {
    basis = [type, ...inApp.map(frameKey)].join("\n");
  } else if (frames.length > 0) {
    basis = [type, ...frames.slice(0, TOP_FRAME_LIMIT).map(frameKey)].join("\n");
  } else {
    basis = `${type}\n${normalizeMessage(message)}`;
  }

  return { fingerprint: sha1Hex40(`v${FINGERPRINT_VERSION}:${basis}`), version: FINGERPRINT_VERSION };
}
