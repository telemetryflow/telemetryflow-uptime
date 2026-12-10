import { Injectable, Logger } from "@nestjs/common";
import { ConnectionConfig } from "../../domain/value-objects/ConnectionConfig";
import { CredentialEncryptionService } from "./CredentialEncryption.service";
import { lookup, resolveSrv } from "dns/promises";
import { isIP } from "net";
import { isPrivateHost } from "@/shared/ssrf-guard";
import {
  assertTenantTarget,
  BlockedTargetError,
  normalizeHost,
} from "@/shared/tenant-target-guard";

/** Types whose tester opens a network connection (mirrors testByType). */
const NETWORK_TYPES = new Set([
  "mysql", "mariadb", "percona", "rds-mysql", "rds-mariadb", "aurora-mysql",
  "postgresql", "aurora-postgresql", "timescaledb", "cockroachdb",
  "mongodb", "mongodb-atlas", "mssql", "clickhouse",
]);

const INVALID_TARGET_ERROR = "Connection target is not a valid host and port";
const UNRESOLVED_TARGET_ERROR = "Host unreachable";
const METADATA_TARGET_ERROR = "Connection to cloud metadata endpoints is not allowed";
const INTERNAL_TARGET_ERROR =
  "Connection to private/internal hosts is not allowed (add the host to DB_MONITORING_ALLOWED_INTERNAL_HOSTS to monitor internal databases)";

export interface ConnectionTestResult {
  success: boolean;
  latencyMs: number;
  version?: string;
  serverInfo?: Record<string, unknown>;
  error?: string;
}

@Injectable()
export class ConnectionTesterService {
  private readonly logger = new Logger(ConnectionTesterService.name);

  constructor(
    private readonly encryptionService: CredentialEncryptionService,
  ) {}

  /**
   * Classify a driver error into a SAFE, generic status for the API caller.
   * Raw driver errors (libpq / mysql2 / mssql / mongodb) frequently embed the
   * host, port, database name, and username — returning them verbatim leaks
   * internal infrastructure details. The full error is logged server-side only.
   */
  private failResult(err: unknown): Omit<ConnectionTestResult, "latencyMs"> {
    const raw = err instanceof Error ? err.message : String(err);
    this.logger.warn(`Connection test failed: ${raw}`);
    return { success: false, error: this.classifyError(raw) };
  }

  private classifyError(raw: string): string {
    const msg = raw.toLowerCase();
    if (
      msg.includes("password authentication") ||
      msg.includes("auth") ||
      msg.includes("access denied") ||
      msg.includes("login failed")
    ) {
      return "Authentication failed";
    }
    if (msg.includes("timed out") || msg.includes("timeout") || msg.includes("etimedout")) {
      return "Connection timed out";
    }
    if (
      msg.includes("enotfound") ||
      msg.includes("econnrefused") ||
      msg.includes("ehostunreach") ||
      msg.includes("getaddrinfo")
    ) {
      return "Host unreachable";
    }
    if (msg.includes("certificate") || msg.includes("ssl") || msg.includes("tls")) {
      return "TLS/certificate error";
    }
    return "Connection test failed";
  }

  async test(
    type: string,
    config: ConnectionConfig,
  ): Promise<ConnectionTestResult> {
    const start = Date.now();
    try {
      const blocked = await this.findBlockedReason(type, config);
      if (blocked) {
        return { success: false, latencyMs: Date.now() - start, error: blocked };
      }
      const result = await this.testByType(type, config);
      return { ...result, latencyMs: Date.now() - start };
    } catch (err: unknown) {
      return { ...this.failResult(err), latencyMs: Date.now() - start };
    }
  }

  /**
   * SSRF guard: the target is tenant input. Every host the driver may dial is
   * resolved and checked:
   *  - cloud metadata / link-local: never;
   *  - loopback and the platform's own services: only when listed in
   *    DB_MONITORING_ALLOWED_INTERNAL_HOSTS (self-monitoring);
   *  - other private addresses: that allowlist, or the legacy
   *    DB_MONITORING_ALLOW_INTERNAL_HOSTS=true flag when the list is empty.
   *
   * @returns the reason to refuse, or null when the connection may proceed
   */
  private async findBlockedReason(
    type: string,
    config: ConnectionConfig,
  ): Promise<string | null> {
    if (!NETWORK_TYPES.has(type)) return null;
    if (config.port != null && !/^\d{0,5}$/.test(String(config.port))) {
      return INVALID_TARGET_ERROR;
    }

    const isMongo = type === "mongodb" || type === "mongodb-atlas";
    const rawHost = String(config.host ?? "");
    const hosts =
      isMongo && config.connectionString
        ? await this.connectionStringHosts(config.connectionString)
        : [type === "mssql" ? rawHost.split("\\")[0] : rawHost];
    if (hosts.length === 0) return INVALID_TARGET_ERROR;

    for (const host of hosts) {
      const reason = await this.checkHost(host);
      if (reason) return reason;
    }
    return null;
  }

