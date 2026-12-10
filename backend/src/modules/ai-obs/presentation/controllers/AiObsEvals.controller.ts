import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  ForbiddenException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  CreateDatasetCommand,
  AddDatasetExampleCommand,
  CreateEvaluationCommand,
  RunEvaluationCommand,
  CreateAnnotationCommand,
  UpdateAnnotationCommand,
} from "../../application/commands/AiObsEvalCommands";
import {
  ListDatasetsQuery,
  GetDatasetQuery,
  ListEvaluationsQuery,
  GetEvaluationQuery,
  ListEvalResultsQuery,
  GetEvalScoreDistributionQuery,
  ListAnnotationsQuery,
} from "../../application/queries/AiObsEvalQueries";
import {
  CreateDatasetDto,
  AddDatasetExampleDto,
  CreateEvaluationDto,
  RunEvaluationDto,
  CreateAnnotationDto,
  UpdateAnnotationDto,
  ListPageQueryDto,
  ListAnnotationsQueryDto,
  ScoreDistributionQueryDto,
} from "../dto/AiObsEval.dto";

const DEFAULT_WINDOW_MS = 30 * 24 * 3_600_000;

/**
 * AiObsEvalsController — AI-Observability Evals & Datasets API (Wave 5).
 *
 * Route base `/api/v2/ai-obs` (`v2` from the global prefix). Reads require
 * `ai-obs:read`; writes/runs/annotations require `ai-obs:write`
 * (Developer/Administrator+). Every operation is org-scoped to the JWT
 * context — `organizationId` is NEVER read from the body/query/param.
 */
