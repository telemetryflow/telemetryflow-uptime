import { startTracing } from "./otel/tracing";

// Start OpenTelemetry before anything else
startTracing();

import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import * as express from "express";
import * as crypto from "crypto";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { QueueService } from "@/shared/queue/queue.service";
import { QUEUE_NAMES } from "@/shared/queue/interfaces/queue.interface";
import { GrpcOptions } from "@nestjs/microservices";
import {
  isOtlpGrpcEnabled,
  buildOtlpGrpcOptions,
  getOtlpGrpcUrl,
} from "@/modules/telemetry/infrastructure/grpc/otlp-grpc.options";
import { boundedRawBody } from "./shared/security/bounded-raw-body";
import { resolveTrustProxy } from "./shared/security/client-ip";
import { assertProductionSecrets } from "./shared/security/secret-policy";

async function bootstrap() {
  assertProductionSecrets();
  const logger = new Logger("Bootstrap");
  // Disable NestJS built-in body parser — its default limit (100KB) is too
  // small for OTLP batches and runs before any custom middleware.
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });

  // Security headers (Helmet) — MUST be the first middleware so every response
  // (incl. Swagger, errors) is hardened. This backend serves JSON/API + the
  // Swagger UI only; the SPA and its own CSP are served by the viz nginx
  // (config/nginx/conf.d/default.conf), out of backend scope. We pin an
  // explicit, restrictive CSP rather than rely on defaults so the directives
  // are auditable. `style-src` allows inline styles because Swagger UI needs
  // them; scripts stay 'self' only (no inline/eval).
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:"],
          fontSrc: ["'self'", "data:"],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: [],
        },
      },
      // Explicit HSTS (Helmet defaults this on, but pin it): 1 year + subdomains.
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      // Referrer-Policy, X-Content-Type-Options:nosniff and frameguard (DENY)
      // are pinned explicitly rather than left to defaults.
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      frameguard: { action: "deny" },
      noSniff: true,
    }),
  );

  // Permissions-Policy (not covered by Helmet's defaults) — deny powerful
  // features the API never needs. Set on every response.
  app.use((_req: any, res: any, next: any) => {
    res.setHeader(
      "Permissions-Policy",
      "camera=(), microphone=(), geolocation=()",
    );
    next();
  });

  // Capture raw body on req for downstream access (replaces NestJS rawBody: true)
  const captureRawBody = (req: any, _res: any, buf: Buffer) => {
    req.rawBody = buf;
  };

  // Prometheus remote_write raw body reader — MUST run before express.raw() so that
  // body-parser never sees Content-Encoding: snappy (which it cannot decompress).
  // Capped: this runs before authentication.
  app.use("/v2/prometheus/write", boundedRawBody(16 * 1024 * 1024));

  // JSON body parser — 16MB ceiling for large OTLP JSON batches. Sized to a
  // realistic max batch; a larger cap only widens the memory-exhaustion DoS
  // surface for a single unauthenticated-at-parse-time request.
  app.use(express.json({ limit: "16mb", verify: captureRawBody }));

  // Protobuf raw body parser — 16MB ceiling for OTLP protobuf ingestion
  app.use(
    express.raw({
      type: ["application/x-protobuf", "application/protobuf"],
      limit: "16mb",
    }),
  );

  // URL-encoded form parser
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));

  // Enable trust proxy in production for correct IP address detection behind load balancers
  if (process.env.NODE_ENV === "production") {
    app
      .getHttpAdapter()
      .getInstance()
      .set("trust proxy", resolveTrustProxy(process.env.TRUST_PROXY));
    logger.log("Trust proxy enabled for production environment");
  }

  app.setGlobalPrefix("api/v2", {
    exclude: [
      "",
      "health",
      "metrics",
      "version",
      // OTLP ingestion endpoints (community v1 + TFO v2)
      "v1/metrics",
      "v1/traces",
      "v1/logs",
      "v2/metrics",
      "v2/traces",
      "v2/logs",
      // RUM browser ingestion edge (public, unprefixed like other v1 OTLP)
      "v1/rum/traces",
      "v1/rum/metrics",
      // Prometheus remote_write ingestion
      "v2/prometheus/write",
      // BullMQ Board UI
      "admin/queues",
      "admin/queues/*path",
    ],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      // NOTE: kept FALSE. `whitelist: true` already strips unknown properties
      // (blocking mass-assignment). Turning `forbidNonWhitelisted` ON returns 400
      // on ANY extra field — which breaks the whole app, because the frontend's
      // collectorClient appends a `_t` cache-buster query param to every GET
      // ("property _t should not exist" → 400 → no data everywhere). Silent-strip
      // is the correct posture here; if strict rejection is wanted later, the
      // frontend must first stop sending `_t` (and any other extra params).
      forbidNonWhitelisted: false,
      stopAtFirstError: false, // Return all validation errors
    }),
  );
  const corsOrigin = process.env.CORS_ORIGIN || "";
  // SECURITY: avoid the literal Access-Control-Allow-Origin: * header together
  // with credentials:true (browsers reject it). When CORS_ORIGIN=* is set (dev),
  // use origin:true (reflect the requester — safe with credentials). For an
  // explicit allowlist, pass comma-separated origins. Unset → same-origin only.
  // SECURITY (fail-closed): reflecting an arbitrary origin (origin:true) together
  // with credentials:true lets ANY site make authenticated cross-origin requests
  // with the victim's cookies. That is only acceptable in local dev — never in
  // production. Refuse to boot a production process configured with CORS_ORIGIN=*.
  if (process.env.NODE_ENV === "production" && corsOrigin === "*") {
    throw new Error(
      "CORS_ORIGIN='*' is not allowed in production: reflecting any origin with " +
        "credentials:true enables cross-origin credential theft. Set CORS_ORIGIN " +
        "to an explicit comma-separated allowlist of trusted UI origins.",
    );
  }
  let corsOriginValue: boolean | string[] = false;
  if (corsOrigin === "*") {
    corsOriginValue = true; // reflect requester (dev-only; blocked in production above)
  } else if (corsOrigin) {
    corsOriginValue = corsOrigin.split(",").map((o) => o.trim()).filter(Boolean);
  }
  // The browser-facing RUM edge (/v1/rum/*) must accept beacons from ARBITRARY
  // customer origins, which the platform CORS allowlist (CORS_ORIGIN, pinned to
  // the UI) would reject at preflight. RUM owns CORS per app: RumIngestController
  // answers its own OPTIONS preflight and RumIngestionAuthGuard echoes
  // Access-Control-Allow-Origin only for an origin on the app's allowlist. So for
  // /v1/rum/* we let the request fall through untouched (no global ACAO,
  // preflight continues to the controller); every other route keeps the strict
  // allowlist + credentials. A per-request delegate is required because the CORS
  // decision depends on the path.
  app.enableCors((req: { url?: string }, cb) => {
    const url = req.url || "";
    if (url.startsWith("/v1/rum/")) {
      cb(null, { origin: false, preflightContinue: true });
      return;
    }
    cb(null, { origin: corsOriginValue, credentials: true });
  });

  // Swagger/OpenAPI Documentation — never expose the API surface in production
  // unless ops explicitly opts in via SWAGGER_ENABLED=true.
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.SWAGGER_ENABLED === "true"
  ) {
    const config = new DocumentBuilder()
      .setTitle("TelemetryFlow Platform API")
      .setDescription(
        "TelemetryFlow Observability Platform — REST API v2\n\n" +
          "Covers IAM, Telemetry (Metrics/Logs/Traces/Exemplars/Correlations), " +
          "Monitoring (Kubernetes, VM, Uptime, Agent), Alerting, Reporting, " +
          "Retention, Subscription, Status Page, Service Map, Network Map, LLM, Audit, Notifications, API Keys.\n\n" +
          "Seed/demo credentials are NOT published here for security. Obtain them " +
          "from your administrator or the deployment seed configuration.",
      )
      .setVersion("2.6.0")
      .addBearerAuth({
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "Enter JWT token",
      }, 'JWT')
      .addTag("iam-users", "User management operations")
      .addTag("iam-roles", "Role management operations")
      .addTag("iam-permissions", "Permission management operations")
      .addTag("iam-tenants", "Tenant management operations")
      .addTag("iam-organizations", "Organization management operations")
      .addTag("iam-workspaces", "Workspace management operations")
      .addTag("iam-groups", "Group management operations")
      .addTag("iam-regions", "Region management operations")
      .addTag("iam-audit", "Audit log operations")
      .addTag("auth", "Authentication operations")
      .addTag("admin-management", "Admin account management")
      .addTag("auth-email-verification", "Email verification operations")
      .addTag("auth-mfa", "Multi-factor authentication operations")
      .addTag("auth-password", "Password management operations")
      .addTag("organizations", "Organization management (auth context)")
      .addTag("sso", "Single sign-on operations")
      .addTag("api-keys", "API key management")
      .addTag("tenancy-organizations", "Tenancy organization management")
      .addTag("tenancy-regions", "Tenancy region management")
      .addTag("tenancy-tenants", "Tenancy tenant management")
      .addTag("tenancy-workspaces", "Tenancy workspace management")
      .addTag("audit", "Audit log operations")
      .addTag('telemetry/metrics', 'Metrics query and ingestion')
      .addTag('telemetry/logs', 'Logs query and ingestion')
      .addTag('telemetry/traces', 'Traces query and ingestion')
      .addTag('telemetry/exemplars', 'Exemplars')
      .addTag('telemetry/correlations', 'Signal correlations')
      .addTag('telemetry/analysis', 'Cross-signal analysis')
      .addTag('telemetry/status', 'Telemetry pipeline status')
      .addTag('otel/v1', 'OpenTelemetry Protocol endpoints (OTLP)')
      .addTag('qan', 'Query Analytics')
      // ── DB Monitoring — Inventory & Query Analytics ─────────────────────────
      .addTag('DB Monitoring — Inventory', 'Database inventory management')
      .addTag('DB Monitoring — Query Analytics (QAN)', 'Query Analytics (QAN) for databases')
      // ── DB Monitoring — Open-source databases ───────────────────────────────
      .addTag('DB Monitoring - ClickHouse', 'ClickHouse monitoring')
      .addTag('DB Monitoring - MySQL', 'MySQL monitoring')
      .addTag('Database Monitoring - MariaDB', 'MariaDB monitoring')
      .addTag('Database Monitoring - Percona', 'Percona monitoring')
      .addTag('Database Monitoring - PostgreSQL', 'PostgreSQL monitoring')
      .addTag('DB Monitoring - PostgreSQL Agent Ingestion', 'PostgreSQL agent ingestion')
      .addTag('DB Monitoring - MSSQL', 'MS SQL Server monitoring')
      .addTag('DB Monitoring - SQLite3', 'SQLite3 monitoring')
      .addTag('DB Monitoring - CockroachDB', 'CockroachDB monitoring')
      .addTag('DB Monitoring - TimescaleDB', 'TimescaleDB monitoring')
      .addTag('DB Monitoring - MongoDB Community', 'MongoDB Community monitoring')
      .addTag('DB Monitoring - MongoDB Atlas', 'MongoDB Atlas monitoring')
      // ── DB Monitoring — AWS RDS MySQL ───────────────────────────────────────
      .addTag('DB Monitoring - AWS RDS MySQL', 'AWS RDS MySQL monitoring')
      .addTag('DB Monitoring - AWS RDS MySQL Agent', 'AWS RDS MySQL agent')
      // ── DB Monitoring — AWS RDS Aurora ──────────────────────────────────────
      .addTag('DB Monitoring - AWS RDS Aurora', 'AWS RDS Aurora monitoring')
      .addTag('DB Monitoring - AWS RDS Aurora Metrics', 'AWS RDS Aurora metrics')
      .addTag('DB Monitoring - Aurora Events', 'Aurora events')
      .addTag('DB Monitoring - Aurora Features', 'Aurora features')
      .addTag('DB Monitoring - Aurora Global Database', 'Aurora global database')
      .addTag('DB Monitoring - Aurora Ingest', 'Aurora ingest')
      .addTag('DB Monitoring - Aurora Performance Insights', 'Aurora Performance Insights')
      .addTag('DB Monitoring - Aurora Serverless', 'Aurora Serverless')
      // ── DB Monitoring — AWS RDS PostgreSQL ──────────────────────────────────
      .addTag('DB Monitoring - AWS RDS PostgreSQL', 'AWS RDS PostgreSQL monitoring')
      .addTag('DB Monitoring - AWS RDS PostgreSQL Agent Ingestion', 'AWS RDS PostgreSQL agent ingestion')
      // ── DB Monitoring — AWS DynamoDB ────────────────────────────────────────
      .addTag('DB Monitoring - AWS DynamoDB', 'AWS DynamoDB monitoring')
      .addServer("http://localhost:3000", "Development")
      .build();

    const document = SwaggerModule.createDocument(app, config, {
      operationIdFactory: (controllerKey: string, methodKey: string) => methodKey,
    });

    SwaggerModule.setup("api", app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: "alpha",
        operationsSorter: "alpha",
      },
    });
  }

  // ── Native OTLP/gRPC receiver (TLS) ───────────────────────────────────────
  // Standard opentelemetry-proto collector services on OTLP_GRPC_PORT (4317).
  // Gated behind OTLP_GRPC_ENABLED (default true). TLS is required and plaintext
  // is served ONLY with the explicit dev opt-in OTLP_GRPC_INSECURE=true.
  // buildOtlpGrpcOptions returns null (graceful skip, already warned) when the
  // receiver is enabled but has no TLS material and no explicit insecure opt-in,
  // so a gRPC-only misconfig never crash-loops the backend. Non-null = connect.
  const otlpGrpcOptions = isOtlpGrpcEnabled()
    ? buildOtlpGrpcOptions(logger)
    : null;
  if (otlpGrpcOptions) {
    app.connectMicroservice<GrpcOptions>(otlpGrpcOptions, {
      inheritAppConfig: true,
    });
    logger.log(`OTLP gRPC receiver configured on ${getOtlpGrpcUrl()}`);
  } else if (!isOtlpGrpcEnabled()) {
    logger.log("OTLP gRPC receiver disabled (OTLP_GRPC_ENABLED=false)");
  }
  // (enabled-but-skipped case already logged a prominent warning above.)

  // ── BullMQ Board — served at /admin/queues ───────────────────────────────
  // Must run after app.init() so QueueService.onModuleInit() has populated queues.
  await app.init();
  const boardPath = "/admin/queues";
  const boardAdapter = new ExpressAdapter();
  boardAdapter.setBasePath(boardPath);
  const queueService = app.get(QueueService);
  createBullBoard({
    queues: Object.values(QUEUE_NAMES)
      .map((name) => queueService.getQueue(name))
      .filter(Boolean)
      .map((q) => new BullMQAdapter(q as any)),
    serverAdapter: boardAdapter,
  });

  // Gate the Bull Board behind HTTP basic auth (constant-time compare). It is
  // FAIL-CLOSED in EVERY environment: without BULL_BOARD_USER +
  // BULL_BOARD_PASSWORD the board is NOT mounted at all (previously it was
  // served unauthenticated in dev — exposing job payloads + queue controls).
  const boardUser = process.env.BULL_BOARD_USER;
  const boardPass = process.env.BULL_BOARD_PASSWORD;
  const mountBoard = Boolean(boardUser && boardPass);
  if (mountBoard) {
    const safeEqual = (a: string, b: string) => {
      const ab = Buffer.from(a);
      const bb = Buffer.from(b);
      if (ab.length !== bb.length) return false;
      return crypto.timingSafeEqual(ab, bb);
    };
    const authRealm = 'Basic realm="TelemetryFlow Bull Board"';
    app.use(boardPath, (req: any, res: any, next: any) => {
      const header = req.headers.authorization || "";
      const token = header.split(" ")[1];
      try {
        const [u, p] = Buffer.from(token || "", "base64")
          .toString("utf8")
          .split(":");
        // boardUser/boardPass are guaranteed set here (mountBoard === true).
        const userOk = safeEqual(u || "", boardUser as string);
        const passOk = safeEqual(p || "", boardPass as string);
        if (userOk && passOk) {
          return next();
        }
      } catch {
        // fallthrough to 401
      }
      res.setHeader("WWW-Authenticate", authRealm);
      res.statusCode = 401;
      res.end("Unauthorized");
    });
    app.use(boardPath, boardAdapter.getRouter());
  } else {
    // eslint-disable-next-line no-console
    console.warn(
      "[security] Bull Board disabled — set BULL_BOARD_USER and BULL_BOARD_PASSWORD to enable it (fail-closed in all environments).",
    );
  }
  // ─────────────────────────────────────────────────────────────────────────

  // Start all connected microservices (the OTLP gRPC receiver) before the HTTP
  // listener so ingestion transports come up together.
  if (otlpGrpcOptions) {
    await app.startAllMicroservices();
    logger.log(`OTLP gRPC receiver listening on ${getOtlpGrpcUrl()}`);
  }

  const port = process.env.PORT || 3000;
  const host = process.env.HOST || "0.0.0.0";
  await app.listen(port, host);

  logger.log(`Application running on: http://localhost:${port}`);
  logger.log(`Swagger UI: http://localhost:${port}/api`);
  logger.log(
    `OpenTelemetry: ${process.env.OTEL_ENABLED === "true" ? "Enabled" : "Disabled"}`,
  );

  // Graceful shutdown
  process.on("SIGTERM", async () => {
    console.warn("SIGTERM signal received: closing HTTP server");
    await app.close();
  });

  process.on("SIGINT", async () => {
    console.warn("SIGINT signal received: closing HTTP server");
    await app.close();
  });
}

bootstrap().catch((err) => {
  console.error("[Bootstrap] Failed to start application:", err);
  process.exit(1);
});
