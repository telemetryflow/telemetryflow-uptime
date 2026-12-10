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

@ApiTags("DB Monitoring - Aurora Features")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/features")
export class AuroraFeaturesController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'Get enabled Aurora features for a cluster', description: 'Returns feature flags and configuration (Performance Insights, enhanced monitoring, etc.) for the cluster.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Aurora feature flags and configuration' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getFeatures(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    const { GetAuroraFeaturesQuery } = await import("../../application/queries/get-aurora-features.query");
    return this.queryBus.execute(
      new GetAuroraFeaturesQuery(id, this.getOrgId(req)),
    );
  }
}