@ApiTags("ai-obs")
@ApiBearerAuth()
@Controller("ai-obs")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiObsEvalsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  private orgId(user: AuthenticatedUser): string {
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

  // ── Datasets ─────────────────────────────────────────────────────────────────
  @Get("datasets")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "List datasets (org-scoped)" })
  async listDatasets(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: ListPageQueryDto,
  ) {
    const result = await this.queryBus.execute(
      new ListDatasetsQuery(this.orgId(user), q.limit ?? 50, q.offset ?? 0, q.search),
    );
    return {
      success: true,
      data: result.items,
      meta: { total: result.total, limit: q.limit ?? 50, offset: q.offset ?? 0 },
    };
  }

  @Post("datasets")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Create a dataset" })
  async createDataset(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateDatasetDto,
  ) {
    const data = await this.commandBus.execute(
      new CreateDatasetCommand(
        this.orgId(user),
        user.userId,
        dto.name,
        dto.slug ?? "",
        dto.description,
        dto.source,
        dto.metadata,
      ),
    );
    return { success: true, data };
  }

  @Get("datasets/:datasetId")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "Get a dataset with a page of its examples" })
  @ApiParam({ name: "datasetId" })
  async getDataset(
    @CurrentUser() user: AuthenticatedUser,
    @Param("datasetId") datasetId: string,
    @Query() q: ListPageQueryDto,
  ) {
    const data = await this.queryBus.execute(
      new GetDatasetQuery(this.orgId(user), datasetId, q.limit ?? 50, q.offset ?? 0),
    );
    return { success: true, data: data ?? null };
  }

  @Post("datasets/:datasetId/examples")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Add an example to a dataset" })
  @ApiParam({ name: "datasetId" })
  async addExample(
    @CurrentUser() user: AuthenticatedUser,
    @Param("datasetId") datasetId: string,
    @Body() dto: AddDatasetExampleDto,
  ) {
    const data = await this.commandBus.execute(
      new AddDatasetExampleCommand(
        this.orgId(user),
        datasetId,
        dto.input,
        dto.expectedOutput ?? null,
        dto.sourceTraceId ?? null,
        dto.sourceSpanId ?? null,
        dto.metadata,
      ),
    );
    return { success: true, data };
  }

  // ── Evaluations ──────────────────────────────────────────────────────────────
  @Get("evaluations")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "List evaluations (org-scoped)" })
  async listEvaluations(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: ListPageQueryDto,
  ) {
    const result = await this.queryBus.execute(
      new ListEvaluationsQuery(this.orgId(user), q.limit ?? 50, q.offset ?? 0, q.search),
    );
    return {
      success: true,
      data: result.items,
      meta: { total: result.total, limit: q.limit ?? 50, offset: q.offset ?? 0 },
    };
  }

  @Post("evaluations")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Create an evaluation (LLM-as-a-Judge / code / human)" })
  async createEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateEvaluationDto,
  ) {
    const data = await this.commandBus.execute(
      new CreateEvaluationCommand(
        this.orgId(user),
        user.userId,
        dto.name,
        dto.evaluatorName,
        dto.evaluatorType,
        dto.datasetId ?? null,
        dto.config,
        dto.judgePrompt ?? null,
      ),
    );
    return { success: true, data };
  }

  @Get("evaluations/:evaluationId")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "Get an evaluation by id" })
  @ApiParam({ name: "evaluationId" })
  async getEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Param("evaluationId") evaluationId: string,
  ) {
    const data = await this.queryBus.execute(
      new GetEvaluationQuery(this.orgId(user), evaluationId),
    );
    return { success: true, data: data ?? null };
  }

  @Post("evaluations/:evaluationId/run")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({
    summary: "Run an LLM-as-a-Judge evaluation over its dataset",
    description:
      "Judges each dataset example with the org's BYOLLM provider, streams per-example scores to ClickHouse, and persists an aggregate eval_result.",
  })
  @ApiParam({ name: "evaluationId" })
  async runEvaluation(
    @CurrentUser() user: AuthenticatedUser,
    @Param("evaluationId") evaluationId: string,
    @Body() dto: RunEvaluationDto,
  ) {
    const data = await this.commandBus.execute(
      new RunEvaluationCommand(
        this.orgId(user),
        user.userId,
        evaluationId,
        dto.runLabel ?? null,
        dto.providerId ?? null,
        dto.passThreshold,
        dto.limit,
      ),
    );
    return { success: true, data };
  }

  @Get("evaluations/:evaluationId/results")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "List eval-result runs for an evaluation" })
  @ApiParam({ name: "evaluationId" })
  async listResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param("evaluationId") evaluationId: string,
    @Query() q: ListPageQueryDto,
  ) {
    const result = await this.queryBus.execute(
      new ListEvalResultsQuery(
        this.orgId(user),
        evaluationId,
        q.limit ?? 50,
        q.offset ?? 0,
      ),
    );
    return {
      success: true,
      data: result.items,
      meta: { total: result.total, limit: q.limit ?? 50, offset: q.offset ?? 0 },
    };
  }

  @Get("evaluations/:evaluationId/score-distribution")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "Score distribution + aggregates for the eval dashboard" })
  @ApiParam({ name: "evaluationId" })
  async scoreDistribution(
    @CurrentUser() user: AuthenticatedUser,
    @Param("evaluationId") evaluationId: string,
    @Query() q: ScoreDistributionQueryDto,
  ) {
    const { from, to } = this.window(q.from, q.to);
    const data = await this.queryBus.execute(
      new GetEvalScoreDistributionQuery(
        this.orgId(user),
        evaluationId,
        from,
        to,
      ),
    );
    return { success: true, data };
  }

  // ── Annotation queue ─────────────────────────────────────────────────────────
  @Get("annotations")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "List the annotation queue (org-scoped)" })
  async listAnnotations(
    @CurrentUser() user: AuthenticatedUser,
    @Query() q: ListAnnotationsQueryDto,
  ) {
    const result = await this.queryBus.execute(
      new ListAnnotationsQuery(
        this.orgId(user),
        q.limit ?? 50,
        q.offset ?? 0,
        q.status,
      ),
    );
    return {
      success: true,
      data: result.items,
      meta: { total: result.total, limit: q.limit ?? 50, offset: q.offset ?? 0 },
    };
  }

  @Post("annotations")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Add a human annotation (ground-truth label)" })
  async createAnnotation(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAnnotationDto,
  ) {
    const data = await this.commandBus.execute(
      new CreateAnnotationCommand(
        this.orgId(user),
        user.userId,
        dto.targetType ?? "trace",
        dto.traceId ?? null,
        dto.spanId ?? null,
        dto.exampleId ?? null,
        dto.evaluationId ?? null,
        dto.label ?? null,
        dto.score ?? null,
        dto.passed ?? null,
        dto.note ?? null,
      ),
    );
    return { success: true, data };
  }

  @Patch("annotations/:annotationId")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Update / resolve an annotation" })
  @ApiParam({ name: "annotationId" })
  async updateAnnotation(
    @CurrentUser() user: AuthenticatedUser,
    @Param("annotationId") annotationId: string,
    @Body() dto: UpdateAnnotationDto,
  ) {
    const data = await this.commandBus.execute(
      new UpdateAnnotationCommand(
        this.orgId(user),
        annotationId,
        dto.label,
        dto.score,
        dto.passed,
        dto.note,
        dto.status,
      ),
    );
    return { success: true, data };
  }
}
