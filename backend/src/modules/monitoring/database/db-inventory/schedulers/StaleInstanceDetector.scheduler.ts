import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { IDatabaseInstanceRepository, DATABASE_INSTANCE_REPOSITORY } from '../domain/repositories/IDatabaseInstanceRepository';
import { IInventoryEventRepository, INVENTORY_EVENT_REPOSITORY } from '../domain/repositories/IInventoryEventRepository';
import { InstanceStatusChangedEvent } from '../domain/events/InstanceStatusChanged.event';

@Injectable()
export class StaleInstanceDetectorScheduler {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY) private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY) private readonly eventRepo: IInventoryEventRepository,
    private readonly eventBus: EventBus,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async detectStaleInstances() {
    const threshold = new Date(Date.now() - 5 * 60 * 1000);
    const stale = await this.repo.findStaleInstances(threshold);

    for (const instance of stale) {
      const oldStatus = instance.status;
      instance.markOffline();
      await this.repo.save(instance);

      await this.eventRepo.insert({
        timestamp: new Date(),
        eventType: 'status_changed',
        instanceId: instance.id.value,
        instanceType: instance.type,
        instanceName: instance.name,
        actor: 'system:stale-detector',
        oldValue: oldStatus,
        newValue: 'offline',
        organizationId: instance.organizationId,
      });

      this.eventBus.publish(
        new InstanceStatusChangedEvent(instance.id.value, instance.type, oldStatus, 'offline', 'stale'),
      );
    }
  }
}
