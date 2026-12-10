import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  BadRequestException,
  NotFoundException,
  Res,
  Header,
} from "@nestjs/common";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from "@nestjs/swagger";
import { JwtAuthGuard } from "../../../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../../../auth/guards/permissions.guard";
import { RequirePermissions } from "../../../auth/decorators/permissions.decorator";
import { AuthenticatedUser } from "../../../auth/interfaces/jwt-payload.interface";
import { Inject, Logger } from "@nestjs/common";
import { RateLimitGuard, RateLimit } from "../../../auth/guards/rate-limit.guard";
import {
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
  AlertSnapshotStatus,
  type AlertInstance,
} from "../../domain";
import {
  ALERT_SNAPSHOT_SERVICE,
  IAlertSnapshotService,
} from "../../infrastructure/services/AlertSnapshotService";
import {
  ListAlertInstancesQueryDto,
  AcknowledgeAlertRequestDto,
  ResolveAlertRequestDto,
  SilenceAlertRequestDto,
} from "../dto";
import {
  AcknowledgeAlertCommand,
  ResolveAlertCommand,
  SilenceAlertCommand,
} from "../../application/commands";
import {
  GetAlertInstanceQuery,
  ListAlertInstancesQuery,
  GetAlertStatsQuery,
} from "../../application/queries";
import type { Response } from "express";

