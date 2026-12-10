import {
  Body,
  Controller,
  Post,
  Req,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";
import {
  FlareIngestService,
  UploadedFlareFile,
} from "../../application/services/FlareIngestService";
import { UploadFlareRequestDto } from "../../application/dto";
import { MAX_FLARE_BYTES } from "../../domain/constants";
import { FlareUploadExceptionFilter } from "../filters/FlareUpload.exception-filter";
import { FlareRateLimitGuard } from "../../guards/FlareRateLimit.guard";

/**
 * Flare ingest (`POST /api/v2/irm/flares`) — the agent-facing diagnostic-bundle
 * intake. Authenticated by an **ingestion key** (not a JWT); the tenant is
 * resolved from `req.apiKey.organizationId`, never the body. Mirrors
 * DeploymentIngestController: a separate controller with its own guard.
 *
 * multer is bounded (`fileSize`, `files: 1`) so an oversized/extra part is
 * rejected before it is fully buffered; FlareUploadExceptionFilter maps those
 * multer errors to 413/400.
 *
 * FlareRateLimitGuard runs AFTER IngestionAuthGuard (so the org is known) but
 * BEFORE the multipart interceptor, so an over-limit request is refused (429)
 * before multer buffers a single byte of the archive into memory.
 */
@ApiTags("irm")
@UseGuards(IngestionAuthGuard, FlareRateLimitGuard)
@Controller("irm/flares")
export class FlareIngestController {
  constructor(private readonly ingest: FlareIngestService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor("flare", {
      limits: { fileSize: MAX_FLARE_BYTES, files: 1 },
    }),
  )
  @UseFilters(FlareUploadExceptionFilter)
  @ApiConsumes("multipart/form-data")
  @ApiOperation({
    summary: "Upload a redacted diagnostic flare (ingestion-key authenticated)",
  })
  async upload(
    @Req() req: IngestionAuthenticatedRequest,
    @UploadedFile() file: UploadedFlareFile,
    @Body() dto: UploadFlareRequestDto,
  ): Promise<{ data: Record<string, unknown> }> {
    const result = await this.ingest.ingest({
      organizationId: req.apiKey.organizationId,
      agentKeyId: req.apiKey.id,
      file,
      sha256: dto.sha256,
      hostname: dto.hostname,
      incident: dto.incident ?? null,
    });

    return {
      data: {
        reference_id: result.id,
        id: result.id,
        incident_ref: result.incidentRef,
        incident_id: result.incidentId,
        bytes: result.sizeBytes,
        sha256: result.sha256,
        hostname: result.hostname,
        status: result.status,
        received_at: result.createdAt.toISOString(),
        deduplicated: !result.created,
      },
    };
  }
}
