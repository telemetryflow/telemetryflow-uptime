import {
  Controller,
  ForbiddenException,
  Get,
  Param,
  Query,
  Request,
  StreamableFile,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { FeatureGuard } from "@/shared/entitlement/feature.guard";
import { RequiresFeature } from "@/shared/entitlement/requires-feature.decorator";
import { FlareQueryService } from "../../application/services/FlareQueryService";
import { ListFlaresRequestDto } from "../../application/dto";
import { sanitizeFilename } from "../util/sanitizeFilename";
import { toPublicFlare } from "../util/toPublicFlare";

interface AuthenticatedRequest {
  user?: { organizationId?: string };
}

/**
 * Flare read API — JWT + permission guarded AND behind the paid
 * `incident_response` feature (FeatureGuard), org-scoped from the JWT
 * (`req.user.organizationId`). Ingest lives in the separate ingestion-key
 * FlareIngestController. Reads never cross tenants: the service treats another
 * org's flare as not found.
 */
@ApiTags("irm")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, FeatureGuard)
@RequiresFeature("incident_response")
@Controller("irm/flares")
export class FlaresController {
  constructor(private readonly query: FlareQueryService) {}

  private org(req: AuthenticatedRequest): string {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new ForbiddenException("Organization context is required");
    }
    return organizationId;
  }

  @Get()
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "List uploaded flares (org-scoped, paginated)" })
  async list(
    @Request() req: AuthenticatedRequest,
    @Query() dto: ListFlaresRequestDto,
  ): Promise<unknown> {
    const { items, total, page, pageSize } = await this.query.list(
      this.org(req),
      {
        page: dto.page,
        pageSize: dto.pageSize,
        incidentRef: dto.incidentRef,
      },
    );
    return {
      data: items.map(toPublicFlare),
      meta: { total, page, pageSize },
    };
  }

  @Get(":id")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Flare metadata" })
  async getById(
    @Request() req: AuthenticatedRequest,
    @Param("id") id: string,
  ): Promise<unknown> {
    const meta = await this.query.getById(this.org(req), id);
    return { data: toPublicFlare(meta) };
  }

  @Get(":id/download")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Download the flare archive (zip)" })
  async download(
    @Request() req: AuthenticatedRequest,
    @Param("id") id: string,
  ): Promise<StreamableFile> {
    const archive = await this.query.getArchive(this.org(req), id);
    return new StreamableFile(archive.archive, {
      type: "application/zip",
      disposition: `attachment; filename="${sanitizeFilename(archive.filename)}"`,
      length: archive.sizeBytes,
    });
  }
}
