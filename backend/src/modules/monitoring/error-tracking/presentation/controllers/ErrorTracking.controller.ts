import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { TenantContext } from "@/modules/query/domain/value-objects";

import {
  ListIssuesQuery,
  GetIssueQuery,
  GetIssueEventsQuery,
  GetIssueActivityQuery,
  ListReleasesQuery,
  GetReleaseQuery,
  GetSentryIntegrationQuery,
  ListArtifactsQuery,
  GetIssueAiSummaryQuery,
} from "../../application/queries";
import {
  UpdateIssueCommand,
  MergeIssuesCommand,
  UnmergeIssueCommand,
  AddIssueCommentCommand,
  UpsertSentryIntegrationCommand,
  UploadArtifactCommand,
  GenerateIssueAiSummaryCommand,
} from "../../application/commands";
import {
  ListIssuesRequestDto,
  UpdateIssueRequestDto,
  BulkUpdateIssuesRequestDto,
  MergeIssuesRequestDto,
  UnmergeIssueRequestDto,
  AddIssueCommentRequestDto,
  ListReleasesRequestDto,
  UpsertSentryIntegrationRequestDto,
  UploadArtifactRequestDto,
} from "../../application/dto";

/**
 * Error Tracking Controller — Phase 1 (Native OTel Error Tracking, spec §11.1).
 *
 * The global `/api/v2` prefix is applied in main.ts, so @Controller carries
 * only `errors`. Org-scoped via TenantContext from the JWT (same pattern as the
 * Service Intelligence controller). Write endpoints run as CQRS commands, reads
 * as queries. Read = errors:read, write = errors:write (spec §11.1 / §12.2).
 */
