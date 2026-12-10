import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { AlertingModule } from "@/modules/alerting";
import { NotificationModule } from "@/modules/notification";
import { SubscriptionModule } from "@/modules/subscription/subscription.module";
import { LLMModule } from "@/modules/llm/llm.module";
import { FeatureGuard } from "@/shared/entitlement/feature.guard";
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";

import { IncidentEntity } from "./infrastructure/entities/Incident.entity";
import { RcaAnalysisEntity } from "./infrastructure/entities/RcaAnalysis.entity";
import { PostmortemEntity } from "./infrastructure/entities/Postmortem.entity";
import { ItsmConnectionEntity } from "./infrastructure/entities/ItsmConnection.entity";
import { ItsmSyncRecordEntity } from "./infrastructure/entities/ItsmSyncRecord.entity";
import { IncidentRepository } from "./infrastructure/repositories/IncidentRepository";
import { RcaAnalysisRepository } from "./infrastructure/repositories/RcaAnalysis.repository";
import { PostmortemRepository } from "./infrastructure/repositories/Postmortem.repository";
import { ItsmConnectionRepository } from "./infrastructure/repositories/ItsmConnectionRepository";
import { ItsmSyncRecordRepository } from "./infrastructure/repositories/ItsmSyncRecordRepository";
import { INCIDENT_REPOSITORY } from "./domain/repositories/IIncidentRepository";
import { RCA_ANALYSIS_REPOSITORY } from "./domain/repositories/IRcaAnalysisRepository";
import { POSTMORTEM_REPOSITORY } from "./domain/repositories/IPostmortemRepository";
import { ITSM_CONNECTION_REPOSITORY } from "./domain/repositories/IItsmConnectionRepository";
import { ITSM_SYNC_RECORD_REPOSITORY } from "./domain/repositories/IItsmSyncRecordRepository";

import { IncidentResponseService } from "./application/services/IncidentResponse.service";
import { IncidentCorrelationService } from "./application/services/IncidentCorrelation.service";
import { RcaAnalysisService } from "./application/services/RcaAnalysis.service";
import { PostmortemService } from "./application/services/Postmortem.service";
import { PostmortemNotificationService } from "./application/services/PostmortemNotification.service";
import { ItsmSyncService } from "./application/services/ItsmSyncService";
import { ItsmConnectionService } from "./application/services/ItsmConnectionService";
import { ItsmWebhookService } from "./application/services/ItsmWebhookService";
import { CredentialCipher } from "./infrastructure/crypto/CredentialCipher";
import { ServiceNowClient } from "./infrastructure/clients/ServiceNowClient";
import { JiraClient } from "./infrastructure/clients/JiraClient";
import { AlertTriggeredHandler } from "./application/handlers/AlertTriggered.handler";
import { AlertResolvedHandler } from "./application/handlers/AlertResolved.handler";
import { ItsmIncidentPushHandler } from "./application/handlers/ItsmIncidentPush.handler";
import { ItsmIncidentResolveHandler } from "./application/handlers/ItsmIncidentResolve.handler";

import { IrmController } from "./presentation/controllers/Irm.controller";
import { PostmortemsController } from "./presentation/controllers/Postmortems.controller";
import { IncidentRcaController } from "./presentation/controllers/IncidentRca.controller";
import { ItsmConnectionController } from "./presentation/controllers/ItsmConnection.controller";
import { ItsmWebhookController } from "./presentation/controllers/ItsmWebhook.controller";

/**
 * IRM (Incident Response Management) — paid bounded context.
 *
 * - Owns the Incident aggregate + RCA + Postmortem.
 * - Imports AlertingModule to read the AlertInstance detection output via its
 *   exported ALERT_INSTANCE_REPOSITORY token, and to consume alerting's
 *   AlertTriggered/AlertResolved events (CqrsModule) for auto-RCA / auto-draft —
 *   decoupled, so alerting never imports irm.
 * - Imports LLMModule (InsightGeneratorService) for RCA generation, and
 *   SubscriptionModule so FeatureGuard can enforce the "incident_response" plan.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      IncidentEntity,
      RcaAnalysisEntity,
      PostmortemEntity,
      ItsmConnectionEntity,
      ItsmSyncRecordEntity,
    ]),
    CqrsModule,
    AlertingModule,
    SubscriptionModule,
    LLMModule,
    NotificationModule,
  ],
  controllers: [
    IrmController,
    PostmortemsController,
    IncidentRcaController,
    ItsmConnectionController,
    ItsmWebhookController,
  ],
  providers: [
    IncidentResponseService,
    IncidentCorrelationService,
    RcaAnalysisService,
    PostmortemService,
    PostmortemNotificationService,
    ItsmSyncService,
    ItsmConnectionService,
    ItsmWebhookService,
    CredentialCipher,
    ServiceNowClient,
    JiraClient,
    FeatureGuard,
    RateLimiterService,
    AlertTriggeredHandler,
    AlertResolvedHandler,
    ItsmIncidentPushHandler,
    ItsmIncidentResolveHandler,
    { provide: INCIDENT_REPOSITORY, useClass: IncidentRepository },
    { provide: RCA_ANALYSIS_REPOSITORY, useClass: RcaAnalysisRepository },
    { provide: POSTMORTEM_REPOSITORY, useClass: PostmortemRepository },
    { provide: ITSM_CONNECTION_REPOSITORY, useClass: ItsmConnectionRepository },
    { provide: ITSM_SYNC_RECORD_REPOSITORY, useClass: ItsmSyncRecordRepository },
  ],
  exports: [
    IncidentResponseService,
    IncidentCorrelationService,
    RcaAnalysisService,
    PostmortemService,
    RCA_ANALYSIS_REPOSITORY,
    POSTMORTEM_REPOSITORY,
  ],
})
export class IrmModule {}
