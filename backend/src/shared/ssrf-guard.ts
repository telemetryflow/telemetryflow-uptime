/**
 * SSRF guard — prevents outbound requests (notification webhooks, snapshot
 * fetches, URL previews) from reaching internal/private/loopback/link-local
 * addresses. Used by Audy's audit remediation to block the classic SSRF vector
 * (a user pointing a notification channel at http://169.254.169.254/latest/
 * meta-data/... or an internal service).
 *
 * Two layers:
 *   1. isPrivateHost(host)  — synchronous literal-IP / internal-hostname check
 *      (fast; catches the obvious cases without DNS).
 *   2. assertPublicUrl(url) — async; also DNS-resolves the hostname and rejects
 *      if ANY resolved address is private (catches hostnames that resolve
 *      internally). Residual: DNS-rebinding TOCTOU is not handled here; full
 *      mitigation would pin the resolved IP on the fetch agent.
 */
import { BlockList, isIP } from "net";
import { lookup as dnsLookup } from "dns/promises";

const BLOCKLIST = (() => {
  const bl = new BlockList();
  // IPv4 private / reserved / special-use ranges.
  bl.addSubnet("0.0.0.0", 8, "ipv4"); // "this" network
  bl.addSubnet("10.0.0.0", 8, "ipv4"); // private (RFC1918)
  bl.addSubnet("100.64.0.0", 10, "ipv4"); // CGNAT (RFC6598)
  bl.addSubnet("127.0.0.0", 8, "ipv4"); // loopback
  bl.addSubnet("169.254.0.0", 16, "ipv4"); // link-local (incl. AWS metadata)
  bl.addSubnet("172.16.0.0", 12, "ipv4"); // private (RFC1918)
  bl.addSubnet("192.0.0.0", 24, "ipv4"); // IETF protocol assignments
  bl.addSubnet("192.0.2.0", 24, "ipv4"); // documentation (RFC5737)
  bl.addSubnet("192.168.0.0", 16, "ipv4"); // private (RFC1918)
  bl.addSubnet("198.18.0.0", 15, "ipv4"); // benchmarking
  bl.addSubnet("198.51.100.0", 24, "ipv4"); // documentation (RFC5737)
  bl.addSubnet("203.0.113.0", 24, "ipv4"); // documentation (RFC5737)
  bl.addSubnet("224.0.0.0", 4, "ipv4"); // multicast (224-239)
  bl.addSubnet("240.0.0.0", 4, "ipv4"); // reserved (240-255)
  // IPv6 special-use.
  bl.addAddress("::", "ipv6"); // unspecified (routes to loopback on connect; IPv4 "0.0.0.0/8" peer above). Also covers ::0 / 0:0:0:0:0:0:0:0 (BlockList compares canonical value)
  bl.addAddress("::1", "ipv6"); // loopback
  bl.addSubnet("fc00::", 7, "ipv6"); // unique local (ULA)
  bl.addSubnet("fe80::", 10, "ipv6"); // link-local
  bl.addSubnet("ff00::", 8, "ipv6"); // multicast (parity with IPv4 224.0.0.0/4)
  bl.addSubnet("64:ff9b::", 96, "ipv6"); // NAT64 well-known
  bl.addSubnet("2001:db8::", 32, "ipv6"); // documentation
  // NOTE: do NOT add ::ffff:0:0/96 here — Node's BlockList cross-checks IPv4
  // addresses against IPv4-mapped IPv6 rules, which would block EVERY IPv4
  // address. IPv4-mapped IPv6 inputs are handled manually in isPrivateIp().
  return bl;
})();

/** Hostnames that should never be fetched regardless of DNS resolution. */
const INTERNAL_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata",
  "metadata.aws.internal",
]);

function isLiteralIp(host: string): boolean {
  return isIP(host) !== 0;
}

function isPrivateIp(ip: string): boolean {
  const family: "ipv4" | "ipv6" = isIP(ip) === 4 ? "ipv4" : "ipv6";
  if (BLOCKLIST.check(ip, family)) return true;
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1) → also evaluate the embedded IPv4.
  const mapped = ip.match(/^(?:::ffff:)?(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i);
  if (mapped && BLOCKLIST.check(mapped[1], "ipv4")) return true;
  return false;
}

/**
 * Synchronous internal-host check: true when `host` is a literal private/reserved
 * IP (IPv4 or IPv6, incl. IPv4-mapped) OR a known internal hostname. Does NOT
 * perform DNS — pair with assertPublicUrl() for hostname resolution.
 */
export function isPrivateHost(host: string): boolean {
  if (!host) return true;
  const normalized = host.replace(/^\[|\]$/g, "").toLowerCase();
  if (INTERNAL_HOSTNAMES.has(normalized)) return true;
  if (isLiteralIp(normalized)) return isPrivateIp(normalized);
  return false;
}

/**
 * Safety check for a bare hostname or IP that is dialled directly (e.g. SMTP).
 * Operators with an internal mail relay opt in per host through
 * SMTP_ALLOWED_INTERNAL_HOSTS (comma-separated, exact match).
 */
export async function assertPublicHost(host: string): Promise<void> {
  const bare = String(host ?? "")
    .trim()
    .replace(/^\[|\]$/g, "")
    .toLowerCase();
  const allowed = (process.env.SMTP_ALLOWED_INTERNAL_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (allowed.includes(bare)) return;

  // Anything else would be parsed differently by the URL check than by the dialler.
  if (isIP(bare) !== 6 && !/^[a-z0-9._-]+$/.test(bare)) {
    throw new Error("Invalid hostname");
  }
  await assertPublicUrl(`http://${isIP(bare) === 6 ? `[${bare}]` : bare}`);
}

/**
 * Validate a cloud region before it becomes part of a provider hostname. Without
 * this, "x@10.0.0.1/" turns `https://sts.${region}.amazonaws.com/` into a
 * request to an internal host.
 */
export function assertCloudRegion(region: unknown, fallback: string): string {
  if (region === undefined || region === null || region === "") return fallback;
  if (typeof region !== "string" || !/^[a-z0-9-]{1,32}$/.test(region)) {
    throw new Error("Invalid cloud region");
  }
  return region;
}

/**
 * Async URL safety check. Rejects (throws) when the URL is non-http(s), points
 * at a private/reserved literal IP or internal hostname, or resolves (via DNS)
 * to any private address. Resolves otherwise.
 */
export async function assertPublicUrl(rawUrl: string): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Disallowed URL protocol: ${parsed.protocol}`);
  }
  const host = parsed.hostname;
  if (!host) throw new Error("URL missing hostname");
  if (isPrivateHost(host)) {
    throw new Error(`Blocked internal host: ${host}`);
  }
  // For hostnames (non-literal-IP), DNS-resolve and reject any private answer.
  if (!isLiteralIp(host.replace(/^\[|\]$/g, ""))) {
    try {
      const addrs = await dnsLookup(host, { all: true });
      if (addrs.length === 0) return; // let fetch surface the error
      for (const a of addrs) {
        if (isPrivateIp(a.address)) {
          throw new Error(`${host} resolves to internal address ${a.address}`);
        }
      }
    } catch (err) {
      // Re-throw our own private-address rejection; ignore transient DNS errors
      // (the fetch itself will fail loudly if the name truly doesn't resolve).
      if (err instanceof Error && err.message.includes("internal address")) {
        throw err;
      }
    }
  }
}
