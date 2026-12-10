import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Param,
  Request,
  ParseUUIDPipe,
  UseGuards,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";

@ApiTags("DB Monitoring - Aurora Global Database")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/global")
export class AuroraGlobalController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'Get Aurora global database replication status', description: 'Returns global database replication topology and lag across secondary regions.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Global database status' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getGlobalStatus(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    const { GetGlobalDatabaseStatusQuery } = await import("../../application/queries/get-global-database-status.query");
    return this.queryBus.execute(
      new GetGlobalDatabaseStatusQuery(id, this.getOrgId(req)),
    );
  }
}
