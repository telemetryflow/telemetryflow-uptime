import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ParseUUIDPipe,
  Request,
  BadRequestException,
} from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  ListDeploymentsQuery,
  GetDeploymentQuery,
} from "../../application/queries";
import {
  DeploymentResponseDto,
  DeploymentListResponseDto,
} from "../../application/dto";

@ApiTags("monitoring-kubernetes")
@ApiBearerAuth()
@Controller("monitoring/kubernetes")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DeploymentController {
  constructor(private readonly queryBus: QueryBus) {}

  @Get("clusters/:clusterId/deployments")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Deployments in Cluster" })
  @ApiParam({ name: "clusterId", description: "Cluster ID" })
  @ApiQuery({
    name: "page",
    required: false,
    type: Number,
    description: "Page number",
  })
  @ApiQuery({
    name: "limit",
    required: false,
    type: Number,
    description: "Page size",
  })
  @ApiQuery({
    name: "namespaceId",
    required: false,
    type: String,
    description: "Filter by namespace ID",
  })
  @ApiQuery({
    name: "name",
    required: false,
    type: String,
    description: "Filter by deployment name",
  })
  @ApiQuery({
    name: "status",
    required: false,
    enum: ["healthy", "progressing", "degraded", "failed"],
    description: "Filter by health status",
  })
  @ApiResponse({
    status: 200,
    description: "List of deployments",
    type: DeploymentListResponseDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async listDeployments(
    @Request() req: { user: AuthenticatedUser },
    @Param("clusterId", ParseUUIDPipe) clusterId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("namespaceId") namespaceId?: string,
    @Query("name") name?: string,
    @Query("status") status?: "healthy" | "progressing" | "degraded" | "failed",
  ): Promise<DeploymentListResponseDto> {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const query = new ListDeploymentsQuery(
      clusterId,
      req.user.organizationId,
      page,
      limit,
      namespaceId,
      name,
      status,
    );

    return this.queryBus.execute(query);
  }

  @Get("deployments/:id")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "Get Deployment by ID" })
  @ApiParam({ name: "id", description: "Deployment ID" })
  @ApiResponse({
    status: 200,
    description: "Deployment details",
    type: DeploymentResponseDto,
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  @ApiResponse({ status: 404, description: "Deployment not found" })
  async getDeployment(
    @Request() req: { user: AuthenticatedUser },
    @Param("id", ParseUUIDPipe) id: string,
  ): Promise<DeploymentResponseDto> {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const query = new GetDeploymentQuery(id, req.user.organizationId);
    return this.queryBus.execute(query);
  }

  @Get("namespaces/:namespaceId/deployments")
  @RequirePermissions("monitoring:kubernetes:read")
  @ApiOperation({ summary: "List Deployments in Namespace" })
  @ApiParam({ name: "namespaceId", description: "Namespace ID" })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "limit", required: false, type: Number })
  @ApiQuery({ name: "name", required: false, type: String })
  @ApiQuery({
    name: "status",
    required: false,
    enum: ["healthy", "progressing", "degraded", "failed"],
  })
  @ApiResponse({ status: 200, description: "List of deployments in namespace" })
  async listDeploymentsInNamespace(
    @Request() req: { user: AuthenticatedUser },
    @Param("namespaceId", ParseUUIDPipe) namespaceId: string,
    @Query("page") page: number = 1,
    @Query("limit") limit: number = 50,
    @Query("name") name?: string,
    @Query("status") status?: "healthy" | "progressing" | "degraded" | "failed",
  ): Promise<DeploymentListResponseDto> {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    // For namespace-scoped listing, we need to get the clusterId from the namespace
    // This is a simplified implementation - in production, you'd fetch the namespace first
    const query = new ListDeploymentsQuery(
      "", // Will need cluster context from namespace lookup
      req.user.organizationId,
      page,
      limit,
      namespaceId,
      name,
      status,
    );

    return this.queryBus.execute(query);
  }
}
