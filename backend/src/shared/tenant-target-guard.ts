/**
 * Guard for outbound connections whose destination a TENANT controls (network
 * device probes, agent API endpoints).
 *
 * Unlike assertPublicUrl() (ssrf-guard.ts), private addresses are legitimate
 * here — customer devices and in-cluster agents live on them. What is never
 * legitimate: loopback, link-local, cloud metadata, multicast/reserved, and the
 * platform's own backing services.
 */
import { lookup as dnsLookup } from "dns/promises";
import { lookup as dnsLookupCallback, LookupAddress, LookupOptions } from "dns";
import { BlockList, isIP } from "net";
import { networkInterfaces } from "os";
import { isPrivateHost } from "./ssrf-guard";

export class BlockedTargetError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlockedTargetError";
  }
}

const FORBIDDEN = (() => {
  const bl = new BlockList();
  bl.addSubnet("0.0.0.0", 8, "ipv4");
  bl.addSubnet("127.0.0.0", 8, "ipv4");
  bl.addSubnet("169.254.0.0", 16, "ipv4");
  bl.addSubnet("224.0.0.0", 4, "ipv4");
  bl.addSubnet("240.0.0.0", 4, "ipv4");
  bl.addAddress("100.100.100.200", "ipv4"); // Alibaba metadata
  bl.addAddress("::", "ipv6");
  bl.addAddress("::1", "ipv6");
  bl.addAddress("fd00:ec2::254", "ipv6"); // AWS IMDS over IPv6
  bl.addSubnet("fe80::", 10, "ipv6");
  bl.addSubnet("ff00::", 8, "ipv6");
  bl.addSubnet("64:ff9b::", 96, "ipv6"); // NAT64 can smuggle IPv4
  return bl;
})();

const FORBIDDEN_NAMES = new Set([
  "localhost",
  "ip6-localhost",
  "ip6-loopback",
  "metadata",
  "metadata.goog",
  "metadata.google.internal",
  "metadata.aws.internal",
  "host.docker.internal",
  "gateway.docker.internal",
  "host.containers.internal",
  "kubernetes",
  "kubernetes.default",
  "kubernetes.default.svc",
  "kubernetes.default.svc.cluster.local",
]);

const PLATFORM_HOST_ENV = [
  "POSTGRES_HOST",
  "DATABASE_HOST",
  "DB_HOST",
  "CLICKHOUSE_HOST",
  "REDIS_HOST",
  "VALKEY_HOST",
  "BULLMQ_REDIS_HOST",
  "BULLMQ_VALKEY_HOST",
  "FLUENTBIT_HOST",
  "LOKI_HOST",
  "KUBERNETES_SERVICE_HOST",
];

const PLATFORM_URL_ENV = [
  "NATS_URL",
  "DATABASE_URL",
  "REDIS_URL",
  "CLICKHOUSE_URL",
  "OTEL_COLLECTOR_ENDPOINT",
  "OTEL_EXPORTER_OTLP_ENDPOINT",
  "OTEL_COLLECTOR_HEALTH_URL",
  "TELEMETRYFLOW_BACKEND_ENDPOINT",
  "TELEMETRYFLOW_BACKEND_OTLP_ENDPOINT",
];

const HOSTNAME_RE = /^[a-z0-9_]([a-z0-9_.-]{0,251}[a-z0-9_])?$/;

export function normalizeHost(host: string): string {
  return (host ?? "")
    .replace(/^\[|\]$/g, "")
    .replace(/\.$/, "")
    .toLowerCase();
}

/** Host names the platform itself is configured to depend on. */
export function platformHostNames(): Set<string> {
  const names = new Set<string>();
  for (const key of PLATFORM_HOST_ENV) {
    const value = process.env[key];
    if (value) names.add(normalizeHost(value.trim()));
  }
  for (const key of PLATFORM_URL_ENV) {
    const value = process.env[key];
    if (!value) continue;
    try {
      const { hostname } = new URL(value.trim());
      if (hostname) names.add(normalizeHost(hostname));
    } catch {
      // Not a URL — nothing to protect from it.
    }
  }
  return names;
}

function family(ip: string): "ipv4" | "ipv6" {
  return isIP(ip) === 4 ? "ipv4" : "ipv6";
}

