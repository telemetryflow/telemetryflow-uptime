import { Body, Controller, Post, Req, UseGuards } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { createHash, randomUUID } from "crypto";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";
import { RecordDeploymentService } from "../../application/services";
import { RecordDeploymentRequestDto } from "../../application/dto";
import { CanonicalDeploymentEvent } from "../../domain/types";
import { isTerminal } from "../../domain/DeploymentStatus";
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";

/**
 * Per-organization cap on deployment ingest: 60 events per minute. The
 * IngestionAuthGuard already enforces the API key's own (OTLP-scale) rate limit,
 * but deployment events are low-volume; this tighter dedicated limit prevents a
 * leaked/abused key from flooding the deployment event log (PostgreSQL +
 * ClickHouse).
 */
const DEPLOYMENT_INGEST_LIMIT = 60;
const DEPLOYMENT_INGEST_WINDOW_MS = 60_000;

/**
 * Deployment ingest (guidelines §3.1) — the universal `tfo-cli deploy` / REST
 * path. Authenticated by an **ingestion key** (same system as OTLP telemetry),
 * NOT a JWT: the tenant is resolved from `req.apiKey.organizationId`, never the
 * body. The global `/api/v2` prefix applies, so the path is `/api/v2/deployments`.
 *
 * Kept separate from the JWT read controller because it uses a different guard
 * (mirrors how the Sentry gateway is separate from the Error-Tracking controller).
 */
@ApiTags("Deployment Tracking")
@UseGuards(IngestionAuthGuard)
@Controller("deployments")
export class DeploymentIngestController {
  constructor(
    private readonly recorder: RecordDeploymentService,
    private readonly rateLimiter: RateLimiterService,
  ) {}

  private sha256(value: string): string {
    return createHash("sha256").update(value).digest("hex");
  }

  @Post()
  @ApiOperation({ summary: "Record a deployment (ingestion-key authenticated)" })
  async record(
    @Req() req: IngestionAuthenticatedRequest,
    @Body() dto: RecordDeploymentRequestDto,
  ): Promise<{ data: Record<string, unknown> }> {
    const org = req.apiKey.organizationId;

    // Dedicated per-org throttle on deployment ingest (tighter than the API key's
    // OTLP-scale guard limit) to bound deployment-log growth from an abused key.
    await this.rateLimiter.checkRateLimit(
      `deployment-ingest:${org}`,
      DEPLOYMENT_INGEST_LIMIT,
      DEPLOYMENT_INGEST_WINDOW_MS,
    );
    const status = dto.status ?? "success";
    const finishedAt =
      dto.finishedAt ?? (isTerminal(status) ? new Date().toISOString() : null);

    const event: CanonicalDeploymentEvent = {
      tenantId: org,
      workspaceId: org,
      // Phase 1 (single-org TDID): project == tenant. A dedicated
      // deployment-project mapping is a later-phase follow-up.
      projectId: org,
      provider: dto.provider ?? "cli",
      externalId: dto.externalId?.trim() || randomUUID(),
      service: dto.service,
      version: dto.version,
      environment: dto.environment ?? "production",
      status,
      commitSha: dto.commitSha ?? null,
      commitRef: dto.commitRef ?? null,
      actorHash: dto.actor ? this.sha256(dto.actor) : null,
      url: dto.url ?? null,
      startedAt: dto.startedAt ?? null,
      finishedAt,
      metadata: dto.metadata ?? {},
    };

    const result = await this.recorder.record(event);
    return {
      data: {
        deployment_id: result.deploymentId,
        created: result.created,
        status: result.status,
        status_changed: result.statusChanged,
      },
    };
  }
}
