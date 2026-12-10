import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventBus } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { IDatabaseInstanceRepository, DATABASE_INSTANCE_REPOSITORY } from '../domain/repositories/IDatabaseInstanceRepository';
import { IInventoryEventRepository, INVENTORY_EVENT_REPOSITORY } from '../domain/repositories/IInventoryEventRepository';
import { InstanceMaintenanceEndedEvent } from '../domain/events/InstanceMaintenanceEnded.event';

@Injectable()
export class MaintenanceExpiryScheduler {
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY) private readonly repo: IDatabaseInstanceRepository,
    @Inject(INVENTORY_EVENT_REPOSITORY) private readonly eventRepo: IInventoryEventRepository,
    private readonly eventBus: EventBus,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async expireMaintenanceWindows() {
    const expired = await this.repo.findExpiredMaintenance();

    for (const instance of expired) {
      instance.endMaintenance();
      await this.repo.save(instance);

      await this.eventRepo.insert({
        timestamp: new Date(),
        eventType: 'maintenance_ended',
        instanceId: instance.id.value,
        instanceType: instance.type,
        instanceName: instance.name,
        actor: 'system:maintenance-expiry',
        details: 'maintenance_until expired',
        organizationId: instance.organizationId,
      });

      this.eventBus.publish(new InstanceMaintenanceEndedEvent(instance.id.value, 'expired'));
    }
  }
}
