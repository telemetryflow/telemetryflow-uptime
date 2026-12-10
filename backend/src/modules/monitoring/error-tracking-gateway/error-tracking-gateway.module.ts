import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { SentryGatewayController } from "./presentation/SentryGateway.controller";
import { ERROR_INGEST_PORT } from "./ingest/IErrorIngestPort";
import { DSN_RESOLVER_PORT } from "./dsn/IDsnResolverPort";
import { DsnResolverAdapter } from "./dsn/DsnResolverAdapter";
import { QUOTA_PORT } from "./ratelimit/IQuotaPort";
import { RedisQuotaAdapter } from "./ratelimit/RedisQuotaAdapter";
import { ErrorTrackingModule } from "../error-tracking/error-tracking.module";
import { ErrorIngestService } from "../error-tracking/ingest/ErrorIngestService";

/**
 * TFO-Sentry Gateway (spec §14.3) — Sentry-compatible ingest.
 *
 * Protocol parsing, DSN auth, rate-limiting AND ingest are now all REAL:
 * - ingest → ErrorIngestService (Gate 1): Sentry-protocol events share the
 *   native grouping + ClickHouse write + event-publish path.
 * - DSN resolver → DsnResolverAdapter (error_projects.sentry_public_key).
 * - quota → RedisQuotaAdapter: per-tenant fixed-window counter on Redis/Valkey,
 *   fail-open (a counter-store outage never blocks ingestion).
 * Gated OFF by default in production (errorTracking.sentryGateway.enabled, per
 * spec §13); StubQuotaAdapter remains as an offline fallback binding.
 */
@Module({
  imports: [ConfigModule, ErrorTrackingModule],
  controllers: [SentryGatewayController],
  providers: [
    { provide: ERROR_INGEST_PORT, useExisting: ErrorIngestService },
    { provide: DSN_RESOLVER_PORT, useClass: DsnResolverAdapter },
    { provide: QUOTA_PORT, useClass: RedisQuotaAdapter },
  ],
})
export class ErrorTrackingGatewayModule {}
