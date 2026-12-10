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
import { resolveTrustProxy } from "./shared/security/client-ip";
import { assertProductionSecrets } from "./shared/security/secret-policy";

async function bootstrap() {
  assertProductionSecrets();
  const logger = new Logger("Bootstrap");
  // Disable NestJS built-in body parser so the explicit, bounded parsers below
  // run before any custom middleware.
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

  // JSON body parser — bounded ceiling (monitor/status-page/AI payloads are small).
  app.use(express.json({ limit: "2mb", verify: captureRawBody }));

  // URL-encoded form parser
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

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
  app.enableCors({ origin: corsOriginValue, credentials: true });

  // Swagger/OpenAPI Documentation — never expose the API surface in production
  // unless ops explicitly opts in via SWAGGER_ENABLED=true.
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.SWAGGER_ENABLED === "true"
  ) {
    const config = new DocumentBuilder()
      .setTitle("TelemetryFlow Uptime API")
      .setDescription(
        "TelemetryFlow Uptime — AI-powered Uptime & Status Page platform, REST API v2\n\n" +
          "Covers IAM, Tenancy, Audit, Uptime monitors, Status Pages, Alerts / Alert Rules / Rule Templates, " +
          "Notifications (channels & settings), and the AI Assistant / AI Agents (BYOLLM).\n\n" +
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
      .addTag("tenancy-organizations", "Tenancy organization management")
      .addTag("tenancy-regions", "Tenancy region management")
      .addTag("tenancy-tenants", "Tenancy tenant management")
      .addTag("tenancy-workspaces", "Tenancy workspace management")
      .addTag("audit", "Audit log operations")
      .addTag("uptime", "Uptime monitors, groups and checks")
      .addTag("status-page", "Status pages, incidents and subscribers")
      .addTag("alerting", "Alerts, alert rules and rule templates")
      .addTag("notifications", "Notification channels and settings")
      .addTag("llm", "AI Assistant and AI Agents (BYOLLM)")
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
