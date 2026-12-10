import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { Throttle, ThrottlerGuard } from "@nestjs/throttler";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  CreateAgentDimensionPolicyCommand,
  SetPolicyRolloutStatusCommand,
  DeactivateAgentDimensionPolicyCommand,
  UpsertCardinalityBudgetCommand,
  DeleteCardinalityBudgetCommand,
} from "../../application/commands/CardinalityGovernanceCommands";
import {
  ListAgentDimensionPoliciesQuery,
  GetAgentDimensionPolicyQuery,
  ListCardinalityBudgetsQuery,
} from "../../application/queries/CardinalityGovernanceQueries";
import {
  CreateAgentDimensionPolicyDto,
  SetPolicyRolloutStatusDto,
  ListPoliciesQueryDto,
  UpsertCardinalityBudgetDto,
} from "../dto/CardinalityGovernance.dto";
import {
  AgentDimensionPolicyResponse,
  CardinalityBudgetResponse,
} from "../dto/CardinalityGovernance.response";
import type { PolicyRolloutStatus } from "../../domain/repositories/IAgentDimensionPolicyRepository";

/**
 * CardinalityGovernanceController — agent dimension policy + budget management
 * (Wave 6). Route base `/api/v2/cardinality/governance`. JWT + permissions
 * guarded; every operation is org-scoped to the JWT context — `organizationId`
 * is NEVER read from the request. Reads gated `cardinality:read`, mutations
 * `cardinality:manage`.
 */
// Governance mutations fan out to ClickHouse DDL / policy-distribution work;
// cap bursts so an authorized user cannot hammer back-to-back ALTER/rollout
// operations and degrade the cluster. Reads use the global default limit.
const MUTATION_THROTTLE = { default: { limit: 20, ttl: 60000 } };

@ApiTags("cardinality-governance")
@ApiBearerAuth()
@Controller("cardinality/governance")
@UseGuards(JwtAuthGuard, PermissionsGuard, ThrottlerGuard)
export class CardinalityGovernanceController {
  constructor(
    private readonly queryBus: QueryBus,
    private readonly commandBus: CommandBus,
  ) {}

  private orgId(user: AuthenticatedUser): string {
    if (!user?.organizationId) {
      throw new ForbiddenException(
        "Authenticated user has no organization scope",
      );
    }
    return user.organizationId;
  }

  // ─── Dimension policies ──────────────────────────────────────────────────

  @Get("policies")
  @RequirePermissions("cardinality:read")
  @ApiOperation({ summary: "List agent dimension policies (org-scoped)" })
  @ApiOkResponse({ type: AgentDimensionPolicyResponse, isArray: true })
  async listPolicies(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListPoliciesQueryDto,
  ) {
    const limit = query.limit ?? 100;
    const offset = query.offset ?? 0;
    const result = await this.queryBus.execute(
      new ListAgentDimensionPoliciesQuery(
        this.orgId(user),
        query.capability,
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

  @Get("policies/:id")
  @RequirePermissions("cardinality:read")
  @ApiOperation({ summary: "Get one agent dimension policy" })
  @ApiParam({ name: "id" })
  @ApiOkResponse({ type: AgentDimensionPolicyResponse })
  async getPolicy(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    const data = await this.queryBus.execute(
      new GetAgentDimensionPolicyQuery(this.orgId(user), id),
    );
    return { success: true, data };
  }

  @Post("policies")
  @RequirePermissions("cardinality:manage")
  @Throttle(MUTATION_THROTTLE)
  @ApiOperation({
    summary: "Create an agent dimension policy (new version)",
    description:
      "Creates a new versioned dimension policy for a collector capability. Version is assigned server-side. Allowlist/caps/normalization rules are validated (safe attributes, ReDoS-guarded regex, bounded sizes) before persistence.",
  })
  @ApiOkResponse({ type: AgentDimensionPolicyResponse })
  async createPolicy(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateAgentDimensionPolicyDto,
  ) {
    if (!CreateAgentDimensionPolicyDto.isValidCapability(body.collectorCapability)) {
      throw new BadRequestException("Invalid collector capability");
    }
    const data = await this.commandBus.execute(
      new CreateAgentDimensionPolicyCommand(
        this.orgId(user),
        body.collectorCapability,
        body.allowlist,
        body.caps,
        body.normalizationRules,
        body.rolloutStatus as PolicyRolloutStatus | undefined,
      ),
    );
    return { success: true, data };
  }

  @Put("policies/:id/rollout")
  @RequirePermissions("cardinality:manage")
  @Throttle(MUTATION_THROTTLE)
  @ApiOperation({
    summary: "Set a policy's rollout status (versioned rollout)",
    description:
      "Advance a policy through pending → canary → active → superseded/rolled_back. Promoting to `active` supersedes any other active/canary version for the same capability.",
  })
  @ApiParam({ name: "id" })
  @ApiOkResponse({ type: AgentDimensionPolicyResponse })
  async setRollout(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: SetPolicyRolloutStatusDto,
  ) {
    const data = await this.commandBus.execute(
      new SetPolicyRolloutStatusCommand(
        this.orgId(user),
        id,
        body.rolloutStatus as PolicyRolloutStatus,
      ),
    );
    return { success: true, data };
  }

  @Delete("policies/:id")
  @RequirePermissions("cardinality:manage")
  @Throttle(MUTATION_THROTTLE)
  @ApiOperation({ summary: "Deactivate (roll back) a dimension policy" })
  @ApiParam({ name: "id" })
  async deletePolicy(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    const data = await this.commandBus.execute(
      new DeactivateAgentDimensionPolicyCommand(this.orgId(user), id),
    );
    return { success: true, data };
  }

  // ─── Budgets ─────────────────────────────────────────────────────────────

  @Get("budgets")
  @RequirePermissions("cardinality:read")
  @ApiOperation({ summary: "List cardinality budgets (org-scoped)" })
  @ApiOkResponse({ type: CardinalityBudgetResponse, isArray: true })
  async listBudgets(@CurrentUser() user: AuthenticatedUser) {
    const data = await this.queryBus.execute(
      new ListCardinalityBudgetsQuery(this.orgId(user)),
    );
    return { success: true, data: data ?? [] };
  }

  @Put("budgets")
  @RequirePermissions("cardinality:manage")
  @Throttle(MUTATION_THROTTLE)
  @ApiOperation({
    summary: "Upsert an org × signal cardinality budget",
    description:
      "Set soft/hard cardinality limits + notify threshold for a signal. Enforced at the OTLP ingest edge (soft: warn+profile+alert; hard: shed new exploding values to the T5 sampled bucket, disclosed).",
  })
  @ApiOkResponse({ type: CardinalityBudgetResponse })
  async upsertBudget(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpsertCardinalityBudgetDto,
  ) {
    const data = await this.commandBus.execute(
      new UpsertCardinalityBudgetCommand(
        this.orgId(user),
        body.signalType,
        body.softLimit ?? null,
        body.hardLimit ?? null,
        body.notifyThresholdPct ?? 80,
      ),
    );
    return { success: true, data };
  }

  @Delete("budgets/:id")
  @RequirePermissions("cardinality:manage")
  @Throttle(MUTATION_THROTTLE)
  @ApiOperation({ summary: "Deactivate a cardinality budget" })
  @ApiParam({ name: "id" })
  async deleteBudget(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    const data = await this.commandBus.execute(
      new DeleteCardinalityBudgetCommand(this.orgId(user), id),
    );
    return { success: true, data };
  }
}
