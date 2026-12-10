import { Injectable, Logger } from '@nestjs/common';
import { exec } from 'node:child_process';
import { Socket } from 'node:net';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

/** sysUpTimeInstance OID — presence proves the SNMP agent is responsive. */
const SYS_UPTIME_OID = '1.3.6.1.2.1.1.3.0';

/** Default management ports when the caller does not supply one. */
const DEFAULT_PORT: Record<string, number> = {
  ssh: 22,
  netconf: 830,
  restconf: 443,
  api: 443,
  agent: 8080,
};

const ICMP_TIMEOUT_MS = 2000;
const ICMP_EXEC_HARD_LIMIT_MS = 5000;
const SNMP_TIMEOUT_MS = 3000;
const TCP_TIMEOUT_MS = 5000;

export interface ReachabilityProbeTarget {
  host: string;
  protocol: string;
  port?: number;
  credentials?: Record<string, unknown>;
}

export interface ReachabilityProbeResult {
  reachable: boolean;
  latencyMs: number;
  method: string;
  error?: string;
}

type SnmpSession = any; // net-snmp Session type

/**
 * Performs real network reachability probes.
 *
 * Strategy per protocol:
 *  - icmp                → ICMP ping via the OS `ping` binary (child_process)
 *  - snmp-v2c / snmp-v3  → SNMP GET of sysUpTime (lazy-loaded net-snmp)
 *  - ssh/api/agent/...   → TCP connect to the management port
 *
 * `net-snmp` is optional: the app still boots if it is not installed — SNMP
 * probes simply report unreachable with a descriptive error, mirroring the
 * lazy-load behaviour used by {@link SnmpDiscoveryService}.
 */
@Injectable()
export class ReachabilityProbeService {
  private readonly logger = new Logger(ReachabilityProbeService.name);

  /** net-snmp module — loaded lazily so app starts even if package not installed. */
  private snmpModule: any = null;

  constructor() {
    this.loadSnmpModule();
  }

  /** True when the optional `net-snmp` dependency was resolved at startup. */
  isSnmpAvailable(): boolean {
    return this.snmpModule !== null;
  }

  /**
   * Probe a single target, dispatching to the correct method based on protocol.
   * Unknown protocols fall back to an ICMP ping.
   */
  async probe(target: ReachabilityProbeTarget): Promise<ReachabilityProbeResult> {
    const protocol = (target.protocol ?? 'icmp').toLowerCase();
    const host = target.host;

    if (!host) {
      return {
        reachable: false,
        latencyMs: 0,
        method: protocol,
        error: 'No host specified',
      };
    }

    switch (protocol) {
      case 'icmp':
        return this.probeIcmp(host);

      case 'snmp-v2c':
      case 'snmp-v3':
        return this.probeSnmp(host, protocol, target.port, target.credentials);

      case 'ssh':
      case 'api':
      case 'agent':
      case 'restconf':
      case 'netconf':
        return this.probeTcp(host, target.port ?? DEFAULT_PORT[protocol] ?? 443, protocol);

      default:
        return this.probeIcmp(host);
    }
  }

  // ── ICMP ping ──────────────────────────────────────────────────────────────

  private async probeIcmp(host: string): Promise<ReachabilityProbeResult> {
    const start = Date.now();
    try {
      await execAsync(this.buildPingCommand(host), {
        timeout: ICMP_EXEC_HARD_LIMIT_MS,
      });
      return {
        reachable: true,
        latencyMs: Date.now() - start,
        method: 'icmp',
      };
    } catch (err: any) {
      return {
        reachable: false,
        latencyMs: Date.now() - start,
        method: 'icmp',
        error: this.normalizePingError(err),
      };
    }
  }

  /**
   * Build a single-packet `ping` invocation for the current OS.
   * - win32  : `-n 1 -w <ms>` (timeout in milliseconds)
   * - darwin : `-c 1 -t <s>`  (timeout in seconds)
   * - linux  : `-c 1 -W <s>`  (timeout in seconds)
   */
  private buildPingCommand(host: string): string {
    const safeHost = this.shellEscape(host);
    const platform = process.platform;
    const seconds = Math.round(ICMP_TIMEOUT_MS / 1000);

    if (platform === 'win32') {
      return `ping -n 1 -w ${ICMP_TIMEOUT_MS} ${safeHost}`;
    }
    if (platform === 'darwin') {
      return `ping -c 1 -t ${seconds} ${safeHost}`;
    }
    return `ping -c 1 -W ${seconds} ${safeHost}`;
  }

