import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';

// Controllers
import { ExemplarsController } from './presentation/controllers';

// Repositories
import { ExemplarsClickHouseRepository } from './infrastructure/persistence';
import { EXEMPLARS_REPOSITORY } from './domain/repositories';

// Application handlers
import { QueryExemplarsHandler } from './application';

// Shared services
import { TelemetryGraphService } from '../shared/services/TelemetryGraph.service';

@Module({
  imports: [CqrsModule],
  controllers: [ExemplarsController],
  providers: [
    TelemetryGraphService,
    // Application handlers
    QueryExemplarsHandler,
    {
      provide: EXEMPLARS_REPOSITORY,
      useClass: ExemplarsClickHouseRepository,
    },
  ],
  exports: [EXEMPLARS_REPOSITORY],
})
export class ExemplarsModule {}
