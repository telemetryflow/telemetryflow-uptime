import { Controller, UseGuards, Logger } from "@nestjs/common";
import { GrpcMethod } from "@nestjs/microservices";
import { OtlpIngestionService } from "@/modules/telemetry/infrastructure/otlp-ingestion.service";
import {
  GrpcIngestionAuthGuard,
  GrpcAuthenticatedCall,
} from "./GrpcIngestionAuth.guard";

/**
 * OtlpGrpcController
 *
 * Native OTLP/gRPC receiver implementing the standard opentelemetry-proto
 * collector services:
 *   - opentelemetry.proto.collector.trace.v1.TraceService/Export
 *   - opentelemetry.proto.collector.metrics.v1.MetricsService/Export
 *   - opentelemetry.proto.collector.logs.v1.LogsService/Export
 *
 * Transport only: authentication (gRPC metadata → shared IngestionAuthService)
 * is enforced by {@link GrpcIngestionAuthGuard} before any handler runs, and
 * the decoded OTLP request is handed to the SAME {@link OtlpIngestionService}
 * the HTTP OTLP endpoints use. The authenticated organizationId is read from
 * the guard-populated call context (`call.tfoAuth`) — never from the payload.
 *
 * Returns the standard Export*ServiceResponse with an empty partial_success on
 * success (full acceptance).
 */
@Controller()
@UseGuards(GrpcIngestionAuthGuard)
export class OtlpGrpcController {
  private readonly logger = new Logger("OtlpGrpc");

  constructor(private readonly ingestion: OtlpIngestionService) {}

  @GrpcMethod("TraceService", "Export")
  async exportTraces(
    data: any,
    _metadata: unknown,
    call: GrpcAuthenticatedCall,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    const organizationId = this.resolveOrg(call);
    return this.ingestion.ingestTraces(data, "grpc", organizationId);
  }

  @GrpcMethod("MetricsService", "Export")
  async exportMetrics(
    data: any,
    _metadata: unknown,
    call: GrpcAuthenticatedCall,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    const organizationId = this.resolveOrg(call);
    return this.ingestion.ingestMetrics(data, "grpc", organizationId);
  }

  @GrpcMethod("LogsService", "Export")
  async exportLogs(
    data: any,
    _metadata: unknown,
    call: GrpcAuthenticatedCall,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    const organizationId = this.resolveOrg(call);
    return this.ingestion.ingestLogs(data, "grpc", organizationId);
  }

  /**
   * Read the authenticated organizationId stashed by GrpcIngestionAuthGuard.
   * The guard runs before this handler and rejects unauthenticated calls, so
   * `call.tfoAuth` is always present here; the guard is the single source of
   * the org (anti-IDOR — never the request payload).
   */
  private resolveOrg(call: GrpcAuthenticatedCall): string {
    const org = call?.tfoAuth?.organizationId;
    if (!org) {
      // Defensive: should be unreachable because the guard populates tfoAuth.
      this.logger.error(
        "gRPC ingest reached handler without an authenticated org context",
      );
      throw new Error("Unauthenticated gRPC ingest");
    }
    return org;
  }
}
