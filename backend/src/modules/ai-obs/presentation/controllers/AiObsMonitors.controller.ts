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
  ParseUUIDPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
} from "@nestjs/swagger";
import { QueryBus, CommandBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";
import {
  ListRegisteredAgentsQuery,
  GetRegisteredAgentQuery,
  GetAiObsFindingsQuery,
} from "../../application/queries/AiObsAgentQueries";
import {
  CreateRegisteredAgentCommand,
  UpdateRegisteredAgentCommand,
  DeactivateRegisteredAgentCommand,
} from "../../application/commands/AiObsAgentCommands";
import {
  ListAgentsQueryDto,
  CreateAgentDto,
  UpdateAgentDto,
  FindingsQueryDto,
} from "../dto/AiObsAgent.dto";

const DEFAULT_WINDOW_MS = 24 * 3_600_000;

/**
 * AiObsMonitorsController — AI Monitors (findings) + Agent Registry read/CRUD.
 *
 * Route base: `/api/v2/ai-obs/*` (`v2` from the global prefix in main.ts).
 * Guarded by JWT + permissions; every operation is org-scoped to the JWT
 * context — `organizationId` is NEVER read from the request body/query/param.
 *
 *   - GET   /monitors/findings   — derived AI anomaly finding cards (ai-obs:read)
 *   - GET   /agents              — list registered agents          (ai-obs:read)
 *   - GET   /agents/:id          — one registered agent            (ai-obs:read)
 *   - POST  /agents              — register an agent                (ai-obs:write)
 *   - PATCH /agents/:id          — update an agent                  (ai-obs:write)
 *   - PATCH /agents/:id/deactivate — deactivate an agent            (ai-obs:write)
 */
@ApiTags("ai-obs")
@ApiBearerAuth()
@Controller("ai-obs")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AiObsMonitorsController {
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

  private window(from?: string, to?: string): { from: Date; to: Date } {
    const toDate = to ? new Date(to) : new Date();
    const fromDate = from
      ? new Date(from)
      : new Date(toDate.getTime() - DEFAULT_WINDOW_MS);
    return { from: fromDate, to: toDate };
  }

  // ── Findings (AI Monitors) ─────────────────────────────────────────────────
  @Get("monitors/findings")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({
    summary: "AI Monitors findings",
    description:
      "Review-ready finding cards derived on-read from the per-model cost/latency anomaly signal.",
  })
  @ApiOkResponse({ description: "Finding cards + severity counts" })
  async getFindings(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: FindingsQueryDto,
  ) {
    const { from, to } = this.window(query.from, query.to);
    const data = await this.queryBus.execute(
      new GetAiObsFindingsQuery(this.orgId(user), from, to),
    );
    return { success: true, data };
  }

  // ── Agent Registry ─────────────────────────────────────────────────────────
  @Get("agents")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "List registered agents" })
  async listAgents(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAgentsQueryDto,
  ) {
    const result = await this.queryBus.execute(
      new ListRegisteredAgentsQuery(this.orgId(user), {
        status: query.status,
        agentKind: query.agentKind,
        source: query.source,
        search: query.search,
        limit: query.limit ?? 50,
        offset: query.offset ?? 0,
      }),
    );
    return {
      success: true,
      data: result.items,
      meta: { total: result.total, limit: query.limit ?? 50, offset: query.offset ?? 0 },
    };
  }

  @Get("agents/:id")
  @RequirePermissions("ai-obs:read")
  @ApiOperation({ summary: "Get one registered agent" })
  async getAgent(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const data = await this.queryBus.execute(
      new GetRegisteredAgentQuery(this.orgId(user), id),
    );
    return { success: true, data };
  }

  @Post("agents")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Register a new agent" })
  async createAgent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAgentDto,
  ) {
    const data = await this.commandBus.execute(
      new CreateRegisteredAgentCommand({
        organizationId: this.orgId(user),
        name: dto.name,
        slug: dto.slug ?? "",
        description: dto.description,
        agentKind: dto.agentKind,
        owner: dto.owner,
        source: dto.source,
        status: dto.status,
        metadata: dto.metadata,
        createdBy: user.userId ?? null,
      }),
    );
    return { success: true, data };
  }

  @Patch("agents/:id")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Update a registered agent" })
  async updateAgent(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateAgentDto,
  ) {
    const data = await this.commandBus.execute(
      new UpdateRegisteredAgentCommand(this.orgId(user), id, {
        name: dto.name,
        description: dto.description,
        agentKind: dto.agentKind,
        owner: dto.owner,
        source: dto.source,
        status: dto.status,
        metadata: dto.metadata,
      }),
    );
    return { success: true, data };
  }

  @Patch("agents/:id/deactivate")
  @RequirePermissions("ai-obs:write")
  @ApiOperation({ summary: "Deactivate a registered agent" })
  async deactivateAgent(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id", new ParseUUIDPipe()) id: string,
  ) {
    const data = await this.commandBus.execute(
      new DeactivateRegisteredAgentCommand(this.orgId(user), id),
    );
    return { success: true, data };
  }
}
