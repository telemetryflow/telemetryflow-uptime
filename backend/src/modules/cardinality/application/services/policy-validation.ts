/**
 * Cardinality — agent dimension policy validation (Wave 6, pure).
 *
 * Validates + normalizes the JSON payloads of an `agent_dimension_policies` row
 * BEFORE it is persisted or distributed to a TFO-Agent collector. Everything
 * here is defensive: the policy is authored by an operator (`cardinality:manage`)
 * but is executed remotely by collectors, so an unsafe regex or an
 * over-long/duplicated rule must never leave the platform.
 *
 * Audy: normalization rules may carry regex patterns. We reject patterns that
 * are (a) too long, (b) contain nested quantifiers prone to catastrophic
 * backtracking (ReDoS), or (c) fail to compile. Attribute names are constrained
 * to a safe identifier/dotted-path charset — no injection into agent config.
 */

/** A single dimension normalization rule pushed to the collector. */
export interface NormalizationRule {
  /** Attribute the rule applies to (e.g. `http.url`, `db.statement`). */
  attribute: string;
  /** Normalization kind. */
  type: "digest" | "url" | "drop" | "regex_replace";
  /** For `regex_replace`: the (validated) match pattern. */
  pattern?: string;
  /** For `regex_replace`: the replacement (e.g. `:id`). */
  replacement?: string;
}

/** A per-attribute value cap. */
export interface DimensionCap {
  attribute: string;
  /** Max distinct values kept for this attribute before overflow → sampled. */
  maxUnique: number;
}

/** The validated, normalized policy payload. */
export interface ValidatedPolicyPayload {
  allowlist: string[];
  caps: DimensionCap[];
  normalizationRules: NormalizationRule[];
}

const ATTR_RE = /^[A-Za-z_][A-Za-z0-9_.:-]{0,127}$/;
const MAX_PATTERN_LEN = 256;
const MAX_RULES = 200;
const MAX_ALLOWLIST = 500;
const MAX_CAPS = 500;
const NORMALIZATION_TYPES: ReadonlySet<string> = new Set([
  "digest",
  "url",
  "drop",
  "regex_replace",
]);

/** Reject regexes with nested quantifiers — the classic ReDoS shape. */
const NESTED_QUANTIFIER_RE = /(\([^)]*[+*]\)[+*]|\[[^\]]*\][+*]\{|[+*]\?[+*])/;

export class PolicyValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PolicyValidationError";
  }
}

function assertAttribute(attr: unknown, ctx: string): string {
  if (typeof attr !== "string" || !ATTR_RE.test(attr)) {
    throw new PolicyValidationError(
      `${ctx}: invalid attribute name (must match ${ATTR_RE.source})`,
    );
  }
  return attr;
}

/** Validate a single regex pattern for safety (length, ReDoS, compilability). */
function assertSafePattern(pattern: string): void {
  if (pattern.length > MAX_PATTERN_LEN) {
    throw new PolicyValidationError(
      `normalization pattern exceeds ${MAX_PATTERN_LEN} chars`,
    );
  }
  if (NESTED_QUANTIFIER_RE.test(pattern)) {
    throw new PolicyValidationError(
      "normalization pattern rejected: nested quantifier (ReDoS risk)",
    );
  }
  try {
    // eslint-disable-next-line no-new
    new RegExp(pattern);
  } catch {
    throw new PolicyValidationError("normalization pattern does not compile");
  }
}

function validateAllowlist(raw: unknown): string[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    throw new PolicyValidationError("allowlist must be an array of attributes");
  }
  if (raw.length > MAX_ALLOWLIST) {
    throw new PolicyValidationError(`allowlist exceeds ${MAX_ALLOWLIST} entries`);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const attr = assertAttribute(item, "allowlist");
    if (!seen.has(attr)) {
      seen.add(attr);
      out.push(attr);
    }
  }
  return out;
}

function validateCaps(raw: unknown): DimensionCap[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    throw new PolicyValidationError("caps must be an array of {attribute,maxUnique}");
  }
  if (raw.length > MAX_CAPS) {
    throw new PolicyValidationError(`caps exceeds ${MAX_CAPS} entries`);
  }
  const seen = new Set<string>();
  const out: DimensionCap[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item == null) {
      throw new PolicyValidationError("caps entry must be an object");
    }
    const rec = item as Record<string, unknown>;
    const attribute = assertAttribute(rec.attribute, "caps");
    const maxUnique = Number(rec.maxUnique);
    if (!Number.isInteger(maxUnique) || maxUnique < 1 || maxUnique > 10_000_000) {
      throw new PolicyValidationError(
        `caps[${attribute}].maxUnique must be an integer in 1..10000000`,
      );
    }
    if (seen.has(attribute)) {
      throw new PolicyValidationError(`caps: duplicate attribute ${attribute}`);
    }
    seen.add(attribute);
    out.push({ attribute, maxUnique });
  }
  return out;
}

function validateNormalizationRules(raw: unknown): NormalizationRule[] {
  if (raw == null) return [];
  if (!Array.isArray(raw)) {
    throw new PolicyValidationError("normalizationRules must be an array");
  }
  if (raw.length > MAX_RULES) {
    throw new PolicyValidationError(`normalizationRules exceeds ${MAX_RULES}`);
  }
  const out: NormalizationRule[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item == null) {
      throw new PolicyValidationError("normalizationRules entry must be an object");
    }
    const rec = item as Record<string, unknown>;
    const attribute = assertAttribute(rec.attribute, "normalizationRules");
    const type = String(rec.type ?? "");
    if (!NORMALIZATION_TYPES.has(type)) {
      throw new PolicyValidationError(
        `normalizationRules[${attribute}].type must be one of ${[...NORMALIZATION_TYPES].join(", ")}`,
      );
    }
    const rule: NormalizationRule = {
      attribute,
      type: type as NormalizationRule["type"],
    };
    if (type === "regex_replace") {
      const pattern = String(rec.pattern ?? "");
      if (!pattern) {
        throw new PolicyValidationError(
          `normalizationRules[${attribute}]: regex_replace requires a pattern`,
        );
      }
      assertSafePattern(pattern);
      rule.pattern = pattern;
      rule.replacement =
        rec.replacement != null ? String(rec.replacement).slice(0, MAX_PATTERN_LEN) : "";
    }
    out.push(rule);
  }
  return out;
}

/**
 * Validate + normalize a policy payload. Throws {@link PolicyValidationError}
 * (mapped to HTTP 400 by callers) on any unsafe/malformed input.
 */
export function validatePolicyPayload(input: {
  allowlist?: unknown;
  caps?: unknown;
  normalizationRules?: unknown;
}): ValidatedPolicyPayload {
  return {
    allowlist: validateAllowlist(input.allowlist),
    caps: validateCaps(input.caps),
    normalizationRules: validateNormalizationRules(input.normalizationRules),
  };
}