/** Syntax, reserved-name and literal-address checks. No DNS. */
export function assertTenantTargetSyntax(host: string): string {
  const name = normalizeHost(host);
  const literal = isIP(name) !== 0;
  if (!name || name.includes("%") || (!literal && !HOSTNAME_RE.test(name))) {
    throw new BlockedTargetError("Target host is not a valid hostname or IP");
  }
  if (
    FORBIDDEN_NAMES.has(name) ||
    name.endsWith(".localhost") ||
    platformHostNames().has(name) ||
    (literal && FORBIDDEN.check(name, family(name)))
  ) {
    throw new BlockedTargetError(`Target host is not allowed: ${name}`);
  }
  return name;
}

async function platformAddresses(): Promise<BlockList> {
  const own = new BlockList();
  const add = (ip: string) => {
    const bare = ip.split("%")[0];
    if (isIP(bare)) own.addAddress(bare, family(bare));
  };
  for (const list of Object.values(networkInterfaces())) {
    for (const entry of list ?? []) add(entry.address);
  }
  await Promise.all(
    [...platformHostNames()].map(async (name) => {
      if (isIP(name)) return add(name);
      try {
        for (const a of await dnsLookup(name, { all: true })) add(a.address);
      } catch {
        // An unresolvable platform name cannot be connected to either.
      }
    }),
  );
  return own;
}

function assertAddresses(
  name: string,
  addresses: string[],
  own: BlockList,
  rejectPrivate = false,
): void {
  for (const address of addresses) {
    if (
      !isIP(address) ||
      FORBIDDEN.check(address, family(address)) ||
      own.check(address, family(address)) ||
      // SECURITY: monitor probes additionally reject ALL private/reserved ranges
      // (RFC1918 / CGNAT / ULA) at DIAL time. UrlValidator already blocks these
      // at create/update/test; rejecting them here too closes the DNS-rebinding
      // TOCTOU (public-at-create → private-at-dial). NOT applied to tenant/agent
      // targets, which legitimately live on private ranges.
      (rejectPrivate && isPrivateHost(address))
    ) {
      throw new BlockedTargetError(`Target host is not allowed: ${name}`);
    }
  }
}

/**
 * Full check: syntax, then every address the host resolves to. Fails closed
 * when the name does not resolve.
 */
export async function assertTenantTarget(host: string): Promise<string[]> {
  const name = assertTenantTargetSyntax(host);
  let addresses: string[];
  if (isIP(name)) {
    addresses = [name];
  } else {
    try {
      addresses = (await dnsLookup(name, { all: true })).map((a) => a.address);
    } catch {
      throw new BlockedTargetError(`Target host does not resolve: ${name}`);
    }
  }
  if (addresses.length === 0) {
    throw new BlockedTargetError(`Target host does not resolve: ${name}`);
  }
  assertAddresses(name, addresses, await platformAddresses());
  return addresses;
}

type DnsLookupHook = (
  hostname: string,
  options: LookupOptions,
  callback: (
    err: NodeJS.ErrnoException | null,
    address: string | LookupAddress[],
    family?: number,
  ) => void,
) => void;

/**
 * Build a `lookup` hook for http(s)/net/tls that re-validates the address
 * actually connected to, closing the DNS-rebinding gap between the create-time
 * check and the dial. `rejectPrivate` additionally bars private/reserved ranges.
 */
function makeTargetLookup(rejectPrivate: boolean): DnsLookupHook {
  return (hostname, options, callback) => {
    dnsLookupCallback(hostname, { ...options, all: true }, (err, resolved) => {
      if (err) return callback(err, []);
      const list = resolved as LookupAddress[];
      platformAddresses()
        .then((own) => {
          assertAddresses(
            hostname,
            list.map((a) => a.address),
            own,
            rejectPrivate,
          );
          if (options?.all) return callback(null, list);
          return callback(null, list[0].address, list[0].family);
        })
        .catch((e) => callback(e as NodeJS.ErrnoException, []));
    });
  };
}

/**
 * `lookup` for TENANT/agent targets: blocks loopback/link-local/metadata/
 * multicast/reserved + the platform's own services, but ALLOWS private ranges
 * (customer devices / in-cluster agents legitimately live there).
 */
export const tenantTargetLookup: DnsLookupHook = makeTargetLookup(false);

/**
 * `lookup` for UPTIME MONITOR probes: everything tenantTargetLookup blocks PLUS
 * all private/reserved ranges (RFC1918 / CGNAT / ULA). Matches the create-time
 * UrlValidator posture so a DNS rebind cannot reach an internal host at dial.
 */
export const monitorTargetLookup: DnsLookupHook = makeTargetLookup(true);
