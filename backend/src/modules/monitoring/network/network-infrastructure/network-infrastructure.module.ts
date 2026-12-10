import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { NetworkProbeEntity } from './infrastructure/persistence/entities/NetworkProbe.entity';
import { NetworkDeviceGroupEntity } from './infrastructure/persistence/entities/NetworkDeviceGroup.entity';
import { NetworkSensorEntity } from './infrastructure/persistence/entities/NetworkSensor.entity';
import { NetworkDeviceTemplateEntity } from './infrastructure/persistence/entities/NetworkDeviceTemplate.entity';
import { NetworkDiscoveryJobEntity } from './infrastructure/persistence/entities/NetworkDiscoveryJob.entity';

import { NetworkInfrastructureRepository } from './infrastructure/persistence/repositories/NetworkInfrastructureRepository';
import { NETWORK_INFRASTRUCTURE_REPOSITORY } from './domain/repositories/INetworkInfrastructureRepository';

import { NetworkInfrastructureHandlers } from './application/handlers';
import { SensorAlertEventHandlers } from './application/event-handlers/SensorAlert.handlers';
import { SensorReadingsIngestionService } from './infrastructure/services/SensorReadingsIngestionService';
import { AvailabilityRecorderService } from './infrastructure/services/AvailabilityRecorderService';
import { DeviceTemplateService } from './infrastructure/services/DeviceTemplateService';
import { NetworkInfrastructureController } from './presentation/controllers/NetworkInfrastructure.controller';
import { AlertingModule } from '@/modules/alerting/alerting.module';

@Module({
  imports: [
    CqrsModule,
    AlertingModule, // provides ALERT_INSTANCE_REPOSITORY for the sensor→alert bridge
    TypeOrmModule.forFeature([
      NetworkProbeEntity,
      NetworkDeviceGroupEntity,
      NetworkSensorEntity,
      NetworkDeviceTemplateEntity,
      NetworkDiscoveryJobEntity,
    ]),
  ],
  controllers: [NetworkInfrastructureController],
  providers: [
    { provide: NETWORK_INFRASTRUCTURE_REPOSITORY, useClass: NetworkInfrastructureRepository },
    NetworkInfrastructureRepository,
    SensorReadingsIngestionService,
    AvailabilityRecorderService,
    DeviceTemplateService,
    ...NetworkInfrastructureHandlers,
    ...SensorAlertEventHandlers,
  ],
  exports: [
    NETWORK_INFRASTRUCTURE_REPOSITORY,
    NetworkInfrastructureRepository,
  ],
})
export class NetworkInfrastructureModule {}
