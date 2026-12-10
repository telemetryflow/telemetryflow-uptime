/**
 * alert-fingerprint — stable identity hash for a graph-sourced alert.
 *
 * The fingerprint is a deterministic hash over the alert's *identity*:
 * source graph id + query language + query expression + condition
 * (operator, threshold, duration). Because it is derived (not random), the
 * SAME alert configuration always produces the SAME fingerprint — so an alert
 * instance can be traced back to the exact graph + query + threshold that
 * produced it ("show source alert dari mana"), and a postmortem can be linked
 * to its originating alert by this stable key.
 *
 * Changing the query or threshold changes the fingerprint — that is intended:
 * a different configuration is a different alert identity.
 */

export interface AlertFingerprintInput {
  /** Source graph/widget registry id (e.g. "K8S10001"). */
  graphId?: string;
  /** Query language / dialect (tfql, promql, sql, condition). */
  queryLanguage?: string;
  /** Query expression that powers the alert. */
  queryString?: string;
  /** Condition comparison operator (enum or symbol). */
  operator?: string;
  /** Condition threshold value. */
  threshold?: number | string;
  /** Evaluation duration (e.g. "5m"). */
  duration?: string;
}

/** FNV-1a 32-bit hash → 8-char hex. Deterministic and dependency-free. */
function fnv1a(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/**
 * Compute the stable alert fingerprint. Returns a short, human-referable id
 * such as `fp_a1b2c3d4`.
 */
export function computeAlertFingerprint(input: AlertFingerprintInput): string {
  const normalized = [
    (input.graphId ?? "").trim(),
    (input.queryLanguage ?? "").trim().toLowerCase(),
    (input.queryString ?? "").trim(),
    (input.operator ?? "").trim(),
    String(input.threshold ?? "").trim(),
    (input.duration ?? "").trim(),
  ].join("|");
  return `fp_${fnv1a(normalized)}`;
}
