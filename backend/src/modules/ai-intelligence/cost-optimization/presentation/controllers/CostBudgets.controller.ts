import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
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
import { CreateCostBudgetRequest } from "../dto/CreateCostBudget.request";
import { UpdateCostBudgetRequest } from "../dto/UpdateCostBudget.request";
import { CreateCostBudgetCommand } from "../../application/commands/CreateCostBudget.command";
import { UpdateCostBudgetCommand } from "../../application/commands/UpdateCostBudget.command";
import { DeleteCostBudgetCommand } from "../../application/commands/DeleteCostBudget.command";
import { ListCostBudgetsQuery } from "../../application/queries/ListCostBudgets.query";
import { GetCostBudgetQuery } from "../../application/queries/GetCostBudget.query";
import { GetBudgetStatusQuery } from "../../application/queries/GetBudgetStatus.query";

@ApiTags('cost-budgets')
@ApiBearerAuth()
@Controller("cost-budgets")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class CostBudgetsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List cost budgets', description: 'Returns paginated cost budgets configured for the organization.' })
  @RequirePermissions("ai-intelligence:read")
  list(
    @Request() req: any,
    @Query("page") page = 1,
    @Query("pageSize") pageSize = 20,
  ) {
    return this.queryBus.execute(
      new ListCostBudgetsQuery(
        requireOrgId(req.user),
        Number(page),
        Number(pageSize),
      ),
    );
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get cost budget by ID', description: 'Returns a single cost budget with its threshold configuration.' })
  @RequirePermissions("ai-intelligence:read")
  getById(@Request() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetCostBudgetQuery(id, requireOrgId(req.user)),
    );
  }

  @Get(":id/status")
  @ApiOperation({ summary: 'Get budget status', description: 'Returns the current spend versus budget threshold status, including utilization percentage.' })
  @RequirePermissions("ai-intelligence:read")
  getStatus(@Request() req: any, @Param("id") id: string) {
    return this.queryBus.execute(
      new GetBudgetStatusQuery(id, requireOrgId(req.user)),
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create cost budget', description: 'Creates a new cost budget with amount, period, scope, and alert thresholds.' })
  @RequirePermissions("ai-intelligence:write")
  async create(@Request() req: any, @Body() body: CreateCostBudgetRequest) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      requireOrgId(req.user),
    );
    return this.commandBus.execute(
      new CreateCostBudgetCommand(
        requireOrgId(req.user),
        body.workspaceId,
        body.name,
        body.amount,
        body.currency ?? "USD",
        body.period,
        body.scope ?? {},
        body.thresholds ?? [
          { level: "warning", percentage: 80 },
          { level: "critical", percentage: 100 },
        ],
      ),
    );
  }

  @Patch(":id")
  @ApiOperation({ summary: 'Update cost budget', description: 'Updates the amount, currency, period, scope, or thresholds of an existing cost budget.' })
  @RequirePermissions("ai-intelligence:write")
  update(
    @Request() req: any,
    @Param("id") id: string,
    @Body() body: UpdateCostBudgetRequest,
  ) {
    return this.commandBus.execute(
      new UpdateCostBudgetCommand(
        id,
        requireOrgId(req.user),
        body.name,
        body.amount,
        body.currency,
        body.period,
        body.scope,
        body.thresholds,
        body.isEnabled,
      ),
    );
  }

  @Delete(":id")
  @ApiOperation({ summary: 'Delete cost budget', description: 'Permanently removes a cost budget and stops all associated threshold alerts.' })
  @RequirePermissions("ai-intelligence:delete")
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Request() req: any, @Param("id") id: string) {
    return this.commandBus.execute(
      new DeleteCostBudgetCommand(id, requireOrgId(req.user)),
    );
  }
}
