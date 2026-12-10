import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  InstanceHealthCheckSchedulerBase,
  collectEndpoints,
  type ProbeEndpoint,
} from '@/modules/monitoring/shared';
import { NatsJetstreamInstance } from '../../domain/aggregates/NatsJetstreamInstance';
import { NatsJetstreamInstanceRepository } from '../../infrastructure/persistence/repositories/NatsJetstreamInstanceRepository';

/**
 * Per-minute TCP reachability check for every registered nats jetstream instance
 * (primary + sentinels/cluster/bootstrap endpoints). Refreshes status
 * (healthy/unreachable) and lastSeenAt so the UI never flip-flops and the
 * stale-detector stays quiet while the node is actually up.
 */
@Injectable()
export class NatsJetstreamConnectionHealthCheckScheduler extends InstanceHealthCheckSchedulerBase<NatsJetstreamInstance> {
  protected readonly logger = new Logger(NatsJetstreamConnectionHealthCheckScheduler.name);

  constructor(private readonly repo: NatsJetstreamInstanceRepository) {
    super();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async runPerMinute(): Promise<void> {
    await this.runHealthChecks();
  }

  protected listInstances(): Promise<NatsJetstreamInstance[]> {
    return this.repo.findAllActive();
  }

  protected endpointsOf(instance: NatsJetstreamInstance): ProbeEndpoint[] {
    return collectEndpoints(
      instance.host,
      instance.port,
      instance.connectionConfig as Record<string, unknown>,
    );
  }

  protected markHealthy(instance: NatsJetstreamInstance): void {
    instance.updateStatus('healthy');
    instance.updateLastSeen();
  }

  protected markUnhealthy(instance: NatsJetstreamInstance, _error: string): void {
    instance.updateStatus('unreachable');
  }

  protected save(instance: NatsJetstreamInstance): Promise<void> {
    void this.repo.save(instance);
    return Promise.resolve();
  }

  protected describe(instance: NatsJetstreamInstance): string {
    return `${instance.name} (${instance.host}:${instance.port})`;
  }

  protected isAlreadyHealthy(instance: NatsJetstreamInstance): boolean {
    return instance.status === 'healthy';
  }
}
