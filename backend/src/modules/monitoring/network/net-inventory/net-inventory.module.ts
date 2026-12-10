import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { NetworkDeviceEntity } from './infrastructure/persistence/entities/NetworkDevice.entity';
import { NetworkDeviceTagEntity } from './infrastructure/persistence/entities/NetworkDeviceTag.entity';
import { NetworkMonitoringRuleEntity } from './infrastructure/persistence/entities/NetworkMonitoringRule.entity';

import { NetworkDeviceRepository } from './infrastructure/persistence/repositories/NetworkDeviceRepository';
import { DeviceTagRepository } from './infrastructure/persistence/repositories/DeviceTagRepository';
import { NetMonitoringRuleRepository } from './infrastructure/persistence/repositories/MonitoringRuleRepository';

import { NETWORK_DEVICE_REPOSITORY } from './domain/repositories/INetworkDeviceRepository';
import { DEVICE_TAG_REPOSITORY } from './domain/repositories/IDeviceTagRepository';
import { MONITORING_RULE_REPOSITORY } from './domain/repositories/IMonitoringRuleRepository';

import { NetInventoryHandlers } from './application/handlers';
import { NetInventoryController } from './presentation/controllers/NetInventory.controller';
import { ReachabilityProbeService } from './infrastructure/services/ReachabilityProbe.service';

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([
      NetworkDeviceEntity,
      NetworkDeviceTagEntity,
      NetworkMonitoringRuleEntity,
    ]),
  ],
  controllers: [NetInventoryController],
  providers: [
    { provide: NETWORK_DEVICE_REPOSITORY, useClass: NetworkDeviceRepository },
    { provide: DEVICE_TAG_REPOSITORY, useClass: DeviceTagRepository },
    { provide: MONITORING_RULE_REPOSITORY, useClass: NetMonitoringRuleRepository },
    NetworkDeviceRepository,
    DeviceTagRepository,
    NetMonitoringRuleRepository,
    ReachabilityProbeService,
    ...NetInventoryHandlers,
  ],
  exports: [
    NETWORK_DEVICE_REPOSITORY,
    DEVICE_TAG_REPOSITORY,
    MONITORING_RULE_REPOSITORY,
    NetworkDeviceRepository,
  ],
})
export class NetInventoryModule {}