  /** Minimal shell escaping to defang user-controlled host strings. */
  private shellEscape(value: string): string {
    if (!/^[A-Za-z0-9._:\-]+$/.test(value)) {
      return `'${value.replace(/'/g, `'\\''`)}'`;
    }
    return value;
  }

  private normalizePingError(err: any): string {
    const stderr: string = typeof err?.stderr === 'string' ? err.stderr.trim() : '';
    const stdout: string = typeof err?.stdout === 'string' ? err.stdout.trim() : '';
    if (stderr) return stderr.split('\n')[0];
    if (stdout) return stdout.split('\n')[0];
    return err?.message ?? 'ICMP ping failed';
  }

  // ── SNMP probe ─────────────────────────────────────────────────────────────

  private async probeSnmp(
    host: string,
    protocol: string,
    port: number | undefined,
    credentials: Record<string, unknown> | undefined,
  ): Promise<ReachabilityProbeResult> {
    const start = Date.now();

    if (!this.snmpModule) {
      return {
        reachable: false,
        latencyMs: Date.now() - start,
        method: protocol,
        error: 'net-snmp package not installed. Install with: npm install net-snmp',
      };
    }

    const session = this.createSnmpSession(host, protocol, port, credentials);
    if (!session) {
      return {
        reachable: false,
        latencyMs: Date.now() - start,
        method: protocol,
        error: 'Failed to create SNMP session',
      };
    }

    try {
      await this.snmpGet(session, SYS_UPTIME_OID);
      return {
        reachable: true,
        latencyMs: Date.now() - start,
        method: protocol,
      };
    } catch (err: any) {
      return {
        reachable: false,
        latencyMs: Date.now() - start,
        method: protocol,
        error: err?.message ?? 'SNMP request failed',
      };
    } finally {
      try {
        session.close?.();
      } catch {
        /* ignore close errors */
      }
    }
  }

  private createSnmpSession(
    host: string,
    protocol: string,
    port: number | undefined,
    credentials: Record<string, unknown> | undefined,
  ): SnmpSession | null {
    const creds = credentials ?? {};
    const targetPort = port ?? 161;
    try {
      if (protocol === 'snmp-v3') {
        const user = this.buildV3User(creds);
        return this.snmpModule.createV3Session(host, user, {
          port: targetPort,
          version: this.snmpModule.Version3,
          timeout: SNMP_TIMEOUT_MS,
          retries: 0,
        });
      }

      const community = (creds.community as string) ?? 'public';
      return this.snmpModule.createSession(host, community, {
        port: targetPort,
        version: this.snmpModule.Version2c,
        timeout: SNMP_TIMEOUT_MS,
        retries: 0,
      });
    } catch (err: any) {
      this.logger.warn(`[Reachability] Cannot create SNMP session for ${host}: ${err?.message}`);
      return null;
    }
  }

  private buildV3User(creds: Record<string, unknown>): Record<string, any> {
    const m = this.snmpModule;
    const user: Record<string, any> = {
      name: (creds.securityName as string) ?? (creds.username as string) ?? 'noUser',
    };

    const level = (creds.securityLevel as string) ?? 'noAuthNoPriv';
    if (level === 'authPriv') {
      user.level = m.SecurityLevel.authPriv;
    } else if (level === 'authNoPriv') {
      user.level = m.SecurityLevel.authNoPriv;
    } else {
      user.level = m.SecurityLevel.noAuthNoPriv;
    }

    if (creds.authProtocol) {
      user.authProtocol = this.mapAuthProtocol(creds.authProtocol as string);
      user.authKey = (creds.authKey as string) ?? (creds.authPassword as string);
    }
    if (creds.privProtocol) {
      user.privProtocol = this.mapPrivProtocol(creds.privProtocol as string);
      user.privKey = (creds.privKey as string) ?? (creds.privPassword as string);
    }
    return user;
  }

  private mapAuthProtocol(proto: string): number {
    const m = this.snmpModule;
    if (proto === 'SHA') return m.AuthProtocols.sha;
    if (proto === 'SHA256') return m.AuthProtocols.sha256;
    if (proto === 'SHA512') return m.AuthProtocols.sha512;
    return m.AuthProtocols.md5;
  }

  private mapPrivProtocol(proto: string): number {
    const m = this.snmpModule;
    if (proto === 'AES') return m.PrivProtocols.aes;
    if (proto === 'AES256') return m.PrivProtocols.aes256b;
    return m.PrivProtocols.des;
  }

  /** Resolve a single OID via an open SNMP session. */
  private snmpGet(session: SnmpSession, oid: string): Promise<void> {
    return new Promise((resolve, reject) => {
      session.get([oid], (err: any) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  // ── TCP connect probe ──────────────────────────────────────────────────────

  private probeTcp(host: string, port: number, protocol: string): Promise<ReachabilityProbeResult> {
    const start = Date.now();
    return new Promise((resolve) => {
      const socket = new Socket();
      let settled = false;

      const finish = (result: Omit<ReachabilityProbeResult, 'latencyMs'>) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        socket.removeAllListeners();
        socket.destroy();
        resolve({ ...result, latencyMs: Date.now() - start });
      };

      const timer = setTimeout(() => {
        finish({
          reachable: false,
          method: protocol,
          error: `TCP connect to ${host}:${port} timed out after ${TCP_TIMEOUT_MS}ms`,
        });
      }, TCP_TIMEOUT_MS);

      socket.once('connect', () => {
        finish({ reachable: true, method: protocol });
      });

      socket.once('error', (err: NodeJS.ErrnoException) => {
        finish({
          reachable: false,
          method: protocol,
          error: err?.message ?? `TCP connect to ${host}:${port} failed`,
        });
      });

      socket.connect({ host, port });
    });
  }

  // ── net-snmp loader ─────────────────────────────────────────────────────────

  private loadSnmpModule(): void {
    try {
      this.snmpModule = require('net-snmp');
    } catch {
      this.logger.warn(
        'net-snmp package not found. SNMP reachability tests will be reported as failed. ' +
          'Install with: npm install net-snmp',
      );
    }
  }
}
