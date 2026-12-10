import {
  Controller,
  Get,
  Query,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
} from "@nestjs/swagger";
import { QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  GetAiObsTimeseriesQuery,
  GetAiObsModelBreakdownQuery,
  GetAiObsTokenDetailsQuery,
  GetAiObsAnnotationScoresQuery,
  GetAiObsAttributeCardinalityQuery,
  GetAiObsAnomaliesQuery,
} from "../../application/queries/AiObsMetricsQueries";
import {
  AiObsMetricsTimeseriesQueryDto,
  AiObsMetricsWindowQueryDto,
  AiObsMetricsModelsQueryDto,
} from "../dto/AiObsMetrics.query";

const DEFAULT_WINDOW_MS = 24 * 3_600_000;

/**
 * AiObsMetricsController — LLM Metrics Dashboard read API.
 *
 * Route base: `/api/v2/ai-obs/metrics/*` (`v2` from the global prefix in
 * main.ts). Guarded by JWT + `ai-obs:read`; every read is org-scoped to the JWT
 * context — `organizationId` is NEVER read from the request body/query/param.
 *
 * Panels:
 *   - `/metrics/timeseries`             — traffic, latency, cost, tokens, span/tool activity
 *   - `/metrics/models`                 — top models by cost / by tokens
 *   - `/metrics/token-details`          — prompt & completion token detail breakdowns
 *   - `/metrics/annotation-scores`      — span/trace/session annotation + eval scores
 *   - `/metrics/attribute-cardinality`  — LLM-span dimension cost drivers (Cardinality bridge)
 *   - `/metrics/anomalies`              — per-model cost/latency anomaly signal
 */
@ApiTags("ai-obs")
@ApiBearerAuth()
@Controller("ai-obs")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiObsMetricsController {
  constructor(private readonly queryBus: QueryBus) {}

  private orgId(user: AuthenticatedUser): string {
    // A token with no organization scope must be rejected, never fall back to
    // the default org — that would read another tenant's AI metrics.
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

  @Get("metrics/timeseries")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "LLM metrics timeseries",
    description:
      "Bucketed traces, trace-latency percentiles, cost, prompt/completion tokens, and LLM/tool span + error counts.",
  })
  @ApiOkResponse({ description: "Dense per-bucket metric series" })
  async getTimeseries(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsTimeseriesQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsTimeseriesQuery(
        this.orgId(user),
        from,
        to,
        query.intervalSec ?? 3600,
        query.agent,
      ),
    );
    return { success: true, data };
  }

  @Get("metrics/models")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "Top models by cost and by tokens",
    description: "Per-model cost/token/span aggregates, ranked two ways.",
  })
  async getModels(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsModelsQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsModelBreakdownQuery(
        this.orgId(user),
        from,
        to,
        query.limit ?? 10,
      ),
    );
    return { success: true, data };
  }

  @Get("metrics/token-details")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "Prompt and completion token detail breakdowns",
    description:
      "Prompt (cache/audio/uncached) and completion (reasoning/audio/text) token splits.",
  })
  async getTokenDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsTokenDetailsQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  @Get("metrics/annotation-scores")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "Annotation and eval scores",
    description:
      "Average span/trace/session annotation scores by name, plus automated eval scores by evaluator.",
  })
  async getAnnotationScores(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsAnnotationScoresQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  @Get("metrics/attribute-cardinality")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "LLM-span attribute cardinality cost drivers",
    description:
      "Per-dimension cardinality + filter-usage cost signal for llm_spans (AI-Observability ↔ Cardinality integration).",
  })
  async getAttributeCardinality(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsAttributeCardinalityQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  @Get("metrics/anomalies")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "Per-model cost/latency anomaly signal",
    description:
      "Z-score + percentage-change of each model's cost/latency vs the prior equal-length window.",
  })
  async getAnomalies(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: AiObsMetricsWindowQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsAnomaliesQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }
}
