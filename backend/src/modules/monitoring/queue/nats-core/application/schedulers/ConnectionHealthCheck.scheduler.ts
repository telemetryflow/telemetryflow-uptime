import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  InstanceHealthCheckSchedulerBase,
  collectEndpoints,
  type ProbeEndpoint,
} from '@/modules/monitoring/shared';
import { NatsCoreInstance } from '../../domain/aggregates/NatsCoreInstance';
import { NatsCoreInstanceRepository } from '../../infrastructure/persistence/repositories/NatsCoreInstanceRepository';

/**
 * Per-minute TCP reachability check for every registered nats core instance
 * (primary + sentinels/cluster/bootstrap endpoints). Refreshes status
 * (healthy/unreachable) and lastSeenAt so the UI never flip-flops and the
 * stale-detector stays quiet while the node is actually up.
 */
@Injectable()
export class NatsCoreConnectionHealthCheckScheduler extends InstanceHealthCheckSchedulerBase<NatsCoreInstance> {
  protected readonly logger = new Logger(NatsCoreConnectionHealthCheckScheduler.name);

  constructor(private readonly repo: NatsCoreInstanceRepository) {
    super();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async runPerMinute(): Promise<void> {
    await this.runHealthChecks();
  }

  protected listInstances(): Promise<NatsCoreInstance[]> {
    return this.repo.findAllActive();
  }

  protected endpointsOf(instance: NatsCoreInstance): ProbeEndpoint[] {
    return collectEndpoints(
      instance.host,
      instance.port,
      instance.connectionConfig as Record<string, unknown>,
    );
  }

  protected markHealthy(instance: NatsCoreInstance): void {
    instance.updateStatus('healthy');
    instance.updateLastSeen();
  }

  protected markUnhealthy(instance: NatsCoreInstance, _error: string): void {
    instance.updateStatus('unreachable');
  }

  protected save(instance: NatsCoreInstance): Promise<void> {
    void this.repo.save(instance);
    return Promise.resolve();
  }

  protected describe(instance: NatsCoreInstance): string {
    return `${instance.name} (${instance.host}:${instance.port})`;
  }

  protected isAlreadyHealthy(instance: NatsCoreInstance): boolean {
    return instance.status === 'healthy';
  }
}
