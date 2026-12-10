import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Logger,
  Req,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse, ApiSecurity } from "@nestjs/swagger";
import { Request } from "express";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";
import { getDefaultOrgId } from "@/shared/utils/org-resolver";
import { CardinalityBudgetInterceptor } from "@/modules/cardinality/presentation/interceptors/CardinalityBudget.interceptor";
import { OtlpIngestionService } from "./otlp-ingestion.service";

// OTLP protobuf types from @opentelemetry/otlp-transformer generated root
let otlpRoot: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  otlpRoot = require("@opentelemetry/otlp-transformer/build/src/generated/root");
} catch {
  // Protobuf decoding unavailable — JSON-only mode
}

/**
 * OTLP Ingestion Controller (HTTP)
 *
 * Standard OTLP HTTP endpoints for TFO-Collector, TFO-Agent, and any
 * OTLP-compatible source. Supports application/json and application/x-protobuf.
 *
 * This controller owns HTTP transport concerns only — auth (IngestionAuthGuard)
 * and body parsing (protobuf/JSON). The decoded payload is handed to the shared
 * {@link OtlpIngestionService}, which the native gRPC receiver also uses, so
 * the ingestion pipeline is not forked per transport.
 *
 * Routes (excluded from /api/v2 global prefix):
 *   POST /v1/{metrics,traces,logs} — standard OTLP (API-key auth)
 *   POST /v2/{metrics,traces,logs} — TFO v2 authenticated ingestion
 */
@ApiTags("otel/v1")
@ApiSecurity({})
@Controller()
@UseInterceptors(CardinalityBudgetInterceptor)
export class OtlpIngestController {
  private readonly logger = new Logger("OtlpIngest");

  constructor(private readonly ingestion: OtlpIngestionService) {
    if (otlpRoot) {
      this.logger.log("Protobuf OTLP decoding enabled");
    } else {
      this.logger.warn(
        "Protobuf OTLP decoding unavailable — install @opentelemetry/otlp-transformer for protobuf support",
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // v1 Endpoints — standard OTLP path (API-key authenticated)
  //
  // SECURITY (H15): v1 ingest is NOT anonymous. IngestionAuthGuard rejects
  // requests without valid API-key credentials (401) and enforces per-key rate
  // limiting. The `|| getDefaultOrgId()` below is a defensive no-op: the guard
  // always populates req.apiKey on success.
  // ═══════════════════════════════════════════════════════════════════════

  @Post("v1/metrics")
  @UseGuards(IngestionAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest OTLP metrics (v1, API key auth)" })
  @ApiResponse({ status: 200, description: "Metrics accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async ingestV1Metrics(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "metrics");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestMetrics(parsed, "v1", organizationId);
  }

  @Post("v1/traces")
  @UseGuards(IngestionAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest OTLP traces (v1)" })
  @ApiResponse({ status: 200, description: "Traces accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  async ingestV1Traces(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "traces");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestTraces(parsed, "v1", organizationId);
  }

  @Post("v1/logs")
  @UseGuards(IngestionAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Ingest OTLP logs (v1)" })
  @ApiResponse({ status: 200, description: "Logs accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  async ingestV1Logs(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "logs");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestLogs(parsed, "v1", organizationId);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // v2 Endpoints — TFO Platform (API key authenticated via collector)
  // ═══════════════════════════════════════════════════════════════════════

  @Post("v2/metrics")
  @HttpCode(HttpStatus.OK)
  @UseGuards(IngestionAuthGuard)
  @ApiOperation({ summary: "Ingest OTLP metrics (v2, API key auth)" })
  @ApiResponse({ status: 200, description: "Metrics accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async ingestV2Metrics(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "metrics");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestMetrics(parsed, "v2", organizationId);
  }

  @Post("v2/traces")
  @HttpCode(HttpStatus.OK)
  @UseGuards(IngestionAuthGuard)
  @ApiOperation({ summary: "Ingest OTLP traces (v2, API key auth)" })
  @ApiResponse({ status: 200, description: "Traces accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async ingestV2Traces(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "traces");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestTraces(parsed, "v2", organizationId);
  }

  @Post("v2/logs")
  @HttpCode(HttpStatus.OK)
  @UseGuards(IngestionAuthGuard)
  @ApiOperation({ summary: "Ingest OTLP logs (v2, API key auth)" })
  @ApiResponse({ status: 200, description: "Logs accepted" })
  @ApiResponse({ status: 400, description: "Validation error" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  async ingestV2Logs(
    @Body() body: any,
    @Req() req: IngestionAuthenticatedRequest,
  ) {
    const parsed = this.parseBody(body, req, "logs");
    const organizationId = req.apiKey?.organizationId || getDefaultOrgId();
    return this.ingestion.ingestLogs(parsed, "v2", organizationId);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Body Parsing — Protobuf & JSON support (HTTP transport only)
  // ═══════════════════════════════════════════════════════════════════════

  private parseBody(
    body: any,
    req: Request,
    signal: "metrics" | "traces" | "logs",
  ): any {
    const contentType = req.headers["content-type"] || "";
    const isProtobuf =
      contentType.includes("x-protobuf") ||
      contentType.includes("application/protobuf");

    // Protobuf: decode raw buffer to JSON object
    if (isProtobuf) {
      const rawBody = Buffer.isBuffer(body) ? body : (req as any).rawBody;
      if (!rawBody || !Buffer.isBuffer(rawBody)) {
        this.logger.warn(
          `Protobuf request received but no raw body available for ${signal}`,
        );
        return {};
      }

      if (!otlpRoot) {
        this.logger.warn(
          `Protobuf ${signal} received but decoder not available — skipping`,
        );
        return {};
      }

      try {
        return this.decodeProtobuf(rawBody, signal);
      } catch (err) {
        this.logger.error(
          `Failed to decode protobuf ${signal}: ${err.message}`,
        );
        return {};
      }
    }

    // JSON: use parsed body directly (handle both camelCase and snake_case)
    if (body && typeof body === "object" && Object.keys(body).length > 0) {
      return body;
    }

    // Fallback: try parsing rawBody as JSON
    const rawBody = (req as any).rawBody;
    if (rawBody && Buffer.isBuffer(rawBody)) {
      try {
        return JSON.parse(rawBody.toString("utf-8"));
      } catch {
        // Not JSON either
      }
    }

    return body || {};
  }

  private decodeProtobuf(
    buffer: Buffer,
    signal: "metrics" | "traces" | "logs",
  ): any {
    const proto = otlpRoot.opentelemetry.proto.collector;

    let requestType: any;
    switch (signal) {
      case "metrics":
        requestType = proto.metrics.v1.ExportMetricsServiceRequest;
        break;
      case "traces":
        requestType = proto.trace.v1.ExportTraceServiceRequest;
        break;
      case "logs":
        requestType = proto.logs.v1.ExportLogsServiceRequest;
        break;
    }

    const decoded = requestType.decode(buffer);
    return requestType.toObject(decoded, {
      longs: String,
      enums: Number,
      defaults: true,
      arrays: true,
    });
  }
}
