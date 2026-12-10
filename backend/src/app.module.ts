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
import { ApiKeysModule } from "./modules/api-keys";
import { SsoModule } from "./modules/sso";
import { AlertingModule } from "./modules/alerting";
import { IrmModule } from "./modules/irm";
import { FlareModule } from "./modules/flare/flare.module";
import { DashboardModule } from "./modules/dashboard";
import { NotificationModule } from "./modules/notification/notification.module";
import { RetentionModule } from "./modules/retention/retention.module";
import { SubscriptionModule } from "./modules/subscription/subscription.module";
import { LLMModule } from "./modules/llm";
import { ReportingModule } from "./modules/reporting";
import { CardinalityModule } from "./modules/cardinality/cardinality.module";
import { AIIntelligenceModule } from "./modules/ai-intelligence/ai-intelligence.module";
import { DataMaskingModule } from "./modules/data-masking/data-masking.module";
import { AiObsIngestModule } from "./modules/ai-obs/ai-obs-ingest.module";
import { AiObsReadModule } from "./modules/ai-obs/ai-obs-read.module";
import { AiObsEvalsModule } from "./modules/ai-obs/ai-obs-evals.module";
import { AiObsMetricsModule } from "./modules/ai-obs/ai-obs-metrics.module";
import { AiObsPlaygroundModule } from "./modules/ai-obs/ai-obs-playground.module";
import { AiObsMonitorsModule } from "./modules/ai-obs/ai-obs-monitors.module";
import { RumModule } from "./modules/rum/rum.module";
import { QueryModule } from "./modules/query/query.module";
// Telemetry sub-modules
import { MetricsModule } from "./modules/telemetry/metrics/metrics.module";
import { LogsModule } from "./modules/telemetry/logs/logs.module";
import { TracesModule } from "./modules/telemetry/traces/traces.module";
import { ExemplarsModule } from "./modules/telemetry/exemplars/exemplars.module";
import { CorrelationsModule } from "./modules/telemetry/correlations/correlations.module";
// Monitoring sub-modules
import { DbInventoryModule } from "./modules/monitoring/database/db-inventory/db-inventory.module";
import { DbClickhouseModule } from "./modules/monitoring/database/db-clickhouse/db-clickhouse.module";
import { DbQueryAnalyticsModule } from "./modules/monitoring/database/db-query-analytics/db-query-analytics.module";
import { AgentModule } from "./modules/monitoring/agent/agent.module";
import { KubernetesModule } from "./modules/monitoring/kubernetes/kubernetes.module";
import { KubernetesTopologyModule } from "./modules/monitoring/kubernetes/topology/kubernetes-topology.module";
import { KubernetesTrafficModule } from "./modules/monitoring/kubernetes/traffic/kubernetes-traffic.module";
import { VMModule } from "./modules/monitoring/vm/vm.module";
import { UptimeModule } from "./modules/monitoring/uptime/uptime.module";
import { StatusPageModule } from "./modules/monitoring/status-page/status-page.module";
import { ServiceMapModule } from "./modules/monitoring/service-map/service-map.module";
import { ServiceIntelligenceModule } from "./modules/monitoring/service-intelligence/service-intelligence.module";
import { ErrorTrackingModule } from "./modules/monitoring/error-tracking/error-tracking.module";
import { ErrorTrackingGatewayModule } from "./modules/monitoring/error-tracking-gateway";
import { DeploymentTrackingModule } from "./modules/operations/deployment-tracking/deployment-tracking.module";
import { NetworkMapModule } from "./modules/monitoring/network-map/network-map.module";
import { NetworkInfrastructureModule } from "./modules/monitoring/network/network-infrastructure/network-infrastructure.module";
import { FirewallModule } from "./modules/monitoring/firewall/firewall.module";
import { OtModule } from "./modules/monitoring/ot/ot.module";
import { DbMySQLModule } from "./modules/monitoring/database/db-mysql/db-mysql.module";
import { DbMonitoringModule } from "./modules/monitoring/database/db-postgresql/db-postgresql.module";
import { DbAwsDynamodbModule } from "./modules/monitoring/database/db-aws-dynamodb/db-aws-dynamodb.module";
import { DbAwsRdsAuroraModule } from "./modules/monitoring/database/db-aws-rds-aurora/db-aws-rds-aurora.module";
import { DbAwsRdsMysqlModule } from "./modules/monitoring/database/db-aws-rds-mysql/db-aws-rds-mysql.module";
import { DbAwsRdsPostgresqlModule } from "./modules/monitoring/database/db-aws-rds-postgresql/db-aws-rds-postgresql.module";
import { DbCockroachdbModule } from "./modules/monitoring/database/db-cockroachdb/db-cockroachdb.module";
import { DbMongodbAtlasModule } from "./modules/monitoring/database/db-mongodb-atlas/db-mongodb-atlas.module";
import { DbMongodbCommunityModule } from "./modules/monitoring/database/db-mongodb-community/db-mongodb-community.module";
import { DbMssqlModule } from "./modules/monitoring/database/db-mssql/db-mssql.module";
import { DbSqlite3Module } from "./modules/monitoring/database/db-sqlite3/db-sqlite3.module";
import { DbTimescaledbModule } from "./modules/monitoring/database/db-timescaledb/db-timescaledb.module";
import { CacheRedisModule } from "./modules/monitoring/cache/cache-redis/cache-redis.module";
import { CacheMemcacheModule } from "./modules/monitoring/cache/cache-memcache/cache-memcache.module";
import { CacheValkeyModule } from "./modules/monitoring/cache/cache-valkey/cache-valkey.module";
import { CacheInventoryModule } from "./modules/monitoring/cache/cache-inventory/cache-inventory.module";
import { QueueKafkaModule } from "./modules/monitoring/queue/queueing-kafka/queueing-kafka.module";
import { QueueConfluentKafkaModule } from "./modules/monitoring/queue/queueing-confluent-kafka/queueing-confluent-kafka.module";
import { QueueRabbitmqModule } from "./modules/monitoring/queue/queueing-rabbitmq/queueing-rabbitmq.module";
import { QueueMqttModule } from "./modules/monitoring/queue/queueing-mqtt/queueing-mqtt.module";
import { QueuePubsubModule } from "./modules/monitoring/queue/queueing-pubsub/queueing-pubsub.module";
import { NatsCoreModule } from "./modules/monitoring/queue/nats-core/nats-core.module";
import { NatsJetstreamModule } from "./modules/monitoring/queue/nats-jetstream/nats-jetstream.module";
import { QueueInventoryModule } from "./modules/monitoring/queue/queue-inventory/queue-inventory.module";
import { AuditInterceptor } from "./modules/audit/audit.interceptor";
import { AppController } from "./app.controller";
import { OtlpIngestController } from "./modules/telemetry/infrastructure/otlp-ingest.controller";
import { OtlpIngestionService } from "./modules/telemetry/infrastructure/otlp-ingestion.service";
import { OtlpGrpcController } from "./modules/telemetry/infrastructure/grpc/otlp-grpc.controller";
import { GrpcIngestionAuthGuard } from "./modules/telemetry/infrastructure/grpc/GrpcIngestionAuth.guard";
import { QanIngestController } from "./modules/telemetry/infrastructure/qan-ingest.controller";
import { TfoApiKeyGuard } from "./modules/monitoring/agent/presentation/guards/TfoApiKey.guard";
import { setDefaultOrgId } from "./shared/utils/org-resolver";
import { DefaultDenyGuard } from "./shared/security/default-deny.guard";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: [".env", "../.env"] }),
    // Rate limiting (@nestjs/throttler). Global config; the ThrottlerGuard is
    // applied at the SENSITIVE auth controllers (login / password-reset / MFA /
    // email-verification) rather than as an APP_GUARD — a global guard would
    // break high-volume OTLP/Prometheus ingestion and dashboard polling.
    // THROTTLE_TTL is the window in MILLISECONDS (throttler v6 native unit;
    // matches the existing .env value 60000 = 60s). THROTTLE_LIMIT is the max
    // requests per window. Backward-compatible defaults: 60000ms / 100.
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
    // Core identity & access
    AuthModule,
    IAMModule,
    TenancyModule,
    ApiKeysModule,
    SsoModule,
    AuditModule,
    // Telemetry
    MetricsModule,
    LogsModule,
    TracesModule,
    ExemplarsModule,
    CorrelationsModule,
    QueryModule,
    // Monitoring
    DbInventoryModule,
    DbClickhouseModule,
    DbQueryAnalyticsModule,
    AgentModule,
    KubernetesModule,
