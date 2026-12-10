import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  GetCardinalityOverviewQuery,
  ListCardinalityProfilesQuery,
  ListFilterUsageQuery,
  ListCardinalityRecommendationsQuery,
  ListCardinalityChangesQuery,
  GetCardinalityColumnDetailQuery,
} from "../../application/queries/CardinalityQueries";
import {
  ApproveCardinalityRecommendationCommand,
  RejectCardinalityRecommendationCommand,
  ApplyCardinalityChangeCommand,
} from "../../application/commands/CardinalityCommands";
import {
  CardinalityWindowQueryDto,
  CardinalityRecommendationsQueryDto,
  ListCardinalityChangesQueryDto,
  ListProfilesQueryDto,
  ListUsageQueryDto,
} from "../dto/CardinalityQuery.dto";
import {
  CardinalityDecisionDto,
  ApplyCardinalityChangeDto,
} from "../dto/CardinalityDecision.dto";
import {
  CardinalityOverviewResponse,
  CardinalityProfileResponse,
  FilterUsageResponse,
  CardinalityRecommendationResponse,
  CardinalityChangeResponse,
} from "../dto/Cardinality.response";

const DEFAULT_WINDOW_MS = 7 * 24 * 3_600_000;

/**
 * CardinalityController — Cardinality Explorer read API (Wave 3).
 *
 * Route base: `/api/v2/cardinality` (`v2` comes from the global prefix in
 * main.ts). Read-only, JWT + permissions guarded; every read is org-scoped to
 * the JWT context — `organizationId` is NEVER read from the request. Tier-change
 * (write) routes gated by `cardinality:manage` arrive in later waves.
 */
