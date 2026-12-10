import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query,
  HttpCode, HttpStatus, UseGuards, Logger,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import { CreatePredictionModelCommand } from "../../application/commands/CreatePredictionModel.command";
import { UpdatePredictionModelCommand } from "../../application/commands/UpdatePredictionModel.command";
import { DeletePredictionModelCommand } from "../../application/commands/DeletePredictionModel.command";
import { TogglePredictionModelCommand } from "../../application/commands/TogglePredictionModel.command";
import { RunPredictionModelCommand } from "../../application/commands/RunPredictionModel.command";
import { ListPredictionModelsQuery } from "../../application/queries/ListPredictionModels.query";
import { GetPredictionModelQuery } from "../../application/queries/GetPredictionModel.query";
import { CreatePredictionModelRequestDto } from "../dto/CreatePredictionModel.request";
import { UpdatePredictionModelRequestDto } from "../dto/UpdatePredictionModel.request";
import { ListPredictionModelsQueryDto } from "../dto/ListPredictionModels.query";

@ApiTags("prediction-models")
@ApiBearerAuth()
@Controller("prediction-models")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PredictionModelsController {
  private readonly logger = new Logger(PredictionModelsController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List prediction models', description: 'Returns paginated predictive maintenance models with optional search and resource type filters.' })
  @RequirePermissions("ai-intelligence:read")
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPredictionModelsQueryDto,
  ) {
    return this.queryBus.execute(
      new ListPredictionModelsQuery(
        requireOrgId(user),
        query.page,
        query.pageSize,
        query.search,
        query.resourceType,
      ),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get prediction model by ID', description: 'Returns a single predictive maintenance model with its algorithm configuration.' })
  @RequirePermissions("ai-intelligence:read")
  async get(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.queryBus.execute(new GetPredictionModelQuery(id, requireOrgId(user)));
  }

  @Post()
  @ApiOperation({ summary: 'Create prediction model', description: 'Creates a new predictive maintenance model with specified algorithm, horizons, and alert thresholds.' })
  @RequirePermissions("ai-intelligence:write")
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreatePredictionModelRequestDto,
  ) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      requireOrgId(user),
    );

    return this.commandBus.execute(
      new CreatePredictionModelCommand(
        requireOrgId(user),
        body.name,
        body.resourceType,
        body.algorithm ?? "linear-regression",
        body.horizons ?? ["1h", "6h", "24h"],
        body.lookbackMultiplier ?? 2.0,
        body.alertThreshold ?? 0.9,
        body.holtWintersConfig ?? { alpha: 0.3, beta: 0.1, gamma: 0.1 },
        body.notificationChannelIds ?? [],
        body.description,
        body.workspaceId,
      ),
    );
  }

  @Patch(":id")
  @ApiOperation({ summary: 'Update prediction model', description: 'Updates the configuration of an existing predictive maintenance model.' })
  @RequirePermissions("ai-intelligence:write")
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: UpdatePredictionModelRequestDto,
  ) {
    return this.commandBus.execute(
      new UpdatePredictionModelCommand(
        id,
        requireOrgId(user),
        body.name,
        body.description,
        body.algorithm,
        body.horizons,
        body.lookbackMultiplier,
        body.alertThreshold,
        body.holtWintersConfig,
        body.notificationChannelIds,
      ),
    );
  }

  @Delete(":id")
  @ApiOperation({ summary: 'Delete prediction model', description: 'Permanently removes a predictive maintenance model and its stored predictions.' })
  @RequirePermissions("ai-intelligence:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    await this.commandBus.execute(new DeletePredictionModelCommand(id, requireOrgId(user)));
  }

  @Post(":id/toggle")
  @ApiOperation({ summary: 'Toggle prediction model', description: 'Enables or disables a prediction model without altering its configuration.' })
  @RequirePermissions("ai-intelligence:write")
  async toggle(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.commandBus.execute(
      new TogglePredictionModelCommand(id, requireOrgId(user), body.enabled),
    );
  }

  @Post(":id/run")
  @ApiOperation({ summary: 'Run prediction model', description: 'Triggers an immediate prediction run for the specified model, generating health scores and forecasts.' })
  @RequirePermissions("ai-intelligence:write")
  @HttpCode(HttpStatus.ACCEPTED)
  async run(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.commandBus.execute(new RunPredictionModelCommand(id, requireOrgId(user)));
  }
}
