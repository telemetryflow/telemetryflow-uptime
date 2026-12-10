import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Param,
  Query,
  Request,
  ParseUUIDPipe,
  UseGuards,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuroraEventsQueryDto } from "../../application/dto/aurora-global-response.dto";

@ApiTags("DB Monitoring - Aurora Events")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters/:id/events")
export class AuroraEventsController {
  constructor(private readonly queryBus: QueryBus) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'List RDS events for an Aurora cluster', description: 'Returns RDS lifecycle and performance events for the cluster, optionally filtered by time range and event type.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'List of Aurora cluster events' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getEvents(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Query() dto: AuroraEventsQueryDto,
  ) {
    const { GetAuroraEventsQuery } = await import("../../application/queries/get-aurora-events.query");
    const fromTs = dto.from ? new Date(dto.from) : new Date(Date.now() - 86400_000);
    const toTs = dto.to ? new Date(dto.to) : new Date();

    return this.queryBus.execute(
      new GetAuroraEventsQuery(
        this.getOrgId(req),
        id,
        fromTs,
        toTs,
        dto.event_type,
        dto.page ? Number(dto.page) : undefined,
        dto.limit ? Number(dto.limit) : undefined,
      ),
    );
  }
}
