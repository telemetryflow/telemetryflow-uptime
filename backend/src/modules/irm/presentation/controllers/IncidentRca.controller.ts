import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Request,
  UseGuards,
  HttpCode,
  HttpStatus,
  Inject,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { RateLimitGuard, RateLimit } from "@/modules/auth/guards/rate-limit.guard";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
} from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { RcaAnalysisService } from "../../application/services/RcaAnalysis.service";
import { PostmortemService } from "../../application/services/Postmortem.service";
import { RcaAnalysisResponseDto, PostmortemResponseDto } from "../../application/dto";

/**
 * Incident RCA / Postmortem read endpoints — moved from the alerting
 * AlertInstances controller into IRM (Wave 4). The @Controller prefix stays
 * "alert-instances" so the public URLs (`alert-instances/:id/rca`, etc.) are
 * unchanged → zero frontend impact. Guards mirror the original (JwtAuthGuard +
 * PermissionsGuard); NOT FeatureGuard-gated, to preserve existing behavior for
 * base-tier orgs (the paid /irm surface remains the FeatureGuard-gated one).
 */
@ApiTags("alert-instances")
@ApiBearerAuth()
@Controller("alert-instances")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class IncidentRcaController {
  constructor(
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IAlertInstanceRepository,
    private readonly rcaAnalysisService: RcaAnalysisService,
    private readonly postmortemService: PostmortemService,
  ) {}

  private async assertOwned(id: string, user: AuthenticatedUser): Promise<void> {
    if (!user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const instance = await this.instanceRepository.findById(id);
    if (!instance || instance.getOrganizationId() !== user.organizationId) {
      throw new NotFoundException("Alert instance not found");
    }
  }

  @Get("rca/analyses")
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "List RCA analyses",
    description:
      "Completed RCA analyses for the organization, newest first, paginated",
  })
  @ApiResponse({ status: 200, description: "RCA analyses list" })
  async listRcaAnalyses(
    @Request() req: { user: AuthenticatedUser },
    @Query() query: { page?: string; pageSize?: string },
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    const page = Math.max(1, parseInt(query.page ?? "1", 10) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(query.pageSize ?? "20", 10) || 20),
    );
    const data = await this.rcaAnalysisService.listCompleted(
      req.user.organizationId,
      { page, pageSize },
    );
    return {
      status: "success",
      data: {
        items: data.items.map((rca) => ({
          id: rca.getId(),
          incidentId: rca.getIncidentId(),
          organizationId: rca.getOrganizationId(),
          status: rca.getStatus(),
          analysisType: rca.getAnalysisType(),
          model: rca.getModel(),
          error: rca.getError(),
          generatedAt: rca.getGeneratedAt(),
          createdAt: rca.getCreatedAt(),
        })),
        total: data.total,
        page,
        pageSize,
      },
    };
  }

  @Get(":id/rca")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Get incident RCA analysis" })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({ status: 200, description: "Latest RCA analysis" })
  async getRca(@Request() req: { user: AuthenticatedUser }, @Param("id") id: string) {
    await this.assertOwned(id, req.user);
    const rca = await this.rcaAnalysisService.getByIncidentId(id);
    return {
      status: "success",
      data: rca ? RcaAnalysisResponseDto.fromDomain(rca) : null,
    };
  }

  @Post(":id/rca/save-chat")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Save chatbox analysis as RCA",
    description:
      "Persist an AI-assistant chat conversation as a manual Root Cause Analysis (RCA) report for this incident. Never overwrites an existing completed analysis.",
  })
  @ApiParam({ name: "id", description: "Alert instance (incident) ID" })
  @ApiResponse({ status: 200, description: "RCA saved" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async saveChatRca(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() body: { content?: string; model?: string },
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }
    if (!body?.content || !body.content.trim()) {
      throw new BadRequestException("content is required");
    }
    await this.assertOwned(id, req.user);
    const rca = await this.rcaAnalysisService.saveChatboxAnalysis(
      id,
      req.user.organizationId,
      req.user.userId,
      body.content,
      body.model,
    );
    return {
      status: "success",
      data: rca
        ? {
            id: rca.getId(),
            incidentId: rca.getIncidentId(),
            status: rca.getStatus(),
            analysisType: rca.getAnalysisType(),
            model: rca.getModel(),
            generatedAt: rca.getGeneratedAt(),
          }
        : null,
    };
  }

  @Post(":id/rca/generate")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, limit: 5 })
  @ApiOperation({ summary: "Generate incident RCA analysis (LLM)" })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({ status: 200, description: "RCA generated (or existing)" })
  async generateRca(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    await this.assertOwned(id, req.user);
    const rca = await this.rcaAnalysisService.generateForIncident(
      id,
      req.user.organizationId as string,
      req.user.userId,
      "manual",
    );
    if (!rca) {
      throw new BadRequestException(
        "RCA generation failed — check that an LLM provider is configured",
      );
    }
    return { status: "success", data: RcaAnalysisResponseDto.fromDomain(rca) };
  }

  @Get(":id/postmortem")
  @RequirePermissions("alert:read")
  @ApiOperation({ summary: "Get incident postmortem" })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({ status: 200, description: "Incident postmortem" })
  async getPostmortem(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    await this.assertOwned(id, req.user);
    const postmortem = await this.postmortemService.getByIncidentId(id);
    return {
      status: "success",
      data: postmortem ? PostmortemResponseDto.fromDomain(postmortem) : null,
    };
  }
}