@ApiTags("alert-instances")
@ApiBearerAuth()
@Controller("alert-instances")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AlertInstancesController {
  private readonly logger = new Logger(AlertInstancesController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IAlertInstanceRepository,
    @Inject(ALERT_SNAPSHOT_SERVICE)
    private readonly snapshotService: IAlertSnapshotService,
  ) {}

  @Get()
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "List alert instances",
    description:
      "Get all alert instances for the organization with pagination and filters",
  })
  @ApiResponse({ status: 200, description: "List of alert instances" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async list(
    @Request() req: { user: AuthenticatedUser },
    @Query() queryDto: ListAlertInstancesQueryDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const query = new ListAlertInstancesQuery(
      req.user.organizationId,
      queryDto.page,
      queryDto.pageSize,
      queryDto.status,
      queryDto.severity,
      queryDto.alertRuleId,
      queryDto.startDate ? new Date(queryDto.startDate) : undefined,
      queryDto.endDate ? new Date(queryDto.endDate) : undefined,
      queryDto.graphId,
    );

    const data = await this.queryBus.execute(query);
    return { status: "success", data };
  }

  @Get("stats")
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "Get alert statistics",
    description: "Get alert statistics for the organization",
  })
  @ApiResponse({ status: 200, description: "Alert statistics" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  async getStats(@Request() req: { user: AuthenticatedUser }) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const query = new GetAlertStatsQuery(req.user.organizationId);
    const data = await this.queryBus.execute(query);
    return { status: "success", data };
  }

  @Get(":id")
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "Get alert instance",
    description: "Get alert instance details by ID",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({ status: 200, description: "Alert instance details" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async get(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const query = new GetAlertInstanceQuery(id, req.user.organizationId);
    const data = await this.queryBus.execute(query);
    return { status: "success", data };
  }

  @Post(":id/acknowledge")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Acknowledge alert",
    description:
      "Acknowledge an alert instance to indicate it is being worked on",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiBody({ type: AcknowledgeAlertRequestDto, required: false })
  @ApiResponse({ status: 200, description: "Alert acknowledged" })
  @ApiResponse({
    status: 400,
    description: "Cannot acknowledge resolved alert",
  })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async acknowledge(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() dto?: AcknowledgeAlertRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const command = new AcknowledgeAlertCommand(
      id,
      req.user.organizationId,
      req.user.userId,
      dto?.comment,
    );

    const data = await this.commandBus.execute(command);
    return { status: "success", data };
  }

  @Post(":id/resolve")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Resolve alert",
    description: "Manually resolve an alert instance",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiBody({ type: ResolveAlertRequestDto, required: false })
  @ApiResponse({ status: 200, description: "Alert resolved" })
  @ApiResponse({ status: 400, description: "Alert already resolved" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async resolve(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() dto?: ResolveAlertRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const command = new ResolveAlertCommand(
      id,
      req.user.organizationId,
      req.user.userId,
      dto?.resolution,
    );

    const data = await this.commandBus.execute(command);


    return { status: "success", data };
  }


  @Post(":id/silence")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: "Silence alert",
    description: "Silence an alert instance until a specified time",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiBody({ type: SilenceAlertRequestDto })
  @ApiResponse({ status: 200, description: "Alert silenced" })
  @ApiResponse({ status: 400, description: "Cannot silence resolved alert" })
  @ApiResponse({ status: 401, description: "Unauthorized" })
  @ApiResponse({ status: 403, description: "Access denied" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async silence(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Body() dto: SilenceAlertRequestDto,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const command = new SilenceAlertCommand(
      id,
      req.user.organizationId,
      new Date(dto.until),
      req.user.userId,
      dto.reason,
    );

    const data = await this.commandBus.execute(command);
    return { status: "success", data };
  }

  @Get(":id/snapshot")
  @RequirePermissions("alert:read")
  @ApiOperation({
    summary: "Get alert instance snapshot image",
    description:
      "Returns the alert snapshot SVG (image/svg+xml). Regenerates on demand if the artifact was cleaned by the retention sweeper.",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({
    status: 200,
    description: "Snapshot SVG image",
    content: { "image/svg+xml": {} },
  })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  @Header("Content-Type", "image/svg+xml")
  @Header("Cache-Control", "private, max-age=60")
  @Header("X-Content-Type-Options", "nosniff")
  @Header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'")
  @Header("X-Frame-Options", "DENY")
  async getSnapshot(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const instance = await this.instanceRepository.findById(id);
    if (!instance || instance.getOrganizationId() !== req.user.organizationId) {
      throw new NotFoundException("Alert instance not found");
    }

    // Regenerate lazily if the artifact is cleaned/missing.
    const needsRegen =
      instance.getSnapshotStatus() === AlertSnapshotStatus.CLEANED ||
      !(await this.snapshotService.exists({
        organizationId: instance.getOrganizationId(),
        alertInstanceId: instance.getId(),
      }));

    // Regenerate when missing/cleaned — INCLUDING previously FAILED ones. A
    // FAILED status is usually environmental (e.g. a read-only storage path) and
    // must not permanently block the image; regenerateSnapshot has its own
    // try/catch so a still-failing render degrades to 404, not a request crash.
    if (needsRegen) {
      await this.regenerateSnapshot(instance);
    }

    const content = await this.snapshotService.readContent({
      organizationId: instance.getOrganizationId(),
      alertInstanceId: instance.getId(),
    });

    if (!content) {
      throw new NotFoundException("Snapshot not available");
    }
    res.send(content.svg);
  }

  @Post(":id/snapshot/regenerate")
  @RequirePermissions("alert:write")
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @RateLimit({ windowMs: 60_000, limit: 10 })
  @ApiOperation({
    summary: "Regenerate alert instance snapshot",
    description:
      "Force regeneration of the alert snapshot image artifact (e.g. after cleanup or to refresh the chart).",
  })
  @ApiParam({ name: "id", description: "Alert instance ID" })
  @ApiResponse({ status: 200, description: "Snapshot regenerated" })
  @ApiResponse({ status: 404, description: "Alert instance not found" })
  async regenerateSnapshotEndpoint(
    @Request() req: { user: AuthenticatedUser },
    @Param("id") id: string,
  ) {
    if (!req.user.organizationId) {
      throw new BadRequestException("User must belong to an organization");
    }

    const instance = await this.instanceRepository.findById(id);
    if (!instance || instance.getOrganizationId() !== req.user.organizationId) {
      throw new NotFoundException("Alert instance not found");
    }

    await this.regenerateSnapshot(instance);
    return {
      status: "success",
      data: {
        snapshotUrl: instance.getSnapshotUrl(),
        snapshotStatus: instance.getSnapshotStatus(),
        snapshotGeneratedAt: instance.getSnapshotGeneratedAt(),
      },
    };
  }

  /**
   * Regenerate the snapshot for an instance and persist the updated metadata.
   */
  /**
   * Regenerate the snapshot for an instance and persist the updated metadata.
   * Prefers the stored renderer input (snapshotMetadata) so the reproduced
   * chart is identical to the original even after the SVG file was cleaned up;
   * falls back to building an input from the current instance state when no
   * metadata was captured (legacy rows).
   */
  private async regenerateSnapshot(instance: AlertInstance): Promise<void> {
    try {
      const storedMeta = instance.getSnapshotMetadata();
      const snapshotInput = (storedMeta && isSnapshotInput(storedMeta))
        ? storedMeta
        : {
            title: instance.getTitle(),
            severity: instance.getSeverity(),
            priority: instance.getPriority().toString(),
            caption: instance.getCaption(),
            currentValue: instance.getCurrentValue(),
            threshold: instance.getThreshold(),
            firedAt: instance.getStartsAt().toISOString(),
            // Real context so on-demand regeneration of EXISTING alerts also
            // surfaces status/where-it-fired (not just newly-fired ones).
            status: String(instance.getStatus()),
            labels: instance.getLabels(),
            tags: instance
              .getTags()
              .map((t) => (t.getValue() ? `${t.getKey()}: ${t.getValue()}` : t.getKey()))
              .filter(Boolean),
            impactedResources: instance.getImpactedResources(),
            durationMs: instance.getDuration(),
          };
      const result = await this.snapshotService.regenerate(snapshotInput, {
        organizationId: instance.getOrganizationId(),
        alertInstanceId: instance.getId(),
      });
      // Persist the URL + (re)store the metadata so future reproductions work.
      instance.recordSnapshot(result.url, result.generatedAt, snapshotInput);
      await this.instanceRepository.save(instance);
    } catch (error) {
      // Log the real cause (previously swallowed) — e.g. a non-writable storage
      // path — so a systemic snapshot failure is diagnosable, not silent.
      this.logger.warn(
        `Snapshot regeneration failed for instance ${instance.getId()}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
      instance.markSnapshotFailed();
      await this.instanceRepository.save(instance);
    }
  }
}

/**
 * Narrow guard: confirm a stored metadata blob looks like a renderer input
 * (has the fields the renderer reads). Defends against malformed/legacy JSON.
 */
function isSnapshotInput(
  value: Record<string, unknown>,
): value is Record<string, unknown> & {
  title: string;
  severity: string;
} {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { title?: unknown }).title === "string" &&
    typeof (value as { severity?: unknown }).severity === "string"
  );
}
