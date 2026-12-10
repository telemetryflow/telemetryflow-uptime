/**
 * Conservative PII masking for exception messages and breadcrumbs (spec §5.4,
 * §15 privacy). Pure. Masks the high-confidence identifiers that commonly leak
 * into error strings; it is deliberately narrow so real error detail survives
 * (grouping depends on the message shape). Raw user identifiers are NEVER sent
 * here — those are sha256-hashed by the event builder.
 *
 * Patterns are ordered most-specific first so, e.g., an email is not partly
 * eaten by the token rule.
 */

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// 13–19 digit runs (card-like), allowing spaces/dashes as group separators.
const CARD = /\b(?:\d[ -]?){13,19}\b/g;
const IPV4 = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;
// Bearer / API tokens: long opaque secrets (jwt-ish, sk-..., hex/base64 ≥ 8).
const BEARER = /\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi;
// key=value / key: value secrets. `authorization` is intentionally omitted — the
// "Authorization: Bearer <x>" header form is covered by BEARER above.
const SECRET_KV =
  /\b(?:api[_-]?key|token|secret|password|passwd)\b\s*[=:]\s*["']?[A-Za-z0-9._~+/=-]{6,}["']?/gi;
const LONG_OPAQUE = /\b[A-Za-z0-9+/_-]{32,}\b/g;

function looksLikeCard(s: string): boolean {
  const digits = s.replace(/[^\d]/g, "");
  return digits.length >= 13 && digits.length <= 19;
}

/**
 * Mask PII in a free-text string. Returns the masked copy; input is never
 * mutated. Empty/undefined input returns "".
 */
export function maskPii(text: string | undefined | null): string {
  if (!text) return "";
  let out = text;

  out = out.replace(EMAIL, "[email]");
  out = out.replace(BEARER, "Bearer [token]");
  out = out.replace(SECRET_KV, (m) => {
    const key = m.split(/[=:]/)[0].trim();
    return `${key}=[redacted]`;
  });
  out = out.replace(CARD, (m) => (looksLikeCard(m) ? "[card]" : m));
  out = out.replace(IPV4, "[ip]");
  out = out.replace(LONG_OPAQUE, "[token]");

  return out;
}

/** Mask PII across a set of key/value tags, returning a new object. */
export function maskTags(tags: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tags)) out[k] = maskPii(v);
  return out;
}