  /** Hosts a MongoDB URI connects to; empty when the URI must be refused. */
  private async connectionStringHosts(uri: string): Promise<string[]> {
    const match = /^mongodb(\+srv)?:\/\/([^/?#]*)/i.exec(uri);
    if (!match) return [];

    // These options redirect the connection away from the listed hosts.
    const queryStart = uri.indexOf("?");
    const options = new URLSearchParams(queryStart < 0 ? "" : uri.slice(queryStart + 1));
    const redirects = [...options.keys()].some((key) =>
      ["proxyhost", "srvservicename"].includes(key.toLowerCase()),
    );
    if (redirects) return [];

    const authority = match[2].slice(match[2].lastIndexOf("@") + 1);
    const hosts = authority.split(",").map((h) => h.replace(/:\d{1,5}$/, ""));
    if (!match[1]) return hosts;

    const records = await resolveSrv(`_mongodb._tcp.${hosts[0]}`).catch(() => []);
    return records.map((record) => record.name);
  }

  private async checkHost(host: string): Promise<string | null> {
    const name = normalizeHost(host);
    // Rejects unix-socket paths and URL syntax smuggled through the host field.
    if (!name || (!isIP(name) && !/^[a-z0-9_.-]+$/.test(name))) {
      return INVALID_TARGET_ERROR;
    }
    if (this.isCloudMetadataHost(name)) return METADATA_TARGET_ERROR;

    const addresses = isIP(name)
      ? [name]
      : await lookup(name, { all: true })
          .then((records) => records.map((r) => r.address))
          .catch((): string[] => []);
    if (addresses.some((a) => this.isCloudMetadataHost(a))) {
      return METADATA_TARGET_ERROR;
    }
    if (this.internalAllowlist().includes(name)) return null;
    if (addresses.length === 0) return UNRESOLVED_TARGET_ERROR;

    try {
      await assertTenantTarget(name);
    } catch (error) {
      if (error instanceof BlockedTargetError) return INTERNAL_TARGET_ERROR;
      throw error;
    }
    const isInternal = isPrivateHost(name) || addresses.some((a) => isPrivateHost(a));
    return isInternal && !this.isAllowedInternalHost(name) ? INTERNAL_TARGET_ERROR : null;
  }

  /**
   * Cloud metadata and link-local targets, which no flag or allowlist unlocks.
   */
  private isCloudMetadataHost(host: string): boolean {
    const normalized = normalizeHost(host);
    const METADATA_HOSTS = new Set([
      "metadata",
      "metadata.goog",
      "metadata.google.internal",
      "metadata.aws.internal",
      "fd00:ec2::254",
      "100.100.100.200",
    ]);
    return (
      METADATA_HOSTS.has(normalized) ||
      /^(::ffff:)?169\.254\./.test(normalized) ||
      /^::ffff:a9fe:/.test(normalized) ||
      /^fe[89ab][0-9a-f]:/.test(normalized)
    );
  }

  private internalAllowlist(): string[] {
    return (process.env.DB_MONITORING_ALLOWED_INTERNAL_HOSTS || "")
      .split(",")
      .map((h) => normalizeHost(h.trim()))
      .filter(Boolean);
  }

  /**
   * Whether an internal host is explicitly permitted for DB monitoring.
   *
   * Preferred: DB_MONITORING_ALLOWED_INTERNAL_HOSTS, a comma-separated allowlist
   * of exact hostnames/IPs. When that is set, only listed hosts are allowed.
   * Back-compat: if the allowlist is empty, the legacy
   * DB_MONITORING_ALLOW_INTERNAL_HOSTS=true flag permits any internal host
   * (cloud metadata endpoints are still blocked by the caller).
   */
  private isAllowedInternalHost(host: string): boolean {
    const allowlist = this.internalAllowlist();
    if (allowlist.length > 0) {
      return allowlist.includes(normalizeHost(host));
    }
    return process.env.DB_MONITORING_ALLOW_INTERNAL_HOSTS === "true";
  }

  /**
   * Build TLS options for an outbound DB connection.
   *
   * SECURITY (secure-by-default): verify the server certificate
   * (`rejectUnauthorized: true`). Self-signed / internal certificates are only
   * accepted when the instance explicitly opts in via
   * `sslAllowSelfSigned: true` on its connection config — never silently.
   */
  private buildSslOptions(
    config: ConnectionConfig,
  ): { rejectUnauthorized: boolean } {
    return { rejectUnauthorized: config.sslAllowSelfSigned !== true };
  }

  private async testByType(
    type: string,
    rawConfig: ConnectionConfig,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    // Some records (notably the self-monitoring seeds) store the connection
    // user under `user` instead of `username`. Every engine tester below reads
    // `config.username`, so an unnormalized record connects with NO username —
    // Postgres then errors "no user name specified in startup packet" and
    // ClickHouse silently falls back to the `default` user. Normalize once so
    // `user` is honored as a fallback for `username`.
    const config = {
      ...rawConfig,
      username:
        rawConfig.username ??
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (rawConfig as any).user,
    } as ConnectionConfig;

    const password =
      config.password && config.password !== "***"
        ? config.password
        : undefined;

    switch (type) {
      case "mysql":
      case "mariadb":
      case "percona":
      case "rds-mysql":
      case "rds-mariadb":
      case "aurora-mysql":
        return this.testMySQL(config, password);
      case "postgresql":
      case "aurora-postgresql":
      case "timescaledb":
      case "cockroachdb":
        return this.testPostgreSQL(config, password);
      case "mongodb":
      case "mongodb-atlas":
        return this.testMongoDB(config, password);
      case "mssql":
        return this.testMSSQL(config, password);
      case "clickhouse":
        return this.testClickHouse(config, password);
      case "sqlite3":
        return this.testSQLite(config);
      default:
        return { success: false, error: `Unsupported database type: ${type}` };
    }
  }

  private async testMySQL(
    config: ConnectionConfig,
    password?: string,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mysql = require("mysql2/promise");
      const conn = await Promise.race([
        mysql.createConnection({
          host: config.host,
          port: config.port,
          user: config.username,
          password,
          database: (config as any).databaseName,
          ssl: config.ssl ? this.buildSslOptions(config) : undefined,
          connectTimeout: 10000,
        }),
        this.timeout(10000),
      ]);
      const [rows] = await (conn as any).execute("SELECT VERSION() AS version");
      await (conn as any).end();
      return { success: true, version: rows[0]?.version };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private async testPostgreSQL(
    config: ConnectionConfig,
    password?: string,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Client } = require("pg");
      const client = new Client({
        host: config.host,
        port: config.port,
        user: config.username,
        password,
        database: (config as any).databaseName || "postgres",
        ssl: config.ssl ? this.buildSslOptions(config) : undefined,
        connectionTimeoutMillis: 10000,
      });
      await Promise.race([client.connect(), this.timeout(10000)]);
      const res = await client.query("SELECT version()");
      await client.end();
      return { success: true, version: res.rows[0]?.version };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private async testMongoDB(
    config: ConnectionConfig,
    password?: string,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { MongoClient } = require("mongodb");
      const credentials = config.username
        ? `${encodeURIComponent(config.username)}:${encodeURIComponent(password ?? "")}@`
        : "";
      const uri =
        config.connectionString ||
        `mongodb://${credentials}${config.host}:${config.port}`;
      const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
      await client.connect();
      const info = await client.db("admin").command({ buildInfo: 1 });
      await client.close();
      return { success: true, version: info.version };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private async testMSSQL(
    config: ConnectionConfig,
    password?: string,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const sql = require("mssql");
      const pool = await sql.connect({
        server: config.host,
        port: config.port,
        user: config.username,
        password,
        database: (config as any).databaseName,
        options: { trustServerCertificate: true, connectTimeout: 10000 },
      });
      const result = await pool.request().query("SELECT @@VERSION AS version");
      await pool.close();
      return { success: true, version: result.recordset[0]?.version };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private async testClickHouse(
    config: ConnectionConfig,
    password?: string,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // Coerce the port to a validated integer before URL interpolation so a
      // non-numeric value (e.g. "8123/../internal") cannot shape the URL.
      const port = Number(config.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        return { success: false, error: "Invalid port" };
      }
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { createClient } = require("@clickhouse/client");
      const client = createClient({
        url: `http://${config.host}:${port}`,
        username: config.username,
        password,
      });
      const result = await client.query({
        query: "SELECT version()",
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as any[];
      await client.close();
      return { success: true, version: rows[0]?.["version()"] };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private async testSQLite(
    config: ConnectionConfig,
  ): Promise<Omit<ConnectionTestResult, "latencyMs">> {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const sqlite3 = require("better-sqlite3");
      // The path is tenant input: never create or modify a file on this host.
      const filePath: string | undefined = (config as any).filePath;
      const db = filePath
        ? sqlite3(filePath, { readonly: true, fileMustExist: true })
        : sqlite3(":memory:");
      const row = db.prepare("SELECT sqlite_version() AS version").get();
      db.close();
      return { success: true, version: (row as any)?.version };
    } catch (e: unknown) {
      return this.failResult(e);
    }
  }

  private timeout(ms: number): Promise<never> {
    return new Promise((_, reject) =>
      setTimeout(
        () => reject(new Error(`Connection timed out after ${ms}ms`)),
        ms,
      ),
    );
  }
}
