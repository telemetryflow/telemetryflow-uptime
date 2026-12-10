import { createHmac, timingSafeEqual } from "crypto";

/**
 * Verify a Sentry Integration webhook signature (spec §14.2, D4).
 *
 * Sentry signs the raw request body with HMAC-SHA256 using the integration's
 * client secret and sends the hex digest in the `sentry-hook-signature` header.
 * We recompute the digest over the exact raw bytes and compare in constant time.
 *
 * Pure + total: never throws. Any malformed input (empty header/secret, a
 * length mismatch, a non-hex header) returns false rather than raising, so a
 * crafted header cannot crash the webhook handler.
 */
export function verifySentrySignature(
  rawBody: string | Buffer,
  signatureHeader: string | undefined | null,
  secret: string | undefined | null,
): boolean {
  if (!signatureHeader || !secret) return false;

  try {
    const body = typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody;
    const expectedHex = createHmac("sha256", secret).update(body).digest("hex");

    const expectedBuf = Buffer.from(expectedHex, "utf8");
    const providedBuf = Buffer.from(signatureHeader, "utf8");

    // timingSafeEqual throws on length mismatch — guard first so the comparison
    // itself cannot leak timing via an early throw.
    if (expectedBuf.length !== providedBuf.length) return false;

    return timingSafeEqual(expectedBuf, providedBuf);
  } catch {
    return false;
  }
}
