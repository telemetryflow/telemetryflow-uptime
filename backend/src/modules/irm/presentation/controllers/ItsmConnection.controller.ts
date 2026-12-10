import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse } from "@nestjs/swagger";
import { Request } from "express";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { FeatureGuard } from "@/shared/entitlement/feature.guard";
import { RequiresFeature } from "@/shared/entitlement/requires-feature.decorator";
import { ItsmConnectionService } from "../../application/services/ItsmConnectionService";
import {
  CreateItsmConnectionRequest,
  UpdateItsmConnectionRequest,
} from "../dto/ItsmConnection.request";

interface AuthenticatedRequest extends Request {
  user?: { organizationId?: string };
}

/**
 * ITSM connector CRUD — paid, entitlement-gated (incident_response) + RBAC.
 * Organization scope is always taken from the JWT, never the request body
 * (mass-assignment guard). Responses are secret-free (credentials/webhook secret
 * are never returned).
 */
@ApiTags("irm-itsm")
@Controller("irm/itsm/connections")
@UseGuards(JwtAuthGuard, PermissionsGuard, FeatureGuard)
@RequiresFeature("incident_response")
export class ItsmConnectionController {
  constructor(private readonly service: ItsmConnectionService) {}

  private orgId(req: AuthenticatedRequest): string {
    const organizationId = req.user?.organizationId;
    if (!organizationId) {
      throw new ForbiddenException("Organization context is required");
    }
    return organizationId;
  }

  @Get()
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "List ITSM connectors for the organization" })
  @ApiResponse({ status: 200, description: "Connectors (secret-free)" })
  async list(@Req() req: AuthenticatedRequest) {
    return this.service.list(this.orgId(req));
  }

  @Get(":id")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Get one ITSM connector" })
  async get(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.service.get(this.orgId(req), id);
  }

  @Post()
  @RequirePermissions("alert:write")
  @ApiOperation({ summary: "Create an ITSM connector (credentials encrypted at rest)" })
  async create(
    @Req() req: AuthenticatedRequest,
    @Body() body: CreateItsmConnectionRequest,
  ) {
    return this.service.create(this.orgId(req), {
      provider: body.provider,
      name: body.name,
      baseUrl: body.baseUrl,
      credentials: body.credentials,
      projectKey: body.projectKey ?? null,
      webhookSecret: body.webhookSecret ?? null,
      enabled: body.enabled,
      syncDirection: body.syncDirection,
      metadata: body.metadata,
    });
  }

  @Patch(":id")
  @RequirePermissions("alert:write")
  @ApiOperation({ summary: "Update an ITSM connector" })
  async update(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: UpdateItsmConnectionRequest,
  ) {
    return this.service.update(this.orgId(req), id, {
      name: body.name,
      baseUrl: body.baseUrl,
      credentials: body.credentials,
      projectKey: body.projectKey,
      webhookSecret: body.webhookSecret,
      enabled: body.enabled,
      syncDirection: body.syncDirection,
      metadata: body.metadata,
    });
  }

  @Delete(":id")
  @RequirePermissions("alert:write")
  @ApiOperation({ summary: "Delete (soft) an ITSM connector" })
  async remove(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    await this.service.remove(this.orgId(req), id);
    return { success: true };
  }
}
