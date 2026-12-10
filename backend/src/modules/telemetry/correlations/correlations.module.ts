import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";

// Controllers
import { CorrelationsController } from "./presentation/controllers";

// Repositories
import { CorrelationsClickHouseRepository } from "./infrastructure/persistence";
import { CORRELATIONS_REPOSITORY } from "./domain/repositories";

// Application handlers
import { GetCorrelationsHandler } from "./application";

@Module({
  imports: [CqrsModule],
  controllers: [CorrelationsController],
  providers: [
    // Application handlers
    GetCorrelationsHandler,
    // Repositories
    {
      provide: CORRELATIONS_REPOSITORY,
      useClass: CorrelationsClickHouseRepository,
    },
  ],
  exports: [CORRELATIONS_REPOSITORY],
})
export class CorrelationsModule {}
