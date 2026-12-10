import { requireOrgId } from "@/shared/utils/org-resolver";
import { Controller, Get, Param, Query, Request, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { DeploymentQueryService } from "../../application/services";
import {
  ListDeploymentsRequestDto,
  DeploymentMarkersRequestDto,
} from "../../application/dto";

/**
 * Deployment Tracking read API (guidelines §4). JWT + permission-guarded,
 * org-scoped from the JWT (`req.user.organizationId`). The global `/api/v2`
 * prefix applies, so paths are `/api/v2/deployments…`. Ingest (`POST`) lives in
 * the separate ingestion-key-authenticated DeploymentIngestController.
 */
@ApiTags("Deployment Tracking")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("deployments")
export class DeploymentsController {
  constructor(private readonly query: DeploymentQueryService) {}

  private org(req: { user?: { organizationId?: string } }): string {
    return requireOrgId(req.user);
  }

  @Get()
  @RequirePermissions("deployments:read")
  @ApiOperation({ summary: "List deployments (current state, tenant-scoped)" })
  async list(
    @Request() req: { user?: { organizationId?: string } },
    @Query() dto: ListDeploymentsRequestDto,
  ): Promise<unknown> {
    const limit = dto.limit ?? 50;
    const offset = dto.offset ?? 0;
    const { items, total } = await this.query.list({
      tenantId: this.org(req),
      service: dto.service,
      environment: dto.environment,
      provider: dto.provider,
      status: dto.status,
      limit,
      offset,
    });
    return { data: items, meta: { total, limit, offset } };
  }

  // Declared BEFORE `:id` so `/deployments/markers` is not captured as an id.
  @Get("markers")
  @RequirePermissions("deployments:read")
  @ApiOperation({ summary: "Deploy markers in a time window (chart overlays)" })
  async markers(
    @Request() req: { user?: { organizationId?: string } },
    @Query() dto: DeploymentMarkersRequestDto,
  ): Promise<unknown> {
    const data = await this.query.markers({
      tenantId: this.org(req),
      service: dto.service,
      environment: dto.environment,
      fromTime: dto.from,
      toTime: dto.to,
      limit: dto.limit ?? 500,
    });
    return { data };
  }

  @Get(":id")
  @RequirePermissions("deployments:read")
  @ApiOperation({ summary: "Deployment detail (current state)" })
  async getById(
    @Request() req: { user?: { organizationId?: string } },
    @Param("id") id: string,
  ): Promise<unknown> {
    return { data: await this.query.getById(this.org(req), id) };
  }

  @Get(":id/timeline")
  @RequirePermissions("deployments:read")
  @ApiOperation({ summary: "Deployment status-transition timeline" })
  async timeline(
    @Request() req: { user?: { organizationId?: string } },
    @Param("id") id: string,
  ): Promise<unknown> {
    return { data: await this.query.getTimeline(this.org(req), id) };
  }
}
