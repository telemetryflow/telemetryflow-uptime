import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  InstanceHealthCheckSchedulerBase,
  collectEndpoints,
  type ProbeEndpoint,
} from '@/modules/monitoring/shared';
import { CacheInstance } from '../../domain/aggregates/CacheInstance';
import { CacheMemcacheInstanceRepository } from '../../infrastructure/persistence/repositories/CacheMemcacheInstanceRepository';

/**
 * Per-minute TCP reachability check for every registered cache memcache instance
 * (primary + sentinels/cluster/bootstrap endpoints). Refreshes status
 * (healthy/unreachable) and lastSeenAt so the UI never flip-flops and the
 * stale-detector stays quiet while the node is actually up.
 */
@Injectable()
export class CacheMemcacheConnectionHealthCheckScheduler extends InstanceHealthCheckSchedulerBase<CacheInstance> {
  protected readonly logger = new Logger(CacheMemcacheConnectionHealthCheckScheduler.name);

  constructor(private readonly repo: CacheMemcacheInstanceRepository) {
    super();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async runPerMinute(): Promise<void> {
    await this.runHealthChecks();
  }

  protected listInstances(): Promise<CacheInstance[]> {
    return this.repo.findAllActive();
  }

  protected endpointsOf(instance: CacheInstance): ProbeEndpoint[] {
    return collectEndpoints(
      instance.host,
      instance.port,
      instance.connectionConfig as Record<string, unknown>,
    );
  }

  protected markHealthy(instance: CacheInstance): void {
    instance.updateStatus('healthy');
    instance.updateLastSeen();
  }

  protected markUnhealthy(instance: CacheInstance, _error: string): void {
    instance.updateStatus('unreachable');
  }

  protected save(instance: CacheInstance): Promise<void> {
    void this.repo.save(instance);
    return Promise.resolve();
  }

  protected describe(instance: CacheInstance): string {
    return `${instance.name} (${instance.host}:${instance.port})`;
  }

  protected isAlreadyHealthy(instance: CacheInstance): boolean {
    return instance.status === 'healthy';
  }
}
