import { Logger } from '@nestjs/common';
import { probeAnyEndpoint, type ProbeEndpoint } from './tcp-probe';

/**
 * Generic per-minute instance health-check scheduler base.
 *
 * Every minute it lists ALL registered (non-deleted) instances of one
 * monitoring engine, probes each endpoint over TCP, and persists
 * healthy/unreachable status transitions. This keeps `lastSeenAt` fresh so
 * the stale-instance detector never flips a reachable broker to offline.
 *
 * Concrete schedulers (cache-valkey, queueing-kafka, ...) implement the
 * five abstract hooks and register a @Cron(EVERY_MINUTE) method that calls
 * `runHealthChecks()`.
 */
export abstract class InstanceHealthCheckSchedulerBase<TInstance> {
  protected abstract readonly logger: Logger;

  /** All non-deleted instances registered for this engine. */
  protected abstract listInstances(): Promise<TInstance[]>;

  /** Endpoints to probe (primary + sentinels/cluster nodes). */
  protected abstract endpointsOf(instance: TInstance): ProbeEndpoint[];

  /** Apply "reachable" state (status + lastSeenAt) on the aggregate. */
  protected abstract markHealthy(instance: TInstance): void;

  /** Apply "unreachable" state on the aggregate. */
  protected abstract markUnhealthy(instance: TInstance, error: string): void;

  /** Persist the aggregate. */
  protected abstract save(instance: TInstance): Promise<void>;

  /** Human-readable identifier for logs. */
  protected abstract describe(instance: TInstance): string;

  /** True when the instance's current status already equals the target. */
  protected abstract isAlreadyHealthy(instance: TInstance): boolean;

  /** Parallel probes per cycle. */
  protected readonly concurrency = 5;

  /** Per-endpoint TCP timeout. */
  protected readonly probeTimeoutMs = 5000;

  private running = false;

  async runHealthChecks(): Promise<void> {
    if (this.running) {
      this.logger.debug('Previous health-check cycle still running — skipping');
      return;
    }
    this.running = true;
    try {
      const instances = await this.listInstances();
      if (instances.length === 0) return;

      for (let i = 0; i < instances.length; i += this.concurrency) {
        const batch = instances.slice(i, i + this.concurrency);
        await Promise.all(batch.map((instance) => this.checkOne(instance)));
      }
    } catch (err: any) {
      this.logger.error(`Health-check cycle failed: ${err?.message ?? err}`);
    } finally {
      this.running = false;
    }
  }

  private async checkOne(instance: TInstance): Promise<void> {
    try {
      const result = await probeAnyEndpoint(
        this.endpointsOf(instance),
        this.probeTimeoutMs,
      );
      if (result.ok) {
        // Always refresh lastSeenAt (keeps stale-detector quiet); only log
        // actual transitions.
        if (!this.isAlreadyHealthy(instance)) {
          this.logger.log(`${this.describe(instance)} is reachable again`);
        }
        this.markHealthy(instance);
      } else {
        this.logger.warn(
          `${this.describe(instance)} unreachable: ${result.error}`,
        );
        this.markUnhealthy(instance, result.error ?? 'probe failed');
      }
      await this.save(instance);
    } catch (err: any) {
      this.logger.error(
        `Health check failed for ${this.describe(instance)}: ${err?.message ?? err}`,
      );
    }
  }
}
