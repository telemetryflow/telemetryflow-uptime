import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Req,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { Request } from "express";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { FeatureGuard } from "@/shared/entitlement/feature.guard";
import { RequiresFeature } from "@/shared/entitlement/requires-feature.decorator";
import { IncidentResponseService } from "../../application/services/IncidentResponse.service";
import { IncidentCorrelationService } from "../../application/services/IncidentCorrelation.service";

interface AuthenticatedRequest extends Request {
  user?: { organizationId?: string };
}

/**
 * IRM (Incident Response Management) — paid module.
 *
 * Every route is gated by BOTH the RBAC permission (alert:read/alert:write) AND
 * the paid subscription feature "incident_response" (FeatureGuard). An org
 * without the feature gets 403 from FeatureGuard before any handler runs.
 */
@ApiTags("irm")
@Controller("irm")
@UseGuards(JwtAuthGuard, PermissionsGuard, FeatureGuard)
@RequiresFeature("incident_response")
export class IrmController {
  constructor(
    private readonly incidentResponse: IncidentResponseService,
    private readonly correlation: IncidentCorrelationService,
  ) {}

  private orgId(req: AuthenticatedRequest): string {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new ForbiddenException("Organization context is required");
    }
    return organizationId;
  }

  @Get("status")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "IRM entitlement + status (403 if the plan lacks the IRM feature)" })
  @ApiResponse({ status: 200, description: "IRM is enabled for this organization" })
  @ApiResponse({ status: 403, description: "Plan does not include Incident Response Management" })
  getStatus() {
    return { feature: "incident_response", enabled: true };
  }

  @Get("incidents/summary")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Incident lifecycle summary (counts by status)" })
  async getIncidentSummary(@Req() req: AuthenticatedRequest) {
    return this.incidentResponse.getIncidentSummary(this.orgId(req));
  }

  @Get("incidents")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "List correlated incidents (paginated)" })
  async listIncidents(
    @Req() req: AuthenticatedRequest,
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("status") status?: string,
    @Query("severity") severity?: string,
  ) {
    return this.incidentResponse.listIncidents(this.orgId(req), {
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
      status: status as never,
      severity,
    });
  }

  @Post("incidents/correlate")
  @RequirePermissions("alert:write")
  @ApiOperation({
    summary: "Correlate the org's firing alerts into incidents (pull-based sync)",
  })
  async correlate(@Req() req: AuthenticatedRequest) {
    return this.correlation.correlate(this.orgId(req));
  }

  @Post("incidents/:id/acknowledge")
  @RequirePermissions("alert:write")
  @ApiOperation({ summary: "Acknowledge an incident" })
  async acknowledge(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.incidentResponse.acknowledgeIncident(this.orgId(req), id);
  }

  @Post("incidents/:id/resolve")
  @RequirePermissions("alert:write")
  @ApiOperation({ summary: "Resolve an incident" })
  async resolve(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.incidentResponse.resolveIncident(this.orgId(req), id);
  }
}
