import { Module, NestModule, MiddlewareConsumer, OnApplicationBootstrap, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ThrottlerModule } from "@nestjs/throttler";
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from "@nestjs/core";
import { LoggerModule } from "./logger/logger.module";
import { HttpLoggingInterceptor } from "./logger/http-logging.interceptor";
import { RequestContextMiddleware } from "./logger/middleware/request-context.middleware";
import { HealthModule } from "./health/health.module";
import { CacheModule } from "./shared/cache";
import { SecretsModule } from "./shared/secrets";
import { QueueModule } from "./shared/queue";
import { ClickHouseModule } from "./shared/clickhouse/clickhouse.module";
import { HttpExceptionFilter } from "./shared/filters/http-exception.filter";
import { IAMModule } from "./modules/iam/iam.module";
import { TenancyModule } from "./modules/tenancy";
import { AuditModule } from "./modules/audit/audit.module";
import { AuthModule } from "./modules/auth/auth.module";
import { AlertingModule } from "./modules/alerting";
import { NotificationModule } from "./modules/notification/notification.module";
import { LLMModule } from "./modules/llm";
import { AIIntelligenceModule } from "./modules/ai-intelligence/ai-intelligence.module";
// Monitoring sub-modules
import { UptimeModule } from "./modules/monitoring/uptime/uptime.module";
import { StatusPageModule } from "./modules/monitoring/status-page/status-page.module";
import { AuditInterceptor } from "./modules/audit/audit.interceptor";
import { AppController } from "./app.controller";
import { setDefaultOrgId } from "./shared/utils/org-resolver";
import { DefaultDenyGuard } from "./shared/security/default-deny.guard";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env", "../.env"] }),
    // Rate limiting (@nestjs/throttler). Global config; the ThrottlerGuard is
    // applied at the SENSITIVE auth controllers (login / password-reset / MFA /
    // email-verification) rather than as an APP_GUARD.
    // THROTTLE_TTL is the window in MILLISECONDS; THROTTLE_LIMIT is the max
    // requests per window. Defaults: 60000ms / 100.
    ThrottlerModule.forRootAsync({
      useFactory: () => {
        const ttlMs = parseInt(process.env.THROTTLE_TTL || "60000", 10);
        const limit = parseInt(process.env.THROTTLE_LIMIT || "100", 10);
        return {
          throttlers: [
            {
              ttl: Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : 60000,
              limit: Number.isFinite(limit) && limit > 0 ? limit : 100,
            },
          ],
        };
      },
    }),
    LoggerModule,
    HealthModule,
    // Infrastructure modules
    SecretsModule,
    CacheModule,
    QueueModule,
    ClickHouseModule,
    // Database
    TypeOrmModule.forRoot({
      type: "postgres",
      host: process.env.POSTGRES_HOST,
      port: parseInt(process.env.POSTGRES_PORT, 10),
      username: process.env.POSTGRES_USERNAME,
      password: process.env.POSTGRES_PASSWORD,
      database: process.env.POSTGRES_DB,
      autoLoadEntities: true,
      logging: process.env.DB_LOGGING === "true",
      synchronize: false,
    }),
    // Core: identity, tenancy, audit
    AuthModule,
    IAMModule,
    TenancyModule,
    AuditModule,
    // Uptime & Status Page
    UptimeModule,
    StatusPageModule,
    // Alerts & notifications
    AlertingModule,
    NotificationModule,
    // AI assistant & AI agents (BYOLLM)
    LLMModule,
    AIIntelligenceModule,
  ],
  controllers: [AppController],
  providers: [
    // Zero trust: a route with no authentication guard and no @Public is denied.
    { provide: APP_GUARD, useClass: DefaultDenyGuard },
    {
      provide: APP_INTERCEPTOR,
      useClass: HttpLoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: HttpExceptionFilter,
    },
  ],
})
export class AppModule implements NestModule, OnApplicationBootstrap {
  private readonly logger = new Logger(AppModule.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  /**
   * On startup, resolve and cache the default organization UUID from the database.
   *
   * Priority:
   *   1. DEFAULT_ORGANIZATION_ID env var (if set, valid UUID, AND exists in DB)
   *   2. First org with code "TELEMETRIDATA" in the organizations table
   *   3. First active organization in the table (absolute fallback)
   *
   * This ensures resolveOrganizationId() always has a sensible fallback for
   * agent/service calls that don't carry a JWT (e.g. TFO-Agent ingest endpoints).
   */
  async onApplicationBootstrap(): Promise<void> {
    const envOrgId = process.env.DEFAULT_ORGANIZATION_ID;
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // Validate env var: must be valid UUID AND exist in the organizations table
    if (envOrgId && UUID_RE.test(envOrgId)) {
      try {
        const check = await this.dataSource.query(
          `SELECT organization_id FROM organizations WHERE organization_id = $1 AND is_active = true LIMIT 1`,
          [envOrgId],
        );
        if (check?.length) {
          setDefaultOrgId(envOrgId);
          this.logger.log(`Default org resolved from env: ${envOrgId}`);
          return;
        }
        this.logger.warn(
          `DEFAULT_ORGANIZATION_ID=${envOrgId} is a valid UUID but does not exist in the organizations table — falling back to DB lookup.`,
        );
      } catch (err) {
        this.logger.warn(
          `Failed to validate DEFAULT_ORGANIZATION_ID against DB: ${err.message} — falling back to DB lookup.`,
        );
      }
    }

    try {
      // Try preferred org by code first
      const rows = await this.dataSource.query(
        `SELECT organization_id FROM organizations WHERE code = $1 AND is_active = true LIMIT 1`,
        ["TELEMETRIDATA"],
      );

      if (rows?.length) {
        setDefaultOrgId(rows[0].organization_id);
        this.logger.log(`Default org resolved from DB (TELEMETRIDATA): ${rows[0].organization_id}`);
        return;
      }

      // Absolute fallback: first active org
      const fallback = await this.dataSource.query(
        `SELECT organization_id FROM organizations WHERE is_active = true ORDER BY created_at ASC LIMIT 1`,
      );
      if (fallback?.length) {
        setDefaultOrgId(fallback[0].organization_id);
        this.logger.log(`Default org resolved from DB (first active org): ${fallback[0].organization_id}`);
      } else {
        this.logger.warn("No active organizations found in database — DEFAULT_ORGANIZATION_ID will be empty.");
      }
    } catch (err) {
      this.logger.error("Failed to resolve default organization ID from DB", err);
    }
  }

  configure(consumer: MiddlewareConsumer) {
    // Apply request context middleware to all routes
    consumer.apply(RequestContextMiddleware).forRoutes("*");
  }
}
