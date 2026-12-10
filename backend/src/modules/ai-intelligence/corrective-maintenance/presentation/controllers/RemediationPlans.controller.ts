import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
  Logger,
  ConflictException,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CommandBus, QueryBus } from "@nestjs/cqrs";
import { JwtAuthGuard } from "@/modules/auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "@/modules/auth/guards/permissions.guard";
import { RequirePermissions } from "@/modules/auth/decorators/permissions.decorator";
import { CurrentUser } from "@/modules/auth/presentation/decorators/current-user.decorator";
import type { AuthenticatedUser } from "@/modules/auth/interfaces/jwt-payload.interface";

import { GenerateRemediationPlanCommand } from "../../application/commands/GenerateRemediationPlan.command";
import { ApproveRemediationPlanCommand } from "../../application/commands/ApproveRemediationPlan.command";
import { RejectRemediationPlanCommand } from "../../application/commands/RejectRemediationPlan.command";
import { ExecuteRemediationPlanCommand } from "../../application/commands/ExecuteRemediationPlan.command";
import { CompleteRemediationPlanCommand } from "../../application/commands/CompleteRemediationPlan.command";
import { FailRemediationPlanCommand } from "../../application/commands/FailRemediationPlan.command";
import { UpdateActionStatusCommand } from "../../application/commands/UpdateActionStatus.command";

import { ListRemediationPlansQuery } from "../../application/queries/ListRemediationPlans.query";
import { GetRemediationPlanQuery } from "../../application/queries/GetRemediationPlan.query";
import { GetRemediationStatsQuery } from "../../application/queries/GetRemediationStats.query";

import { GenerateRemediationPlanRequestDto } from "../dto/GenerateRemediationPlan.request";
import { ListRemediationPlansQueryDto } from "../dto/ListRemediationPlans.query";
import { UpdateActionStatusRequestDto } from "../dto/UpdateActionStatus.request";
import { InvalidStateTransitionError } from "../../domain/aggregates/RemediationPlan";

@ApiTags("remediation-plans")
@ApiBearerAuth()
@Controller("remediation-plans")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RemediationPlansController {
  private readonly logger = new Logger(RemediationPlansController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List remediation plans', description: 'Returns paginated remediation plans with optional filters for status, trigger type, risk level, and time range.' })
  @RequirePermissions("ai-intelligence:read")
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListRemediationPlansQueryDto,
  ) {
    return this.queryBus.execute(
      new ListRemediationPlansQuery(
        requireOrgId(user),
        query.page ? Number(query.page) : undefined,
        query.pageSize ? Number(query.pageSize) : undefined,
        query.status,
        query.triggerType,
        query.riskLevel,
        query.from,
        query.to,
      ),
    );
  }

  @Get("stats")
  @ApiOperation({ summary: 'Get remediation statistics', description: 'Returns aggregate counts of remediation plans grouped by status and risk level.' })
  @RequirePermissions("ai-intelligence:read")
  async stats(@CurrentUser() user: AuthenticatedUser) {
    return this.queryBus.execute(new GetRemediationStatsQuery(requireOrgId(user)));
  }

  @Get(":id")
  @ApiOperation({ summary: 'Get remediation plan by ID', description: 'Returns a single remediation plan with its actions and execution history.' })
  @RequirePermissions("ai-intelligence:read")
  async get(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.queryBus.execute(new GetRemediationPlanQuery(id, requireOrgId(user)));
  }

  @Post("generate")
  @ApiOperation({ summary: 'Generate remediation plan', description: 'Triggers LLM-assisted generation of an AI remediation plan from a trigger source such as an anomaly event or alert.' })
  @RequirePermissions("ai-intelligence:write")
  async generate(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: GenerateRemediationPlanRequestDto,
  ) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      requireOrgId(user),
    );

    return this.commandBus.execute(
      new GenerateRemediationPlanCommand({
        organizationId: requireOrgId(user),
        workspaceId: body.workspaceId,
        triggerType: body.triggerType,
        triggerSourceId: body.triggerSourceId,
        triggerContext: body.triggerContext,
        notifyOnCreate: body.notifyOnCreate,
      }),
    );
  }

  @Post(":id/approve")
  @ApiOperation({ summary: 'Approve remediation plan', description: 'Transitions a pending remediation plan to approved state, authorizing execution.' })
  @RequirePermissions("ai-intelligence:write")
  async approve(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    try {
      return await this.commandBus.execute(
        new ApproveRemediationPlanCommand(id, requireOrgId(user), user.userId),
      );
    } catch (error) {
      if (error instanceof InvalidStateTransitionError) throw new ConflictException(error.message);
      throw error;
    }
  }

  @Post(":id/reject")
  @ApiOperation({ summary: 'Reject remediation plan', description: 'Rejects a pending remediation plan with an optional comment explaining the decision.' })
  @RequirePermissions("ai-intelligence:write")
  async reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { comment?: string },
  ) {
    try {
      return await this.commandBus.execute(
        new RejectRemediationPlanCommand(id, requireOrgId(user), user.userId, body.comment),
      );
    } catch (error) {
      if (error instanceof InvalidStateTransitionError) throw new ConflictException(error.message);
      throw error;
    }
  }

  @Post(":id/execute")
  @ApiOperation({ summary: 'Execute remediation plan', description: 'Initiates execution of an approved remediation plan, running its actions in sequence.' })
  @RequirePermissions("ai-intelligence:write")
  async execute(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    try {
      return await this.commandBus.execute(
        new ExecuteRemediationPlanCommand(id, requireOrgId(user)),
      );
    } catch (error) {
      if (error instanceof InvalidStateTransitionError) throw new ConflictException(error.message);
      throw error;
    }
  }

  @Post(":id/complete")
  @ApiOperation({ summary: 'Complete remediation plan', description: 'Marks an executing remediation plan as successfully completed.' })
  @RequirePermissions("ai-intelligence:write")
  async complete(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    try {
      return await this.commandBus.execute(
        new CompleteRemediationPlanCommand(id, requireOrgId(user)),
      );
    } catch (error) {
      if (error instanceof InvalidStateTransitionError) throw new ConflictException(error.message);
      throw error;
    }
  }

  @Post(":id/fail")
  @ApiOperation({ summary: 'Mark remediation plan failed', description: 'Records a remediation plan as failed with a descriptive reason for auditing.' })
  @RequirePermissions("ai-intelligence:write")
  async fail(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { reason: string },
  ) {
    try {
      return await this.commandBus.execute(
        new FailRemediationPlanCommand(id, requireOrgId(user), body.reason),
      );
    } catch (error) {
      if (error instanceof InvalidStateTransitionError) throw new ConflictException(error.message);
      throw error;
    }
  }

  @Patch(":planId/actions/:actionId")
  @ApiOperation({ summary: 'Update action status', description: 'Updates the execution status of a specific remediation action within a plan.' })
  @RequirePermissions("ai-intelligence:write")
  async updateAction(
    @CurrentUser() user: AuthenticatedUser,
    @Param("planId") planId: string,
    @Param("actionId") actionId: string,
    @Body() body: UpdateActionStatusRequestDto,
  ) {
    return this.commandBus.execute(
      new UpdateActionStatusCommand(
        planId,
        actionId,
        requireOrgId(user),
        body.status,
        body.failureReason,
      ),
    );
  }
}
