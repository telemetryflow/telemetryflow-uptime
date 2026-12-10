import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { QueueService } from "./queue.service";
import { QUEUE_NAMES, QueueName } from "./interfaces/queue.interface";

/**
 * High-volume telemetry queues whose payloads are worthless once stale —
 * an OTLP batch older than the stale window has no analytical value, so
 * trimming the backlog loses nothing of worth.
 */
const TELEMETRY_QUEUES: QueueName[] = [
  QUEUE_NAMES.OTLP_INGESTION,
  QUEUE_NAMES.TELEMETRY_PROCESSING,
];

/** Parse a positive int env var with a fallback. */
function envInt(name: string, fallback: number): number {
  const v = Number.parseInt(process.env[name] ?? "", 10);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

@Injectable()
export class QueueMaintenanceScheduler {
  private readonly logger = new Logger(QueueMaintenanceScheduler.name);

  constructor(private readonly queueService: QueueService) {}

  /**
   * Every 5 minutes: keep queue-valkey (noeviction) from filling up.
   *
   * The original failure (2026-09-05 staging): sustained ingest + a ClickHouse
   * slowdown parked tens of thousands of full-payload jobs into the DLQ faster
   * than the old hourly 2000-job trim could remove them. queue-valkey hit
   * maxmemory, and with noeviction EVERY BullMQ Lua script — including addJob
   * (script @user_script:408) — was rejected with "OOM command not allowed
   * when used memory > 'maxmemory'", failing all OTLP metric ingestion.
   *
   * Two defenses per surface, because age-based trims alone cannot stop a
   * burst that lands inside the grace window:
   *   1. Age-based trim — remove jobs older than the grace window.
   *   2. Count-cap backstop — when depth exceeds a hard cap, trim oldest
   *      regardless of age until back under the cap. This is what actually
   *      bounds memory.
   *
   * Cap sizing: measured ~0.4–0.8 MB per parked OTLP batch, so the DEFAULT caps
   * below are sized for the smallest documented instance (the 1 GiB demo
   * queue-valkey): DLQ 500 (~0.2–0.4 GB) + telemetry waiting 800 (~0.3–0.6 GB)
   * keeps the worst-case footprint under 1 GB. Larger staging/prod queue
   * instances can raise these via the env knobs below. The earlier 2000/5000
   * defaults were sized for a bigger instance and let a 1 GiB demo OOM (1710
   * parked DLQ jobs ≈ 0.7 GB never tripped the 2000 cap).
   *
   * Knobs (all optional, safe defaults):
   *   QUEUE_DLQ_MAX_AGE_MS          default 6h     — DLQ age grace
   *   QUEUE_DLQ_TRIM_LIMIT          default 5000   — DLQ trim batch size
   *   QUEUE_DLQ_MAX_JOBS            default 500    — DLQ hard cap (fattest payloads)
   *   QUEUE_TELEMETRY_STALE_MS      default 15min  — telemetry backlog grace
   *   QUEUE_TELEMETRY_TRIM_LIMIT    default 5000   — telemetry trim batch size
   *   QUEUE_TELEMETRY_MAX_WAITING   default 800    — telemetry waiting hard cap
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async maintain(): Promise<void> {
    await Promise.allSettled([
      this.maintainDeadLetter(),
      ...TELEMETRY_QUEUES.map((q) => this.maintainTelemetryBacklog(q)),
    ]);
  }

  /**
   * Dead-letter queue: jobs sit in 'waiting' forever (no worker drains them)
   * and each carries the FULL failed-job payload, so the DLQ is the single
   * biggest OOM contributor under sustained failure.
   */
  private async maintainDeadLetter(): Promise<void> {
    try {
      const graceMs = envInt("QUEUE_DLQ_MAX_AGE_MS", 6 * 3_600_000);
      const limit = envInt("QUEUE_DLQ_TRIM_LIMIT", 5000);
      const maxJobs = envInt("QUEUE_DLQ_MAX_JOBS", 500);

      const { enabled, count } = await this.queueService.getDeadLetterStats();
      if (!enabled) return;

      // 1. Age-based trim
      await this.queueService.cleanDeadLetter(graceMs, limit);

      // 2. Count-cap backstop — a burst inside the grace window still OOMs a
      //    1 GB noeviction instance (2000 jobs x ~800 KB ~= 1.6 GB).
      if (count > maxJobs) {
        const trimmed = await this.queueService.cleanDeadLetter(
          0,
          count - maxJobs + limit,
        );
        this.logger.warn(
          `DLQ depth ${count} exceeded cap ${maxJobs} — force-trimmed ${trimmed} job(s) regardless of age`,
        );
      }
    } catch (error: any) {
      this.logger.error(`Dead-letter maintenance failed: ${error?.message ?? error}`);
    }
  }

  /**
   * Telemetry backlog: BullMQ's removeOnComplete/removeOnFail only fire when
   * jobs settle — a waiting/delayed backlog while workers fall behind (or a
   * delayed retry pile from exponential backoff) grows without any bound.
   * Stale OTLP batches are analytically worthless, so trim them.
   */
  private async maintainTelemetryBacklog(queueName: QueueName): Promise<void> {
    try {
      const staleMs = envInt("QUEUE_TELEMETRY_STALE_MS", 15 * 60_000);
      const limit = envInt("QUEUE_TELEMETRY_TRIM_LIMIT", 5000);
      const maxWaiting = envInt("QUEUE_TELEMETRY_MAX_WAITING", 800);

      const stats = await this.queueService.getStats(queueName);
      if (!stats) return;

      // 1. Age-based trim of stale waiting + delayed-retry backlogs
      await this.queueService.cleanJobs(queueName, staleMs, limit, "wait");
      await this.queueService.cleanJobs(queueName, staleMs, limit, "delayed");

      // 2. Count-cap backstop on the waiting list
      if (stats.waiting > maxWaiting) {
        await this.queueService.cleanJobs(
          queueName,
          0,
          stats.waiting - maxWaiting + limit,
          "wait",
        );
        this.logger.warn(
          `Queue '${queueName}' waiting depth ${stats.waiting} exceeded cap ${maxWaiting} — force-trimmed oldest job(s) regardless of age`,
        );
      }
    } catch (error: any) {
      this.logger.error(
        `Telemetry backlog maintenance failed for '${queueName}': ${error?.message ?? error}`,
      );
    }
  }
}
