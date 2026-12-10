/**
 * PII masking for AI-Observability stored previews (Wave 5, Audy-critical).
 *
 * Any prompt/completion preview we persist (dataset-example previews, judge
 * explanations echoed back into storage) is first passed through this masker so
 * emails, phone numbers, credit-card-like digit runs, and common secret/token
 * shapes are redacted before they ever hit the database. This is defence in
 * depth alongside truncation — never store raw traced content at full length.
 */

const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
// International-ish phone runs (7+ digits with optional separators / leading +).
const PHONE = /(?<!\w)(\+?\d[\d\s().-]{6,}\d)(?!\w)/g;
// 13–16 digit card-like sequences (optionally grouped).
const CARD = /\b(?:\d[ -]?){13,16}\b/g;
// Bearer / api-key / sk- style secrets.
const SECRET =
  /\b(?:sk-[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._-]{12,}|(?:api[_-]?key|token|secret|password)\s*[:=]\s*\S+)/gi;
// AWS access key ids.
const AWS_KEY = /\bAKIA[0-9A-Z]{16}\b/g;

const DEFAULT_MAX_LEN = 2000;

/**
 * Redact PII/secret shapes from free text. Order matters: secrets and cards run
 * before the phone rule so long token digit-runs are not mistaken for phones.
 */
export function maskPii(input: string): string {
  if (!input) return "";
  return input
    .replace(SECRET, "[REDACTED_SECRET]")
    .replace(AWS_KEY, "[REDACTED_SECRET]")
    .replace(EMAIL, "[REDACTED_EMAIL]")
    .replace(CARD, "[REDACTED_CARD]")
    .replace(PHONE, "[REDACTED_PHONE]");
}

/** Mask then hard-truncate to a bounded preview length. */
export function maskedPreview(
  input: unknown,
  maxLen: number = DEFAULT_MAX_LEN,
): string {
  const text =
    typeof input === "string" ? input : JSON.stringify(input ?? "");
  const masked = maskPii(text);
  return masked.length > maxLen ? `${masked.slice(0, maxLen)}…[truncated]` : masked;
}
