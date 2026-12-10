import * as net from 'net';

export interface ProbeEndpoint {
  host: string;
  port: number;
}

export interface ProbeResult {
  ok: boolean;
  latencyMs: number;
  error?: string;
}

/**
 * Minimal TCP connect probe — protocol-agnostic reachability check.
 *
 * Establishes a socket connection to host:port and immediately closes it.
 * Used by the per-minute instance health-check schedulers to verify that
 * registered cache/queue brokers are actually reachable, independent of
 * any client library or protocol handshake.
 */
export function tcpProbe(
  endpoint: ProbeEndpoint,
  timeoutMs = 5000,
): Promise<ProbeResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();

    const finish = (ok: boolean, error?: string) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve({ ok, latencyMs: Date.now() - start, error });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () =>
      finish(false, `TCP connect timed out after ${timeoutMs}ms`),
    );
    socket.once('error', (err: NodeJS.ErrnoException) =>
      finish(false, err.code ? `${err.code} ${err.message}` : err.message),
    );

    socket.connect(endpoint.port, endpoint.host);
  });
}

/**
 * Probe a set of endpoints (primary + sentinels/cluster nodes) and succeed
 * when ANY endpoint accepts a connection. For replicated topologies the
 * instance is considered reachable as long as one member answers.
 */
export async function probeAnyEndpoint(
  endpoints: ProbeEndpoint[],
  timeoutMs = 5000,
): Promise<ProbeResult> {
  if (endpoints.length === 0) {
    return { ok: false, latencyMs: 0, error: 'No endpoints configured' };
  }
  const results = await Promise.all(
    endpoints.map((e) => tcpProbe(e, timeoutMs)),
  );
  const ok = results.find((r) => r.ok);
  if (ok) return ok;
  return results[0];
}

const EXTRA_ENDPOINT_KEYS = [
  'sentinels',
  'clusterNodes',
  'bootstrapServers',
] as const;

/**
 * Collect all probe endpoints for an instance: the primary host:port plus
 * any sentinels / cluster nodes / bootstrap servers declared in the
 * connection config.
 */
export function collectEndpoints(
  host: string,
  port: number,
  connectionConfig?: Record<string, unknown> | null,
): ProbeEndpoint[] {
  const endpoints: ProbeEndpoint[] = [{ host, port: Number(port) }];
  const cfg = connectionConfig ?? {};
  for (const key of EXTRA_ENDPOINT_KEYS) {
    const members = cfg[key];
    if (!Array.isArray(members)) continue;
    for (const m of members as Array<Record<string, unknown>>) {
      if (m && typeof m.host === 'string' && m.port != null) {
        endpoints.push({ host: m.host, port: Number(m.port) });
      }
    }
  }
  return endpoints;
}
