import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller, Get, Post, Param, Query, UseGuards, Logger,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { ListPredictionsQuery } from "../../application/queries/ListPredictions.query";
import { GetPredictionTimelineQuery } from "../../application/queries/GetPredictionTimeline.query";
import { GetHealthScoresQuery } from "../../application/queries/GetHealthScores.query";
import { RunPredictionModelCommand } from "../../application/commands/RunPredictionModel.command";
import { ListPredictionsQueryDto } from "../dto/ListPredictions.query";

@ApiTags("predictions")
@ApiBearerAuth()
@Controller("predictions")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PredictionsController {
  private readonly logger = new Logger(PredictionsController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List predictions', description: 'Returns paginated prediction records filtered by resource type, horizon, and time range.' })
  @RequirePermissions("ai-intelligence:read")
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPredictionsQueryDto,
  ) {
    return this.queryBus.execute(
      new ListPredictionsQuery(
        requireOrgId(user),
        query.page,
        query.pageSize,
        query.resourceType,
        query.horizon,
        query.from ? new Date(query.from) : undefined,
        query.to ? new Date(query.to) : undefined,
      ),
    );
  }

  @Get("timeline")
  @ApiOperation({ summary: 'Get prediction timeline', description: 'Returns time-series prediction values for charting future resource behavior.' })
  @RequirePermissions("ai-intelligence:read")
  async timeline(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPredictionsQueryDto,
  ) {
    return this.queryBus.execute(
      new GetPredictionTimelineQuery(
        requireOrgId(user),
        query.resourceType,
        query.from ? new Date(query.from) : undefined,
        query.to ? new Date(query.to) : undefined,
      ),
    );
  }

  @Get("health-scores")
  @ApiOperation({ summary: 'Get health scores', description: 'Returns predicted health scores for monitored resources, indicating risk of failure.' })
  @RequirePermissions("ai-intelligence:read")
  async healthScores(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPredictionsQueryDto,
  ) {
    return this.queryBus.execute(
      new GetHealthScoresQuery(
        requireOrgId(user),
        query.resourceType,
        query.from ? new Date(query.from) : undefined,
        query.to ? new Date(query.to) : undefined,
      ),
    );
  }

  @Post(":id/summarize")
  @ApiOperation({ summary: 'Summarize prediction', description: 'Triggers a fresh prediction run for a model and returns the summarized result.' })
  @RequirePermissions("ai-intelligence:write")
  async summarize(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.commandBus.execute(new RunPredictionModelCommand(id, requireOrgId(user)));
  }
}
