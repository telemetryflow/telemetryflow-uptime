import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LLMModule } from "@/modules/llm/llm.module";

import {
  ErrorProjectEntity,
  ErrorIssueEntity,
  ErrorIssueFingerprintEntity,
  ErrorIssueActivityEntity,
  ErrorReleaseEntity,
  ErrorArtifactEntity,
  ErrorArtifactBlobEntity,
  ErrorSentryIntegrationEntity,
} from "./infrastructure/persistence/entities";
import { ErrorIssueRepository } from "./infrastructure/persistence/ErrorIssueRepository";
import { ErrorEventClickHouseRepository } from "./infrastructure/persistence/ErrorEventClickHouseRepository";
import { ErrorEventWriteRepository } from "./infrastructure/persistence/ErrorEventWriteRepository";
import { ErrorProjectRepository } from "./infrastructure/persistence/ErrorProjectRepository";
import { ErrorReleaseReadRepository } from "./infrastructure/persistence/ErrorReleaseReadRepository";
import { ErrorArtifactRepository } from "./infrastructure/persistence/ErrorArtifactRepository";
import { SentryIntegrationRepository } from "./infrastructure/persistence/SentryIntegrationRepository";
import { ERROR_ISSUE_REPOSITORY } from "./domain/repositories/IErrorIssueRepository";
import { ERROR_EVENT_READ_REPOSITORY } from "./domain/repositories/IErrorEventReadRepository";
import { ERROR_EVENT_WRITE_REPOSITORY } from "./domain/repositories/IErrorEventWriteRepository";
import { ERROR_PROJECT_REPOSITORY } from "./domain/repositories/IErrorProjectRepository";
import { ERROR_RELEASE_READ_REPOSITORY } from "./domain/repositories/IErrorReleaseReadRepository";
import { ERROR_ARTIFACT_REPOSITORY } from "./domain/repositories/IErrorArtifactRepository";
import { SENTRY_INTEGRATION_REPOSITORY } from "./domain/repositories/ISentryIntegrationRepository";
import { ErrorIngestService } from "./ingest/ErrorIngestService";
import { ErrorTrackingOtlpTap } from "./ingest/ErrorTrackingOtlpTap";
import { ErrorTrackingHandlers } from "./application/handlers";
import { JsSymbolicatorService } from "./symbolication/JsSymbolicatorService";
import { SymbolicateEventService } from "./symbolication/SymbolicateEventService";
import { AI_SUMMARY_PORT } from "./differentiation/IAiSummaryPort";
import { StubAiSummaryAdapter } from "./differentiation/StubAiSummaryAdapter";
import { LlmAiSummaryAdapter } from "./differentiation/LlmAiSummaryAdapter";
import { IssueAiSummaryService } from "./differentiation/IssueAiSummaryService";
import { ErrorTrackingController } from "./presentation/controllers/ErrorTracking.controller";
import { SentryWebhookController } from "./presentation/controllers/SentryWebhook.controller";

/**
 * Error Tracking Module — Phase 1 (Native OTel Error Tracking) + Phase 2
 * foundation (Releases, Sentry webhook, JS source-map symbolicator).
 *
 * Issue STATE lives in PostgreSQL (TypeORM entities below); high-volume events
 * + aggregates live in ClickHouse, read through the globally-provided
 * ClickHouseService. Commands/queries are wired via CqrsModule's buses.
 */
@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([
      ErrorProjectEntity,
      ErrorIssueEntity,
      ErrorIssueFingerprintEntity,
      ErrorIssueActivityEntity,
      ErrorReleaseEntity,
      ErrorArtifactEntity,
      ErrorArtifactBlobEntity,
      ErrorSentryIntegrationEntity,
    ]),
    // Phase 4: AI root-cause summary resolves the org's BYO-LLM provider.
    LLMModule,
  ],
  controllers: [ErrorTrackingController, SentryWebhookController],
  providers: [
    { provide: ERROR_ISSUE_REPOSITORY, useClass: ErrorIssueRepository },
    { provide: ERROR_EVENT_READ_REPOSITORY, useClass: ErrorEventClickHouseRepository },
    { provide: ERROR_EVENT_WRITE_REPOSITORY, useClass: ErrorEventWriteRepository },
    { provide: ERROR_PROJECT_REPOSITORY, useClass: ErrorProjectRepository },
    { provide: ERROR_RELEASE_READ_REPOSITORY, useClass: ErrorReleaseReadRepository },
    { provide: ERROR_ARTIFACT_REPOSITORY, useClass: ErrorArtifactRepository },
    { provide: SENTRY_INTEGRATION_REPOSITORY, useClass: SentryIntegrationRepository },
    JsSymbolicatorService,
    SymbolicateEventService,
    StubAiSummaryAdapter,
    { provide: AI_SUMMARY_PORT, useClass: LlmAiSummaryAdapter },
    IssueAiSummaryService,
    ErrorIngestService,
    ErrorTrackingOtlpTap,
    ...ErrorTrackingHandlers,
  ],
  exports: [ErrorIngestService, ErrorTrackingOtlpTap, ERROR_PROJECT_REPOSITORY],
})
export class ErrorTrackingModule {}
