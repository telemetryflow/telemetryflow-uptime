import { Controller, Get, Param, Query, Request, UseGuards } from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiParam, ApiBearerAuth } from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { AuditService } from "../../../audit/audit.service";
import { requireOrgId } from "../../../../shared/utils/org-resolver";
import { RoleHierarchy } from "../../domain/services/RoleHierarchy";

// SECURITY / tenant isolation:
// This controller shares the `@Controller("audit")` route prefix with the audit
// module's AuditController (a pre-existing collision), so it must be scoped the
// same way: the organization comes from the JWT and is mandatory, and rows with
// no organization are visible to platform roles only.

/** Rows with no organization belong to the platform, not to any tenant. */
function seesSystemRows(req: { user?: { roles?: string[] } }): boolean {
  return RoleHierarchy.isPlatformLevel(
    RoleHierarchy.maxLevel(req.user?.roles ?? []),
  );
}

@ApiTags("iam-audit")
@ApiBearerAuth('JWT')
@Controller("audit")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AuditLogController {
  constructor(private readonly auditService: AuditService) {}

  @Get("logs")
  @RequirePermissions("audit:read")
  @ApiOperation({ summary: "List audit logs" })
  @ApiQuery({ name: "limit", required: false, type: Number, description: "Max records to return" })
  @ApiQuery({ name: "offset", required: false, type: Number, description: "Records to skip" })
  @ApiQuery({ name: "userId", required: false, description: "Filter by user ID" })
  @ApiQuery({ name: "action", required: false, description: "Filter by action" })
  @ApiResponse({ status: 200, description: "List of audit logs" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async list(
    @Request() req: any,
    @Query("limit") limit?: number,
    @Query("offset") offset?: number,
    @Query("userId") userId?: string,
    @Query("action") action?: string,
  ) {
    return this.auditService.query({
      organizationId: requireOrgId(req.user),
      includeSystemRows: seesSystemRows(req),
      limit: limit || 50,
      offset: offset || 0,
      userId,
      action,
    });
  }

  @Get("logs/:id")
  @RequirePermissions("audit:read")
  @ApiOperation({ summary: "Get audit log by ID" })
  @ApiParam({ name: "id", description: "Audit log ID" })
  @ApiResponse({ status: 200, description: "Audit log entry" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  @ApiResponse({ status: 404, description: "Audit log not found" })
  async get(@Request() req: any, @Param("id") id: string) {
    // Org-scoped lookup: a cross-org id resolves to not-found.
    return this.auditService.getById(
      id,
      requireOrgId(req.user),
      seesSystemRows(req),
    );
  }

  @Get("count")
  @RequirePermissions("audit:read")
  @ApiOperation({ summary: "Get total audit log count" })
  @ApiResponse({ status: 200, description: "Audit log count" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async count(@Request() req: any) {
    // countFiltered scopes to the caller's org (count() is global — unsafe here).
    return this.auditService.countFiltered({
      organizationId: requireOrgId(req.user),
      includeSystemRows: seesSystemRows(req),
    });
  }

  @Get("statistics")
  @RequirePermissions("audit:read")
  @ApiOperation({ summary: "Get audit log statistics" })
  @ApiResponse({ status: 200, description: "Audit statistics" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async statistics(@Request() req: any) {
    return this.auditService.getStatistics({
      organizationId: requireOrgId(req.user),
      includeSystemRows: seesSystemRows(req),
    });
  }

  @Get("export")
  @RequirePermissions("audit:read")
  @ApiOperation({ summary: "Export audit logs" })
  @ApiQuery({ name: "format", required: false, enum: ["json", "csv"], description: "Export format" })
  @ApiResponse({ status: 200, description: "Exported audit logs file" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Forbidden" })
  async export(@Request() req: any, @Query("format") format: string) {
    return this.auditService.export(
      format,
      requireOrgId(req.user),
      seesSystemRows(req),
    );
  }
}
