import { createHash } from "crypto";

/**
 * Canonical fingerprint utilities — the ONE way every domain derives a stable
 * dedupe/correlation identity from a set of identifying fields.
 *
 * A "fingerprint" is the platform's cross-cutting dedup key: alerts group by it,
 * incidents correlate on it, RCA reports dedupe by it, and notifications/pillar
 * events chain to the same identity. Keeping generation in one place guarantees
 * the same inputs always produce the same fingerprint across modules.
 *
 * `computeFingerprint` returns the human-readable canonical string (sorted
 * `key=value` pairs) — matches the existing AlertInstance format
 * (`${ruleId}:${sortedLabels}`) when called as
 * `computeFingerprint({ [ruleId]: '', ...labels })` is NOT identical, so the
 * alert aggregate keeps its own format; new call sites use this util.
 * `hashFingerprint` returns a compact SHA-256 hex digest for storage/indexing.
 */

export type FingerprintFields = Record<
  string,
  string | number | boolean | undefined | null
>;

/**
 * Deterministic, order-independent fingerprint string from identifying fields.
 * Empty/nullish values are dropped so an absent label never changes the result.
 */
export function computeFingerprint(fields: FingerprintFields): string {
  return Object.entries(fields)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(",");
}

/**
 * Compact SHA-256 hex fingerprint — use where a fixed-width, index-friendly
 * key is preferred over the raw canonical string. Accepts either the field map
 * or an already-computed canonical string.
 */
export function hashFingerprint(input: FingerprintFields | string): string {
  const raw = typeof input === "string" ? input : computeFingerprint(input);
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * The ALERT fingerprint: a rule id prefixed to its sorted labels
 * (`${alertRuleId}:${computeFingerprint(labels)}`). This is the identity every
 * alert-emitting path (AlertInstance + each pillar's *Alert.handlers) must use
 * so alerts, incidents (correlationKey), and RCA all key on the SAME value.
 */
export function alertFingerprint(
  alertRuleId: string,
  labels: Record<string, string>,
): string {
  return `${alertRuleId}:${computeFingerprint(labels)}`;
}
