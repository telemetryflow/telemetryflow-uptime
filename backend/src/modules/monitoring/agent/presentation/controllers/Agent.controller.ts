import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Request,
  HttpCode,
  HttpStatus,
  UseGuards,
  ParseUUIDPipe,
  Req,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiBody,
  ApiSecurity,
} from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { TfoApiKeyGuard } from "../guards/TfoApiKey.guard";
import {
  RegisterAgentCommand,
  UpdateAgentCommand,
  DeregisterAgentCommand,
  RecordHeartbeatCommand,
} from "../../application/commands";
import {
  GetAgentQuery,
  ListAgentsQuery,
  GetAgentHealthQuery,
  GetAgentStatsQuery,
} from "../../application/queries";
import {
  AgentResponseDto,
  AgentListResponseDto,
  AgentHealthResponseDto,
  AgentStatsResponseDto,
} from "../../application/dto";
import { StatsQueryDto } from "@/shared/dto";
import {
  RegisterAgentDto,
  UpdateAgentDto,
  ListAgentsQueryDto,
  HeartbeatAgentDto,
} from "../dto";

@ApiTags("monitoring-agents")
@Controller("monitoring/agents")
export class AgentController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ═══════════════════════════════════════════════════════════════════════
  // Machine-to-Machine Endpoints (API Key Auth — TFO-Agent / TFO-Collector)
  // ═══════════════════════════════════════════════════════════════════════

  @Post()
  @UseGuards(TfoApiKeyGuard)
  @ApiSecurity("api-key")
  @ApiOperation({ summary: "Register a new monitoring agent" })
  @ApiResponse({ status: 201, description: "Agent registered successfully" })
  @ApiBody({ type: RegisterAgentDto })
  async register(
    @Body() dto: RegisterAgentDto,
    @Req() req: any,
  ): Promise<{ id: string }> {
    // SECURITY: bind the agent to the authenticated API key's organization,
    // NOT a client-supplied body field (mirrors the heartbeat endpoint). A key
    // for org A must not be able to register an agent into org B.
    const command = new RegisterAgentCommand(
      dto.name,
      dto.type,
      dto.host,
      req.apiKey?.organizationId,
      dto.port,
      dto.version,
      dto.labels,
      dto.config,
      dto.workspaceId,
      dto.tenantId,
    );
    const id = await this.commandBus.execute(command);
    return { id };
  }

  @Post(":id/heartbeat")
  @UseGuards(TfoApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  @ApiSecurity("api-key")
  @ApiOperation({ summary: "Record agent heartbeat" })
  @ApiResponse({ status: 200, description: "Heartbeat recorded successfully" })
  @ApiParam({
    name: "id",
    description: "Agent ID (UUID or string name for auto-registration)",
  })
  @ApiBody({ type: HeartbeatAgentDto })
  async heartbeat(
    @Param("id") id: string,
    @Body() dto: HeartbeatAgentDto,
    @Req() req: any,
  ): Promise<{ success: boolean }> {
    // Merge all metric sources: typed metrics, raw metrics, and Go agent systemInfo
    const metricsPayload: Record<string, unknown> = {};
    if (dto.systemInfo) metricsPayload.systemInfo = dto.systemInfo;
    if (dto.metrics) Object.assign(metricsPayload, dto.metrics);
    if (dto.rawMetrics) Object.assign(metricsPayload, dto.rawMetrics);

    const command = new RecordHeartbeatCommand(
      id,
      dto.status,
      Object.keys(metricsPayload).length > 0 ? metricsPayload : undefined,
      dto.responseTimeMs,
      req.apiKey?.organizationId,
      req.apiKey?.workspaceId,
      dto.tags,
    );
    await this.commandBus.execute(command);
    return { success: true };
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Dashboard Endpoints (JWT Auth — Web UI)
  // ═══════════════════════════════════════════════════════════════════════

  @Get()
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "List monitoring agents" })
  @ApiResponse({ status: 200, type: AgentListResponseDto })
  async list(
    @Request() req: any,
    @Query() query: ListAgentsQueryDto,
  ): Promise<AgentListResponseDto> {
    const listQuery = new ListAgentsQuery(
      query.page,
      query.limit,
      req.user?.organizationId, // SECURITY: from JWT, not query string (IDOR guard)
      query.workspaceId,
      query.tenantId,
      query.type,
      query.status,
      query.name,
      query.host,
      query.lastSeenWithinMinutes,
    );
    return await this.queryBus.execute(listQuery);
  }

  @Get("stats")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:read")
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Get agent statistics",
    description:
      "Returns aggregated statistics for monitoring agents including status distribution, resource usage, and trends",
  })
  @ApiResponse({ status: 200, type: AgentStatsResponseDto })
  async getStats(
    @Request() req: any,
    @Query() query: StatsQueryDto,
  ): Promise<AgentStatsResponseDto> {
    const statsQuery = new GetAgentStatsQuery(
      req.user?.organizationId, // SECURITY: from JWT, not query string (IDOR guard)
      query.workspaceId,
      query.from ? new Date(query.from) : undefined,
      query.to ? new Date(query.to) : undefined,
    );
    return await this.queryBus.execute(statsQuery);
  }

  @Get(":id")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get agent by ID" })
  @ApiResponse({ status: 200, type: AgentResponseDto })
  @ApiParam({ name: "id", description: "Agent ID" })
  async get(
    @Param("id", ParseUUIDPipe) id: string,
    @Request() req: any,
  ): Promise<AgentResponseDto> {
    // SECURITY: scope to caller's JWT org (IDOR guard); enforced in handler.
    const query = new GetAgentQuery(id, req.user?.organizationId);
    return await this.queryBus.execute(query);
  }

  @Put(":id")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:write")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update agent" })
  @ApiResponse({ status: 200, description: "Agent updated successfully" })
  @ApiParam({ name: "id", description: "Agent ID" })
  @ApiBody({ type: UpdateAgentDto })
  async update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAgentDto,
    @Request() req: any,
  ): Promise<{ success: boolean }> {
    // SECURITY: scope to caller's JWT org (IDOR guard); enforced in handler.
    const command = new UpdateAgentCommand(
      id,
      dto.name,
      dto.host,
      dto.port,
      dto.version,
      dto.labels,
      dto.config,
      req.user?.organizationId,
    );
    await this.commandBus.execute(command);
    return { success: true };
  }

  @Delete(":id")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:delete")
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: "Deregister agent" })
  @ApiResponse({ status: 204, description: "Agent deregistered successfully" })
  @ApiParam({ name: "id", description: "Agent ID" })
  async deregister(
    @Param("id", ParseUUIDPipe) id: string,
    @Request() req: any,
  ): Promise<void> {
    // SECURITY: scope to caller's JWT org (IDOR guard); enforced in handler.
    const command = new DeregisterAgentCommand(
      id,
      undefined,
      req.user?.organizationId,
    );
    await this.commandBus.execute(command);
  }

  @Get(":id/health")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions("monitoring:agent:read")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get agent health history" })
  @ApiResponse({ status: 200, type: AgentHealthResponseDto })
  @ApiParam({ name: "id", description: "Agent ID" })
  async getHealth(
    @Param("id", ParseUUIDPipe) id: string,
    @Request() req: any,
    @Query("limit") limit?: number,
    @Query("from") from?: string,
    @Query("to") to?: string,
  ): Promise<AgentHealthResponseDto> {
    // SECURITY: scope to caller's JWT org (IDOR guard); enforced in handler.
    const query = new GetAgentHealthQuery(
      id,
      limit || 100,
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
      req.user?.organizationId,
    );
    return await this.queryBus.execute(query);
  }
}
