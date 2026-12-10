import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { PlanEntity } from "./infrastructure/persistence/entities/Plan.entity";
import { SubscriptionEntity } from "./infrastructure/persistence/entities/Subscription.entity";
import {
  UsageEntity,
  UsageSnapshotEntity,
} from "./infrastructure/persistence/entities/Usage.entity";
import { InvoiceEntity } from "./infrastructure/persistence/entities/Invoice.entity";

import { SubscriptionService } from "./infrastructure/services/SubscriptionService";
import { SubscriptionController } from "./presentation/controllers/Subscription.controller";
import { RetentionModule } from "../retention/retention.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PlanEntity,
      SubscriptionEntity,
      UsageEntity,
      UsageSnapshotEntity,
      InvoiceEntity,
    ]),
    RetentionModule,
  ],
  controllers: [SubscriptionController],
  providers: [SubscriptionService],
  exports: [SubscriptionService],
})
export class SubscriptionModule {}
