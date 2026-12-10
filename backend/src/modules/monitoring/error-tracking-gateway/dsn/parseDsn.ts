/**
 * Sentry DSN parser (spec §14.3). A DSN looks like
 * `https://<publicKey>@<host>/<path?>/<projectId>`. Pure; returns null on any
 * malformed input. Implemented from the public protocol (no Sentry code).
 */
export interface ParsedDsn {
  publicKey: string;
  host: string;
  projectId: string;
  /** Path prefix before the numeric project id, if any (e.g. "api/3"). */
  path: string;
}

export function parseDsn(dsn: string): ParsedDsn | null {
  if (!dsn || typeof dsn !== "string") return null;

  let url: URL;
  try {
    url = new URL(dsn);
  } catch {
    return null;
  }

  // Sentry DSNs are http(s) only.
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const publicKey = url.username;
  if (!publicKey) return null;

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length === 0) return null;

  const projectId = segments[segments.length - 1];
  // Sentry project ids are numeric.
  if (!/^\d+$/.test(projectId)) return null;

  return {
    publicKey,
    host: url.host,
    projectId,
    path: segments.slice(0, -1).join("/"),
  };
}
