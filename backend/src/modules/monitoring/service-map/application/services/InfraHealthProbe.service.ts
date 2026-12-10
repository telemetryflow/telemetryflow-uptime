import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import * as net from "net";
import * as http from "http";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

const PROBE_INTERVAL_MS = 30_000; // 30 seconds
const PROBE_TIMEOUT_MS = 3_000; // 3 seconds per check

export type InfraServiceKey =
  | "postgres"
  | "clickhouse"
  | "redis-cache"
  | "redis-bullmq"
  | "nats";

export interface InfraHealthResult {
  serviceKey: InfraServiceKey;
  status: "healthy" | "unhealthy";
  latencyMs: number | null;
  errorMessage: string | null;
}

/**
 * Probes platform infrastructure services (PG, ClickHouse, Redis, NATS)
 * on a fixed interval and upserts results into service_map_infra_health.
 * The GetServiceTopologyHandler reads from that table to return real statuses.
 */
@Injectable()
export class InfraHealthProbeService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InfraHealthProbeService.name);
  private timer: NodeJS.Timeout | null = null;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  onModuleInit(): void {
    // Run immediately then on interval
    void this.runProbes();
    this.timer = setInterval(() => void this.runProbes(), PROBE_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // ── Orchestrator ──────────────────────────────────────────────────────────

  private async runProbes(): Promise<void> {
    const results = await Promise.allSettled([
      this.probePostgres(),
      this.probeClickHouse(),
      this.probeRedis("redis-cache", 0),
      this.probeRedis(
        "redis-bullmq",
        parseInt(process.env.REDIS_QUEUE_DB || "1", 10),
      ),
      this.probeNats(),
    ]);

    const health: InfraHealthResult[] = results.map((r) =>
      r.status === "fulfilled"
        ? r.value
        : ({
            serviceKey: "postgres",
            status: "unhealthy",
            latencyMs: null,
            errorMessage: String((r as PromiseRejectedResult).reason),
          } satisfies InfraHealthResult),
    );

    await Promise.all([
      this.upsertHealth(health),
      this.insertClickHouse(health),
    ]);
  }

  // ── Probes ────────────────────────────────────────────────────────────────

  private async probePostgres(): Promise<InfraHealthResult> {
    const t = Date.now();
    try {
      await withTimeout(
        this.dataSource.query("SELECT 1"),
        PROBE_TIMEOUT_MS,
      );
      return {
        serviceKey: "postgres",
        status: "healthy",
        latencyMs: Date.now() - t,
        errorMessage: null,
      };
    } catch (err) {
      return {
        serviceKey: "postgres",
        status: "unhealthy",
        latencyMs: null,
        errorMessage: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async probeClickHouse(): Promise<InfraHealthResult> {
    const host = process.env.CLICKHOUSE_HOST || "localhost";
    const port = parseInt(process.env.CLICKHOUSE_PORT || "8123", 10);
    const t = Date.now();

    try {
      const body = await withTimeout(httpGet(`http://${host}:${port}/ping`), PROBE_TIMEOUT_MS);
      const ok = body.trim() === "Ok.";
      return {
        serviceKey: "clickhouse",
        status: ok ? "healthy" : "unhealthy",
        latencyMs: Date.now() - t,
        errorMessage: ok ? null : `Unexpected response: ${body.trim()}`,
      };
    } catch (err) {
      return {
        serviceKey: "clickhouse",
        status: "unhealthy",
        latencyMs: null,
        errorMessage: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async probeRedis(
    serviceKey: "redis-cache" | "redis-bullmq",
    _db: number,
  ): Promise<InfraHealthResult> {
    const host = process.env.VALKEY_HOST || process.env.REDIS_HOST || "localhost";
    const port = parseInt(
      process.env.VALKEY_PORT || process.env.REDIS_PORT || "6379",
      10,
    );
    const t = Date.now();
    try {
      await withTimeout(tcpConnect(host, port), PROBE_TIMEOUT_MS);
      return {
        serviceKey,
        status: "healthy",
        latencyMs: Date.now() - t,
        errorMessage: null,
      };
    } catch (err) {
      return {
        serviceKey,
        status: "unhealthy",
        latencyMs: null,
        errorMessage: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async probeNats(): Promise<InfraHealthResult> {
    const natsUrl = process.env.NATS_URL || "nats://localhost:4222";
    const match = natsUrl.match(/:\/\/([^:/]+):(\d+)/);
    const host = match?.[1] || "localhost";
    const port = parseInt(match?.[2] || "4222", 10);
    const t = Date.now();
    try {
      await withTimeout(tcpConnect(host, port), PROBE_TIMEOUT_MS);
      return {
        serviceKey: "nats",
        status: "healthy",
        latencyMs: Date.now() - t,
        errorMessage: null,
      };
    } catch (err) {
      return {
        serviceKey: "nats",
        status: "unhealthy",
        latencyMs: null,
        errorMessage: err instanceof Error ? err.message : String(err),
      };
    }
  }

  // ── ClickHouse Insert ─────────────────────────────────────────────────────

  private readonly SERVICE_TYPE_MAP: Record<InfraServiceKey, string> = {
    postgres: "database",
    clickhouse: "database",
    "redis-cache": "cache",
    "redis-bullmq": "queue",
    nats: "queue",
  };

  private readonly SERVICE_NAME_MAP: Record<InfraServiceKey, string> = {
    postgres: "PostgreSQL",
    clickhouse: "ClickHouse",
    "redis-cache": "Redis (Cache)",
    "redis-bullmq": "Redis (BullMQ)",
    nats: "NATS",
  };

  private async insertClickHouse(results: InfraHealthResult[]): Promise<void> {
    try {
      const ts = new Date().toISOString().replace("T", " ").replace("Z", "");
      const rows = results.map((r) => ({
        service_key: r.serviceKey,
        service_name: this.SERVICE_NAME_MAP[r.serviceKey],
        service_type: this.SERVICE_TYPE_MAP[r.serviceKey],
        status: r.status,
        is_healthy: r.status === "healthy" ? 1 : 0,
        latency_ms: r.latencyMs ?? null,
        error_message: r.errorMessage ?? null,
        timestamp: ts,
      }));

      await this.clickhouse.getClient().insert({
        table: this.clickhouse.qualifyTable("service_map_infra_health_raw"),
        values: rows,
        format: "JSONEachRow",
      });
    } catch (err) {
      this.logger.error(`Failed to insert infra health into ClickHouse: ${err}`);
    }
  }

  // ── DB Upsert ─────────────────────────────────────────────────────────────

  private async upsertHealth(results: InfraHealthResult[]): Promise<void> {
    try {
      for (const r of results) {
        await this.dataSource.query(
          `INSERT INTO service_map_infra_health
             (service_key, status, latency_ms, error_message, checked_at)
           VALUES ($1, $2, $3, $4, NOW())
           ON CONFLICT (service_key) DO UPDATE
             SET status        = EXCLUDED.status,
                 latency_ms    = EXCLUDED.latency_ms,
                 error_message = EXCLUDED.error_message,
                 checked_at    = EXCLUDED.checked_at`,
          [r.serviceKey, r.status, r.latencyMs, r.errorMessage],
        );
      }
      this.logger.debug(
        `Infra health probe: ${results.map((r) => `${r.serviceKey}=${r.status}`).join(", ")}`,
      );
    } catch (err) {
      this.logger.error(`Failed to upsert infra health results: ${err}`);
    }
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timed out after ${ms}ms`)), ms),
    ),
  ]);
}

function tcpConnect(host: string, port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const socket = new net.Socket();
    socket.connect(port, host, () => {
      socket.destroy();
      resolve();
    });
    socket.on("error", (err) => {
      socket.destroy();
      reject(err);
    });
  });
}

function httpGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolve(data));
      })
      .on("error", reject);
  });
}
