import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { OtDeviceEntity } from './infrastructure/persistence/entities/OtDevice.entity';
import { OtTagEntity } from './infrastructure/persistence/entities/OtTag.entity';
import { OtAssetEntity } from './infrastructure/persistence/entities/OtAsset.entity';
import { OtPurdueZoneEntity } from './infrastructure/persistence/entities/OtPurdueZone.entity';

import { OtRepository } from './infrastructure/persistence/repositories/OtRepository';
import { OT_REPOSITORY } from './domain/repositories/IOtRepository';

import { OtQueryHandlers } from './application/handlers';
import { OtAlertEventHandlers } from './application/event-handlers/OtAlert.handlers';

import { TagValueIngestionService } from './infrastructure/services/TagValueIngestionService';
import { AlarmIngestionService } from './infrastructure/services/AlarmIngestionService';
import { AssetIngestionService } from './infrastructure/services/AssetIngestionService';

import { OtController } from './presentation/controllers/Ot.controller';
import { AlertingModule } from '@/modules/alerting/alerting.module';

@Module({
  imports: [
    CqrsModule,
    AlertingModule, // provides ALERT_INSTANCE_REPOSITORY for the OT→alert bridge
    TypeOrmModule.forFeature([
      OtDeviceEntity,
      OtTagEntity,
      OtAssetEntity,
      OtPurdueZoneEntity,
    ]),
  ],
  controllers: [OtController],
  providers: [
    { provide: OT_REPOSITORY, useClass: OtRepository },
    OtRepository,
    TagValueIngestionService,
    AlarmIngestionService,
    AssetIngestionService,
    ...OtQueryHandlers,
    ...OtAlertEventHandlers,
  ],
  exports: [OT_REPOSITORY, OtRepository],
})
export class OtModule {}