@ApiTags("Error Tracking")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("errors")
export class ErrorTrackingController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  private tenant(req: { user?: { organizationId?: string } }): TenantContext {
    return TenantContext.create({ organizationId: req.user?.organizationId });
  }

  private actorId(req: { user?: { id?: string; userId?: string } }): string | null {
    return req.user?.id ?? req.user?.userId ?? null;
  }

  private workspaceId(
    req: { user?: { organizationId?: string; workspaceId?: string } },
  ): string {
    // ASSUMPTION: TFO is single-org (TDID); the JWT carries organizationId and
    // may not carry a distinct workspaceId. Fall back to the org id so the
    // NOT NULL workspace_id column is always satisfied.
    return req.user?.workspaceId ?? req.user?.organizationId ?? "";
  }

  @Get("issues")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "List issues with state filters + ClickHouse aggregates" })
  @ApiResponse({ status: 200, description: "Issue list + aggregates { data, meta }" })
  async listIssues(
    @Request() req: any,
    @Query() dto: ListIssuesRequestDto,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new ListIssuesQuery(this.tenant(req), {
        projectIds: dto.projectIds,
        state: dto.state,
        level: dto.level,
        assigneeId: dto.assigneeId,
        query: dto.q,
        from: dto.from,
        to: dto.to,
        limit: dto.limit,
        offset: dto.offset,
      }),
    );
  }

  @Get("issues/:id")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "Issue detail + aggregates over a time range" })
  @ApiResponse({ status: 200, description: "Issue detail" })
  async getIssue(
    @Request() req: any,
    @Param("id") id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<unknown> {
    return this.queryBus.execute(new GetIssueQuery(this.tenant(req), id, from, to));
  }

  @Patch("issues/:id")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Change state, assignee, priority, ignore_until*, resolved_in_release" })
  @ApiResponse({ status: 200, description: "Updated issue { id, state }" })
  async updateIssue(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UpdateIssueRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new UpdateIssueCommand(tenant.organizationId, id, this.actorId(req), {
        state: dto.state,
        assigneeId: dto.assigneeId,
        assigneeTeamId: dto.assigneeTeamId,
        priority: dto.priority,
        ignoreUntil: dto.ignoreUntil,
        ignoreUntilCount: dto.ignoreUntilCount,
        resolvedInRelease: dto.resolvedInRelease,
      }),
    );
  }

  @Patch("issues")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Bulk update issues (max 1,000 ids)" })
  @ApiResponse({ status: 200, description: "Per-id results" })
  async bulkUpdateIssues(
    @Request() req: any,
    @Body() dto: BulkUpdateIssuesRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    const actorId = this.actorId(req);
    const results = await Promise.all(
      dto.ids.map((id) =>
        this.commandBus.execute(
          new UpdateIssueCommand(tenant.organizationId, id, actorId, {
            state: dto.changes.state,
            assigneeId: dto.changes.assigneeId,
            assigneeTeamId: dto.changes.assigneeTeamId,
            priority: dto.changes.priority,
            ignoreUntil: dto.changes.ignoreUntil,
            ignoreUntilCount: dto.changes.ignoreUntilCount,
            resolvedInRelease: dto.changes.resolvedInRelease,
          }),
        ),
      ),
    );
    return { data: results };
  }

  @Post("issues/merge")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Merge issues { targetId, sourceIds[] }" })
  @ApiResponse({ status: 201, description: "Merge result" })
  async mergeIssues(
    @Request() req: any,
    @Body() dto: MergeIssuesRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new MergeIssuesCommand(
        tenant.organizationId,
        this.actorId(req),
        dto.targetId,
        dto.sourceIds,
      ),
    );
  }

  @Post("issues/:id/unmerge")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Unmerge { fingerprints[] } off an issue" })
  @ApiResponse({ status: 201, description: "Unmerge result" })
  async unmergeIssue(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: UnmergeIssueRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new UnmergeIssueCommand(
        tenant.organizationId,
        this.actorId(req),
        id,
        dto.fingerprints,
      ),
    );
  }

  @Get("issues/:id/events")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "List events for an issue (cursor via limit/offset)" })
  @ApiResponse({ status: 200, description: "Event list { data, meta }" })
  async listIssueEvents(
    @Request() req: any,
    @Param("id") id: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new GetIssueEventsQuery(
        this.tenant(req),
        id,
        from,
        to,
        limit ? Number(limit) : 50,
        offset ? Number(offset) : 0,
      ),
    );
  }

  @Get("issues/:id/events/:eventId")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "Full event: frames, chain, tags, breadcrumbs, trace link" })
  @ApiResponse({ status: 200, description: "Full event { data }" })
  async getIssueEvent(
    @Request() req: any,
    @Param("id") id: string,
    @Param("eventId") eventId: string,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new GetIssueEventsQuery(this.tenant(req), id, undefined, undefined, 1, 0, eventId),
    );
  }

  @Get("issues/:id/activity")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "Issue activity history" })
  @ApiResponse({ status: 200, description: "Activity list { data }" })
  async getIssueActivity(
    @Request() req: any,
    @Param("id") id: string,
    @Query("limit") limit?: string,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new GetIssueActivityQuery(this.tenant(req), id, limit ? Number(limit) : 100),
    );
  }

  @Post("issues/:id/comments")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Add a comment to an issue" })
  @ApiResponse({ status: 201, description: "Comment added" })
  async addIssueComment(
    @Request() req: any,
    @Param("id") id: string,
    @Body() dto: AddIssueCommentRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new AddIssueCommentCommand(tenant.organizationId, id, this.actorId(req), dto.body),
    );
  }

  // ── Releases (spec §14.2) ──────────────────────────────────────────────────

  @Get("releases")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "List releases with per-release event aggregates + issue counts" })
  @ApiResponse({ status: 200, description: "Release list { data, meta }" })
  async listReleases(
    @Request() req: any,
    @Query() dto: ListReleasesRequestDto,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new ListReleasesQuery(this.tenant(req), {
        projectIds: dto.projectIds,
        from: dto.from,
        to: dto.to,
        limit: dto.limit,
        offset: dto.offset,
      }),
    );
  }

  @Get("releases/:version")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "One release: metadata + aggregates + issue counts" })
  @ApiResponse({ status: 200, description: "Release detail { data, meta }" })
  async getRelease(
    @Request() req: any,
    @Param("version") version: string,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<unknown> {
    return this.queryBus.execute(
      new GetReleaseQuery(this.tenant(req), version, from, to),
    );
  }

  // ── Release artifacts: source maps (spec §14.2) ────────────────────────────

  @Post("releases/:version/artifacts")
  @RequirePermissions("errors:artifacts")
  @ApiOperation({ summary: "Upload a source-map / debug artifact for a release" })
  @ApiResponse({ status: 201, description: "Stored artifact metadata { data }" })
  async uploadArtifact(
    @Request() req: any,
    @Param("version") version: string,
    @Body() dto: UploadArtifactRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new UploadArtifactCommand(tenant.organizationId, version, {
        kind: dto.kind,
        name: dto.name,
        debugId: dto.debugId,
        contentBase64: dto.content,
      }),
    );
  }

  @Get("releases/:version/artifacts")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "List a release's artifact metadata (no body)" })
  @ApiResponse({ status: 200, description: "Artifact list { data }" })
  async listArtifacts(
    @Request() req: any,
    @Param("version") version: string,
  ): Promise<unknown> {
    return this.queryBus.execute(new ListArtifactsQuery(this.tenant(req), version));
  }

  // ── Sentry integration config (spec §14.2) ─────────────────────────────────

  @Get("integrations/sentry")
  @RequirePermissions("errors:admin")
  @ApiOperation({ summary: "Read the Sentry integration config (no secret returned)" })
  @ApiResponse({ status: 200, description: "Integration config { data }" })
  async getSentryIntegration(@Request() req: any): Promise<unknown> {
    return this.queryBus.execute(new GetSentryIntegrationQuery(this.tenant(req)));
  }

  @Put("integrations/sentry")
  @RequirePermissions("errors:admin")
  @ApiOperation({ summary: "Create/update the Sentry integration (auto-generates a secret on create)" })
  @ApiResponse({ status: 200, description: "Integration config { data }" })
  async upsertSentryIntegration(
    @Request() req: any,
    @Body() dto: UpsertSentryIntegrationRequestDto,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new UpsertSentryIntegrationCommand(tenant.organizationId, this.workspaceId(req), {
        sentryOrgSlug: dto.sentryOrgSlug,
        sentryBaseUrl: dto.sentryBaseUrl,
        webhookSecret: dto.webhookSecret,
        projectMap: dto.projectMap,
        enabled: dto.enabled,
      }),
    );
  }

  // ── AI root-cause summary (spec §14.4, Phase 4) ────────────────────────────

  @Get("issues/:id/ai-summary")
  @RequirePermissions("errors:read")
  @ApiOperation({ summary: "AI root-cause summary (cached; generated on first access)" })
  @ApiResponse({ status: 200, description: "{ data: { summary, generated_at, cached } }" })
  async getIssueAiSummary(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<unknown> {
    return this.queryBus.execute(new GetIssueAiSummaryQuery(this.tenant(req), id));
  }

  @Post("issues/:id/ai-summary")
  @RequirePermissions("errors:write")
  @ApiOperation({ summary: "Regenerate the AI root-cause summary for an issue" })
  @ApiResponse({ status: 201, description: "{ data: { summary, generated_at, cached } }" })
  async generateIssueAiSummary(
    @Request() req: any,
    @Param("id") id: string,
  ): Promise<unknown> {
    const tenant = this.tenant(req);
    return this.commandBus.execute(
      new GenerateIssueAiSummaryCommand(tenant.organizationId, id, this.actorId(req)),
    );
  }
}
