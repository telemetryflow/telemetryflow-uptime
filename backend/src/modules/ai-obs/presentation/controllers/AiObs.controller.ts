import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  GetAiObsOverviewQuery,
  ListLlmTracesQuery,
  GetLlmTraceByIdQuery,
  GetLlmTraceSpansQuery,
} from "../../application/queries/AiObsQueries";
import {
  ListLlmTracesQueryDto,
  AiObsOverviewQueryDto,
} from "../dto/ListLlmTraces.query";
import {
  AiObsOverviewResponse,
  LlmTraceResponse,
  LlmSpanResponse,
} from "../dto/AiObs.response";

const DEFAULT_WINDOW_MS = 24 * 3_600_000;

/**
 * AiObsController — AI-Observability read API (Wave 3), APM-parity UI backend.
 *
 * Route base: `/api/v2/ai-obs` (`v2` comes from the global prefix in main.ts).
 * Guarded by JWT + permissions; every read is org-scoped to the JWT context —
 * `organizationId` is NEVER read from the request body/query/param.
 */
@ApiTags("ai-obs")
@ApiBearerAuth()
@Controller("ai-obs")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiObsController {
  constructor(private readonly queryBus: QueryBus) {}

  private orgId(user: AuthenticatedUser): string {
    // Security: an authenticated token with NO organizationId must be rejected,
    // never silently fall back to the default org — a fallback would read
    // another tenant's AI traces/spans on multi-tenant deployments
    // (AUDIT 2026-09-27, MEDIUM finding). getDefaultOrgId() stays reserved
    // for machine/ingestion paths, not user-facing read APIs.
    if (!user?.organizationId) {
      throw new ForbiddenException(
        "Authenticated user has no organization scope",
      );
    }
    return user.organizationId;
  }

  private window(from?: string, to?: string): { from: Date; to: Date } {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from ? new Date(from) : new Date(toDate.getTime() - DEFAULT_WINDOW_MS);
    return { from: fromDate, to: toDate };
  }

  @Get("overview")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "AI-Obs overview stat metrics",
    description:
      "Trace/span counts, error rate, p95 latency, total tokens/cost and model count for a 4-or-8 stat row.",
  })
  @ApiOkResponse({ type: AiObsOverviewResponse })
  async getOverview(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsOverviewQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsOverviewQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  @Get("traces")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "List AI traces",
    description: "Paginated, org-scoped AI trace list with search/status/model filters.",
  })
  @ApiOkResponse({ type: LlmTraceResponse, isArray: true })
  async listTraces(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListLlmTracesQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const result = await this.queryBus.execute(
      new ListLlmTracesQuery(
        this.orgId(user),
        from,
        to,
        limit,
        offset,
        query.search,
        query.status,
        query.model,
      ),
    );
    const total = result?.total ?? 0;
    return {
      success: true,
      data: result?.items ?? [],
      meta: {
        total,
        page: Math.floor(offset / limit) + 1,
        limit,
      },
    };
  }

  @Get("traces/:traceId")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "Get a single AI trace by id" })
  @ApiParam({ name: "traceId", description: "Trace ID" })
  @ApiOkResponse({ type: LlmTraceResponse })
  async getTrace(
    @CurrentUser() user: AuthenticatedUser,
    @Param("traceId") traceId: string,
    @Query() query: AiObsOverviewQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetLlmTraceByIdQuery(this.orgId(user), traceId, from, to),
    );
    return { success: true, data: data ?? null };
  }

  @Get("traces/:traceId/spans")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "Get all spans for a trace",
    description:
      "Returns every span for the trace so the frontend can build the flamegraph + stack-profile timeseries client-side.",
  })
  @ApiParam({ name: "traceId", description: "Trace ID" })
  @ApiOkResponse({ type: LlmSpanResponse, isArray: true })
  async getTraceSpans(
    @CurrentUser() user: AuthenticatedUser,
    @Param("traceId") traceId: string,
    @Query() query: AiObsOverviewQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetLlmTraceSpansQuery(this.orgId(user), traceId, from, to),
    );
    return { success: true, data: data ?? [] };
  }
}
