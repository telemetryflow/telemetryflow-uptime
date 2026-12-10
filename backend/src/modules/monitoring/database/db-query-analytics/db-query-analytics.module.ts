import { Module } from "@nestjs/common";
import { QueryAnalyticsController } from "./presentation/controllers/QueryAnalytics.controller";
import { QueryAnalyticsService } from "./application/services/QueryAnalytics.service";
import { QANClickHouseRepository } from "./infrastructure/persistence/repositories/QANClickHouseRepository";
import { IQANRepository } from "./domain/repositories/IQueryAnalyticsRepository";

export const QAN_REPOSITORY = "IQANRepository";

@Module({
  controllers: [QueryAnalyticsController],
  providers: [
    QANClickHouseRepository,
    {
      provide: QAN_REPOSITORY,
      useExisting: QANClickHouseRepository,
    },
    QueryAnalyticsService,
  ],
  exports: [QueryAnalyticsService],
})
export class DbQueryAnalyticsModule {}
