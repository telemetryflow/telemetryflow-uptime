import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  Request,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam, ApiQuery } from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { RegisterAuroraClusterCommand } from "../../application/commands/register-aurora-cluster.command";
import { UpdateAuroraClusterCommand } from "../../application/commands/update-aurora-cluster.command";
import { DeregisterAuroraClusterCommand } from "../../application/commands/deregister-aurora-cluster.command";
import { ListAuroraClustersQuery } from "../../application/queries/list-aurora-clusters.query";
import { GetAuroraClusterQuery } from "../../application/queries/get-aurora-cluster.query";
import { RegisterAuroraClusterDto } from "../../application/dto/register-aurora-cluster.dto";
import { UpdateAuroraClusterDto } from "../../application/dto/update-aurora-cluster.dto";

@ApiTags("DB Monitoring - AWS RDS Aurora")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("db-monitoring/aurora/clusters")
export class AuroraClusterController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private getOrgId(req: any): string {
    return resolveOrganizationId(req);
  }

  @Get()
  @ApiOperation({ summary: 'List Aurora clusters for the organization', description: 'Returns a paginated list of Aurora clusters registered for monitoring, optionally filtered by engine type and status.' })
  @ApiQuery({ name: 'engine_type', required: false, description: 'Filter by engine type (e.g. aurora-mysql, aurora-postgresql)' })
  @ApiQuery({ name: 'status', required: false, description: 'Filter by cluster status' })
  @ApiQuery({ name: 'page', required: false, type: Number, description: 'Page number' })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: 'Page size' })
  @ApiResponse({ status: 200, description: 'List of Aurora clusters' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async listClusters(
    @Request() req: any,
    @Query("engine_type") engineType?: string,
    @Query("status") status?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
  ) {
    return this.queryBus.execute(
      new ListAuroraClustersQuery(
        this.getOrgId(req),
        engineType,
        status,
        page ? Number(page) : undefined,
        limit ? Number(limit) : undefined,
      ),
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new Aurora cluster for monitoring', description: 'Registers an Aurora cluster (including serverless v2 and global databases) so the platform can collect metrics and Performance Insights.' })
  @ApiResponse({ status: 201, description: 'Cluster registered' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:write")
  async registerCluster(@Request() req: any, @Body() dto: RegisterAuroraClusterDto) {
    return this.commandBus.execute(
      new RegisterAuroraClusterCommand(
        // Org is ALWAYS the caller's JWT-derived org — never a client-supplied
        // body value (prevented cross-tenant cluster registration IDOR).
        this.getOrgId(req),
        dto.clusterIdentifier,
        dto.engineType,
        dto.engineVersion,
        dto.awsRegion,
        dto.credentialReference,
        dto.collectionIntervalSeconds,
        dto.performanceInsightsEnabled,
        dto.isServerlessV2,
        dto.minAcu,
        dto.maxAcu,
        dto.isGlobalDatabase,
        dto.workspaceId,
      ),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get an Aurora cluster by ID', description: 'Returns details for a single registered Aurora cluster.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Aurora cluster details' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getCluster(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.queryBus.execute(
      new GetAuroraClusterQuery(id, this.getOrgId(req)),
    );
  }

  @Patch(":id")
  @ApiOperation({ summary: 'Update Aurora cluster configuration', description: 'Updates mutable configuration such as collection interval, Performance Insights toggle, and serverless ACU range.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Cluster updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:write")
  async updateCluster(
    @Request() req: any,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAuroraClusterDto,
  ) {
    return this.commandBus.execute(
      new UpdateAuroraClusterCommand(
        id,
        this.getOrgId(req),
        dto.engineVersion,
        dto.collectionIntervalSeconds,
        dto.performanceInsightsEnabled,
        dto.enhancedMonitoringEnabled,
        dto.minAcu,
        dto.maxAcu,
        dto.deletionProtection,
      ),
    );
  }

  @Delete(":id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Deregister an Aurora cluster from monitoring', description: 'Removes the cluster from monitoring (soft-delete); AWS resources are not modified.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 204, description: 'Cluster deregistered' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:delete")
  async deregisterCluster(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    return this.commandBus.execute(
      new DeregisterAuroraClusterCommand(id, this.getOrgId(req)),
    );
  }

  @Get(":id/topology")
  @ApiOperation({ summary: 'Get Aurora cluster writer/reader topology', description: 'Returns the writer and reader instances that make up the Aurora cluster topology.' })
  @ApiParam({ name: 'id', type: 'string', description: 'Aurora cluster UUID' })
  @ApiResponse({ status: 200, description: 'Cluster topology with writer and reader instances' })
  @ApiResponse({ status: 400, description: 'Invalid UUID' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 404, description: 'Cluster not found' })
  @RequirePermissions("monitoring:db-aws-rds-aurora:read")
  async getTopology(@Request() req: any, @Param("id", ParseUUIDPipe) id: string) {
    const { GetClusterTopologyQuery } = await import("../../application/queries/get-cluster-topology.query");
    return this.queryBus.execute(
      new GetClusterTopologyQuery(id, this.getOrgId(req)),
    );
  }
}