KubernetesTopologyModule,
    KubernetesTrafficModule,
    VMModule,
    UptimeModule,
    StatusPageModule,
    ServiceMapModule,
    ServiceIntelligenceModule,
    ErrorTrackingModule,
    ErrorTrackingGatewayModule,
    DeploymentTrackingModule,
    NetworkMapModule,
    NetworkInfrastructureModule,
    FirewallModule,
OtModule,
    DbMySQLModule,
    DbMonitoringModule,
    DbAwsDynamodbModule,
    DbAwsRdsAuroraModule,
    DbAwsRdsMysqlModule,
    DbAwsRdsPostgresqlModule,
    DbCockroachdbModule,
    DbMongodbAtlasModule,
    DbMongodbCommunityModule,
    DbMssqlModule,
    DbSqlite3Module,
    DbTimescaledbModule,
    CacheRedisModule,
    CacheMemcacheModule,
    CacheValkeyModule,
    CacheInventoryModule,
    QueueKafkaModule,
    QueueConfluentKafkaModule,
    QueueRabbitmqModule,
    QueueMqttModule,
    QueuePubsubModule,
    NatsCoreModule,
    NatsJetstreamModule,
    QueueInventoryModule,
    // Platform features
    DataMaskingModule,
    AlertingModule,
    IrmModule,
    FlareModule,
    DashboardModule,
    NotificationModule,
    RetentionModule,
    SubscriptionModule,
    LLMModule,
    ReportingModule,
    CardinalityModule,
    AIIntelligenceModule,
    AiObsIngestModule,
    AiObsReadModule,
    AiObsEvalsModule,
    AiObsMetricsModule,
    AiObsPlaygroundModule,
    AiObsMonitorsModule,
    RumModule,
  ],
  controllers: [
    AppController,
    OtlpIngestController,
    OtlpGrpcController,
    QanIngestController,
  ],
  providers: [
    // Zero trust: a route with no authentication guard and no @Public is denied.
    { provide: APP_GUARD, useClass: DefaultDenyGuard },
    TfoApiKeyGuard,
    OtlpIngestionService,
    GrpcIngestionAuthGuard,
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
