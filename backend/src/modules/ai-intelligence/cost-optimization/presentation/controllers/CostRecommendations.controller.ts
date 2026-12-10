import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { ListCostRecommendationsQuery as ListQueryDto } from "../dto/ListCostRecommendations.query";
import { ListCostRecommendationsQuery } from "../../application/queries/ListCostRecommendations.query";
import { GetCostRecommendationQuery } from "../../application/queries/GetCostRecommendation.query";
import { GenerateRecommendationsCommand } from "../../application/commands/GenerateRecommendations.command";
import { UpdateRecommendationStatusCommand } from "../../application/commands/UpdateRecommendationStatus.command";

@ApiTags('cost-recommendations')
@ApiBearerAuth()
@Controller("cost-recommendations")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CostRecommendationsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List cost recommendations', description: 'Returns AI-generated cost optimization recommendations filtered by category, provider, or status.' })
  @RequirePermissions("ai-intelligence:read")
  list(@Request() req: any, @Query() q: ListQueryDto) {
    return this.queryBus.execute(
      new ListCostRecommendationsQuery(
        requireOrgId(req.user),
        q.page ?? 1,
        q.pageSize ?? 20,
        q.category,
        q.provider,
        q.status,
      ),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get cost recommendation by ID', description: 'Returns a single cost optimization recommendation with estimated savings.' })
  @RequirePermissions("ai-intelligence:read")
  getById(@Request() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetCostRecommendationQuery(id, requireOrgId(req.user)),
    );
  }

  @Post("generate")
  @ApiOperation({ summary: 'Generate cost recommendations', description: 'Triggers AI analysis of current cloud spending to produce new optimization recommendations.' })
  @RequirePermissions("ai-intelligence:write")
  generate(@Request() req: any) {
    return this.commandBus.execute(
      new GenerateRecommendationsCommand(requireOrgId(req.user)),
    );
  }

  @Patch(":id/status")
  @ApiOperation({ summary: 'Update recommendation status', description: 'Marks a cost recommendation as accepted, dismissed, or implemented.' })
  @RequirePermissions("ai-intelligence:write")
  updateStatus(
    @Request() req: any,
    @Param("id") id: string,
    @Body("status") status: "accepted" | "dismissed" | "implemented",
  ) {
    return this.commandBus.execute(
      new UpdateRecommendationStatusCommand(
        id,
        requireOrgId(req.user),
        status,
      ),
    );
  }
}
