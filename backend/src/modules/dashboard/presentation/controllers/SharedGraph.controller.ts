import { requireOrgId } from "@/shared/utils/org-resolver";
/**
 * SharedGraph private controller — requires JWT.
 * Handles share / unshare / regenerate-token for graph registry entries.
 */
import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Request,
  HttpCode,
  HttpStatus,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { IsOptional, IsISO8601, IsString, IsNotEmpty } from "class-validator";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { SharedGraphService } from "../../application/services/SharedGraph.service";

export class ShareGraphDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  defaultQueries?: object[];

  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

@ApiTags("Graph Sharing")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("graphs/share")
export class SharedGraphController {
  constructor(private readonly sharedGraphService: SharedGraphService) {}

  private getOrg(req: any): string {
    return requireOrgId(req.user);
  }

  /** Get current share state for a graph */
  @Get(":graphId")
  @RequirePermissions("dashboard:read")
  @ApiOperation({ summary: "Get share state for a graph" })
  @ApiParam({ name: "graphId", description: "Registry graph ID (e.g. HOM10005)" })
  @ApiResponse({ status: 200, description: "Share state" })
  async getShare(@Request() req: any, @Param("graphId") graphId: string) {
    return this.sharedGraphService.getShare(graphId, this.getOrg(req));
  }

  /** Enable public sharing and get/create the token */
  @Post(":graphId")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Share a graph publicly" })
  @ApiParam({ name: "graphId", description: "Registry graph ID" })
  @ApiResponse({ status: 201, description: "Graph shared — token returned" })
  async share(
    @Request() req: any,
    @Param("graphId") graphId: string,
    @Body() dto: ShareGraphDto,
  ) {
    return this.sharedGraphService.share({
      organizationId: this.getOrg(req),
      workspaceId: req.user?.workspaceId,
      graphId,
      title: dto.title,
      defaultQueries: dto.defaultQueries ?? [],
      createdBy: req.user?.id || req.user?.sub || "",
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
  }

  /** Disable public access (keeps token for re-enable) */
  @Delete(":graphId")
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Unshare a graph (disable public link)" })
  @ApiParam({ name: "graphId", description: "Registry graph ID" })
  @ApiResponse({ status: 204, description: "Graph unshared" })
  async unshare(@Request() req: any, @Param("graphId") graphId: string) {
    await this.sharedGraphService.unshare(graphId, this.getOrg(req));
  }

  /** Regenerate the public token (old link immediately stops working) */
  @Post(":graphId/regenerate")
  @RequirePermissions("dashboard:write")
  @ApiOperation({ summary: "Regenerate the public share token" })
  @ApiParam({ name: "graphId", description: "Registry graph ID" })
  @ApiResponse({ status: 201, description: "New token generated" })
  async regenerate(@Request() req: any, @Param("graphId") graphId: string) {
    return this.sharedGraphService.regenerateToken(graphId, this.getOrg(req));
  }
}
