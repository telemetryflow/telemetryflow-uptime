import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { ConfigModule } from "@nestjs/config";
import { ScheduleModule } from "@nestjs/schedule";

// Infrastructure
import { UserEntity } from "@/modules/iam/infrastructure/persistence/entities/User.entity";
import { NotificationLogEntity } from "@/modules/notification/infrastructure/entities/NotificationLog.entity";
import { UserLabelResolver } from "./application/services/UserLabelResolver.service";
import {
  AlertRuleEntity,
  AlertInstanceEntity,
  NotificationChannelEntity,
} from "./infrastructure/entities";
import {
  AlertRuleRepository,
  AlertInstanceRepository,
} from "./infrastructure/repositories";
import {
  NOTIFICATION_SENDER,
  NotificationSender,
  ALERT_SNAPSHOT_SERVICE,
  AlertSnapshotService,
} from "./infrastructure/services";

// Infrastructure - Schedulers
import { AlertEvaluationScheduler } from "./infrastructure/schedulers/AlertEvaluation.scheduler";
import { AlertSnapshotCleanupScheduler } from "./infrastructure/schedulers/AlertSnapshotCleanup.scheduler";

// Domain
import {
  ALERT_RULE_REPOSITORY,
  ALERT_INSTANCE_REPOSITORY,
} from "./domain";

// Application
import { CommandHandlers, QueryHandlers } from "./application/handlers";
import {
  NotificationChannelService,
  TfqlValidationService,
} from "./application/services";

// Presentation
import {
  AlertRulesController,
  AlertInstancesController,
  NotificationChannelsController,
} from "./presentation/controllers";

// RateLimitGuard (used by AlertInstancesController via @UseGuards) depends on
// RateLimiterService, which in turn needs only the @Global CacheService — so
// providing it here lets Nest construct the guard in this module's context.
import { RateLimiterService } from "../auth/services/rate-limiter.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AlertRuleEntity,
      AlertInstanceEntity,
      NotificationChannelEntity,
      NotificationLogEntity,
      UserEntity,
    ]),
    CqrsModule,
    ConfigModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [
    AlertRulesController,
    AlertInstancesController,
    NotificationChannelsController,
  ],
  providers: [
    UserLabelResolver,
    // Repository bindings
    {
      provide: ALERT_RULE_REPOSITORY,
      useClass: AlertRuleRepository,
    },
    {
      provide: ALERT_INSTANCE_REPOSITORY,
      useClass: AlertInstanceRepository,
    },
    // Notification sender
    {
      provide: NOTIFICATION_SENDER,
      useClass: NotificationSender,
    },
    // Snapshot service
    {
      provide: ALERT_SNAPSHOT_SERVICE,
      useClass: AlertSnapshotService,
    },
    // Services
    NotificationChannelService,
    TfqlValidationService,
    // Rate limiting for AlertInstancesController's @UseGuards(RateLimitGuard)
    RateLimiterService,
    // Schedulers
    AlertEvaluationScheduler,
    AlertSnapshotCleanupScheduler,
    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
  ],
  exports: [
    ALERT_RULE_REPOSITORY,
    ALERT_INSTANCE_REPOSITORY,
    NotificationChannelService,
  ],
})
export class AlertingModule {}
