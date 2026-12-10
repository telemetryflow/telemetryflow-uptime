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

@ApiTags("DB Monitoring - Aurora Serverless")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/serverless")
export class AuroraServerlessController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get("capacity")
  @ApiOperation({ summary: 'Get Aurora Serverless v2 ACU capacity metrics', description: 'Returns current and historical ACU capacity utilization for a serverless v2 cluster.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'ACU capacity data' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getCapacity(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    const { GetAcuCapacityQuery } = await import("../../application/queries/get-acu-capacity.query");
    return this.queryBus.execute(
      new GetAcuCapacityQuery(id, this.getOrgId(req)),
    );
  }
}
