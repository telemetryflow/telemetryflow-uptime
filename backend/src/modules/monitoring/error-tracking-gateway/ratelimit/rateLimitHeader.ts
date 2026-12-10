/**
 * `X-Sentry-Rate-Limits` header (spec §14.3). Format: comma-separated quotas,
 * each `<retry_after>:<categories>:<scope>[:<reason_code>]` with categories
 * separated by ";". Build + parse are inverse. Pure. SDKs must stop sending on a
 * 429 carrying this header. Implemented from the public protocol (no Sentry code).
 */
export interface RateLimit {
  retryAfter: number;
  categories: string[];
  scope: string;
  reasonCode?: string;
}

export function buildRateLimitHeader(limits: RateLimit[]): string {
  return limits
    .map((l) => {
      const parts = [String(l.retryAfter), l.categories.join(";"), l.scope];
      if (l.reasonCode) parts.push(l.reasonCode);
      return parts.join(":");
    })
    .join(", ");
}

export function parseRateLimitHeader(header: string): RateLimit[] {
  if (!header) return [];
  return header
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((seg) => {
      const [retry, cats, scope, reason] = seg.split(":");
      const limit: RateLimit = {
        retryAfter: Number(retry ?? 0),
        categories: (cats ?? "")
          .split(";")
          .map((c) => c.trim())
          .filter(Boolean),
        scope: scope ?? "",
      };
      if (reason) limit.reasonCode = reason;
      return limit;
    });
}
