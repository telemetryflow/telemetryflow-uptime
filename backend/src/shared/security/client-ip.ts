import type { Request } from "express";

/** Reverse proxies on private networks (ingress, sidecar nginx) are trusted. */
const DEFAULT_TRUSTED_PROXIES = "loopback, linklocal, uniquelocal";

/**
 * Value for Express "trust proxy", from TRUST_PROXY: a hop count ("2") or a
 * comma-separated list of proxy addresses/CIDRs. Never `true`: that makes
 * `req.ip` whatever the client wrote into X-Forwarded-For.
 */
export function resolveTrustProxy(raw: string | undefined): number | string {
  const value = (raw ?? "").trim();
  if (!value || value.toLowerCase() === "true") return DEFAULT_TRUSTED_PROXIES;
  return /^\d+$/.test(value) ? Number(value) : value;
}

/** The only client address to use for rate limits and audit trails. */
export function clientIp(request: Request): string {
  return request.ip || request.socket?.remoteAddress || "unknown";
}