@ApiTags("cardinality")
@ApiBearerAuth()
@Controller("cardinality")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CardinalityController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  private orgId(user: AuthenticatedUser): string {
    // Security: an authenticated token with NO organizationId must be rejected,
    // never silently fall back to the default org — a fallback would read
    // another tenant's cardinality profiles on multi-tenant deployments.
    if (!user?.organizationId) {
      throw new ForbiddenException(
        "Authenticated user has no organization scope",
      );
    }
    return user.organizationId;
  }

  private window(from?: string, to?: string): { from: Date; to: Date } {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from
      ? new Date(from)
      : new Date(toDate.getTime() - DEFAULT_WINDOW_MS);
    return { from: fromDate, to: toDate };
  }

  @Get("overview")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "Cardinality overview stat metrics",
    description:
      "Tracked columns, tables/capabilities tracked, per-tier counts (T1–T5) and the top grower — backs the 8-stat overview row.",
  })
  @ApiOkResponse({ type: CardinalityOverviewResponse })
  async getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CardinalityWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetCardinalityOverviewQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  @Get("profiles")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "List cardinality profiles",
    description:
      "Paginated, org-scoped per-column cardinality profiles (tier, uniq estimate, 7d growth, filter usage) — filterable by collector capability, signal, tier or table.",
  })
  @ApiOkResponse({ type: CardinalityProfileResponse, isArray: true })
  async listProfiles(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListProfilesQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const result = await this.queryBus.execute(
      new ListCardinalityProfilesQuery(
        this.orgId(user),
        from,
        to,
        limit,
        offset,
        query.search,
        query.capability,
        query.signal,
        query.tier,
        query.table,
      ),
    );
    const total = result?.total ?? 0;
    return {
      success: true,
      data: result?.items ?? [],
      meta: { total, page: Math.floor(offset / limit) + 1, limit },
    };
  }

  @Get("usage")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "List filter-usage stats",
    description:
      "Paginated, org-scoped per-column filter-usage stats (filter query count, avg selectivity, p95 scan rows) mined from system.query_log — column statistics only.",
  })
  @ApiOkResponse({ type: FilterUsageResponse, isArray: true })
  async listUsage(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListUsageQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const result = await this.queryBus.execute(
      new ListFilterUsageQuery(
        this.orgId(user),
        from,
        to,
        limit,
        offset,
        query.search,
        query.capability,
        query.signal,
        query.table,
      ),
    );
    const total = result?.total ?? 0;
    return {
      success: true,
      data: result?.items ?? [],
      meta: { total, page: Math.floor(offset / limit) + 1, limit },
    };
  }

  @Get("recommendations")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "List tier recommendations (advisory)",
    description:
      "Deterministic, READ-ONLY tier recommendations derived from cardinality class × filter usage × growth. Nothing is applied in Wave 3.",
  })
  @ApiOkResponse({ type: CardinalityRecommendationResponse, isArray: true })
  async listRecommendations(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: CardinalityRecommendationsQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new ListCardinalityRecommendationsQuery(
        this.orgId(user),
        from,
        to,
        query.capability,
      ),
    );
    return { success: true, data: data ?? [] };
  }

  @Get("recommendations/changes")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "List tier-change decisions (audit log)",
    description:
      "Org-scoped audit history from cardinality_changes — approver, before/after tier, and the cost estimate recorded at decision time. Nothing is auto-applied.",
  })
  @ApiOkResponse({ type: CardinalityChangeResponse, isArray: true })
  async listChanges(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListCardinalityChangesQueryDto,
  ) {
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;
    const result = await this.queryBus.execute(
      new ListCardinalityChangesQuery(
        this.orgId(user),
        query.status,
        limit,
        offset,
      ),
    );
    const total = result?.total ?? 0;
    return {
      success: true,
      data: result?.items ?? [],
      meta: { total, page: Math.floor(offset / limit) + 1, limit },
    };
  }

  @Post("recommendations/approve")
  @RequirePermissions("cardinality:manage")
  @ApiOperation({
    summary: "Approve a tier recommendation (audited, not applied)",
    description:
      "Re-derives the recommendation server-side and records an APPROVED decision in cardinality_changes with the approver + cost estimate. Nothing is applied to ClickHouse (guarded DDL is a later wave).",
  })
  @ApiOkResponse({ type: CardinalityChangeResponse })
  async approveRecommendation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CardinalityDecisionDto,
  ) {
    const { from, to } = this.window(body.from, body.to);
    const data = await this.commandBus.execute(
      new ApproveCardinalityRecommendationCommand(
        this.orgId(user),
        user.userId,
        body.tableName,
        body.columnName,
        from,
        to,
      ),
    );
    return { success: true, data };
  }

  @Post("recommendations/reject")
  @RequirePermissions("cardinality:manage")
  @ApiOperation({
    summary: "Reject a tier recommendation (audited)",
    description:
      "Records a REJECTED decision in cardinality_changes with the decider + the proposed move, so the recommendation is dismissed with an audit trail.",
  })
  @ApiOkResponse({ type: CardinalityChangeResponse })
  async rejectRecommendation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CardinalityDecisionDto,
  ) {
    const { from, to } = this.window(body.from, body.to);
    const data = await this.commandBus.execute(
      new RejectCardinalityRecommendationCommand(
        this.orgId(user),
        user.userId,
        body.tableName,
        body.columnName,
        from,
        to,
      ),
    );
    return { success: true, data };
  }

  @Post("recommendations/apply")
  @RequirePermissions("cardinality:manage")
  @ApiOperation({
    summary: "Apply an approved tier change (guarded DDL executor, Wave 5)",
    description:
      "Runs the guarded ClickHouse DDL executor for an APPROVED, not-yet-applied cardinality_changes row: canary-partition MATERIALIZE INDEX, post-verification, auto-rollback on failure. When the CARDINALITY_DDL_EXECUTOR_ENABLED flag is off (default) or dryRun=true, returns the plan WITHOUT touching ClickHouse. Every outcome is audited (status + applied_at + measured cost_actual).",
  })
  async applyChange(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ApplyCardinalityChangeDto,
  ) {
    const data = await this.commandBus.execute(
      new ApplyCardinalityChangeCommand(
        this.orgId(user),
        user.userId,
        body.changeId,
        body.dryRun === true,
      ),
    );
    return { success: true, data };
  }

  @Get("columns/:table/:column")
  @RequirePermissions("cardinality:read")
  @ApiOperation({
    summary: "Get column cardinality detail",
    description:
      "Latest profile, advisory recommendation, and profile/usage history timelines for one column (detail view).",
  })
  @ApiParam({ name: "table", description: "Signal table name" })
  @ApiParam({ name: "column", description: "Column name" })
  async getColumnDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("table") table: string,
    @Param("column") column: string,
    @Query() query: CardinalityWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetCardinalityColumnDetailQuery(
        this.orgId(user),
        table,
        column,
        from,
        to,
      ),
    );
    if (!data) {
      throw new NotFoundException(
        `No cardinality data for ${table}.${column}`,
      );
    }
    return { success: true, data };
  }
}
