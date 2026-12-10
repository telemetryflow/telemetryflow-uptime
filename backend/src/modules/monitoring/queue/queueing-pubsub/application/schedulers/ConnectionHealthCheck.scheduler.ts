import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  InstanceHealthCheckSchedulerBase,
  collectEndpoints,
  type ProbeEndpoint,
} from '@/modules/monitoring/shared';
import { QueueInstance } from '../../domain/aggregates/QueueInstance';
import { QueuePubsubInstanceRepository } from '../../infrastructure/persistence/repositories/QueuePubsubInstanceRepository';

/**
 * Per-minute TCP reachability check for every registered queueing pubsub instance
 * (primary + sentinels/cluster/bootstrap endpoints). Refreshes status
 * (healthy/unreachable) and lastSeenAt so the UI never flip-flops and the
 * stale-detector stays quiet while the node is actually up.
 */
@Injectable()
export class QueueingMqttConnectionHealthCheckScheduler extends InstanceHealthCheckSchedulerBase<QueueInstance> {
  protected readonly logger = new Logger(QueueingMqttConnectionHealthCheckScheduler.name);

  constructor(private readonly repo: QueuePubsubInstanceRepository) {
    super();
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async runPerMinute(): Promise<void> {
    await this.runHealthChecks();
  }

  protected listInstances(): Promise<QueueInstance[]> {
    return this.repo.findAllActive();
  }

  protected endpointsOf(instance: QueueInstance): ProbeEndpoint[] {
    return collectEndpoints(
      instance.host,
      instance.port,
      instance.connectionConfig as Record<string, unknown>,
    );
  }

  protected markHealthy(instance: QueueInstance): void {
    instance.updateStatus('healthy');
    instance.updateLastSeen();
  }

  protected markUnhealthy(instance: QueueInstance, _error: string): void {
    instance.updateStatus('unreachable');
  }

  protected save(instance: QueueInstance): Promise<void> {
    void this.repo.save(instance);
    return Promise.resolve();
  }

  protected describe(instance: QueueInstance): string {
    return `${instance.name} (${instance.host}:${instance.port})`;
  }

  protected isAlreadyHealthy(instance: QueueInstance): boolean {
    return instance.status === 'healthy';
  }
}
