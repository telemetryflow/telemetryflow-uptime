import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import {
  Controller, Get, Post, Patch, Delete, Param, Body, Query,
  HttpCode, HttpStatus, UseGuards, Logger,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';
import { CreateDetectionRuleCommand } from '../../application/commands/CreateDetectionRule.command';
import { UpdateDetectionRuleCommand } from '../../application/commands/UpdateDetectionRule.command';
import { DeleteDetectionRuleCommand } from '../../application/commands/DeleteDetectionRule.command';
import { ToggleDetectionRuleCommand } from '../../application/commands/ToggleDetectionRule.command';
import { TriggerBaselineComputeCommand } from '../../application/commands/TriggerBaselineCompute.command';
import { ListDetectionRulesQuery } from '../../application/queries/ListDetectionRules.query';
import { GetDetectionRuleQuery } from '../../application/queries/GetDetectionRule.query';
import { CreateDetectionRuleRequestDto } from '../dto/CreateDetectionRule.request';
import { UpdateDetectionRuleRequestDto } from '../dto/UpdateDetectionRule.request';
import { ListDetectionRulesQueryDto } from '../dto/ListDetectionRules.query';

@ApiTags('detection-rules')
@ApiBearerAuth()
@Controller('detection-rules')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DetectionRulesController {
  private readonly logger = new Logger(DetectionRulesController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List detection rules', description: 'Returns paginated anomaly detection rules for the organization.' })
  @RequirePermissions('ai-intelligence:read')
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListDetectionRulesQueryDto,
  ) {
    return this.queryBus.execute(
      new ListDetectionRulesQuery(
        requireOrgId(user),
        query.page,
        query.pageSize,
        query.search,
        query.state,
      ),
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get detection rule by ID', description: 'Returns a single anomaly detection rule by its UUID.' })
  @RequirePermissions('ai-intelligence:read')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.queryBus.execute(new GetDetectionRuleQuery(id, requireOrgId(user)));
  }

  @Post()
  @ApiOperation({ summary: 'Create detection rule', description: 'Creates a new anomaly detection rule with statistical baseline configuration.' })
  @RequirePermissions('ai-intelligence:write')
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateDetectionRuleRequestDto,
  ) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      requireOrgId(user),
    );

    return this.commandBus.execute(
      new CreateDetectionRuleCommand(
        requireOrgId(user),
        user.userId,
        body.name,
        body.metricName,
        body.signalType ?? 'metric',
        body.detectionMethod ?? 'z-score',
        body.lookbackWeeks ?? 4,
        body.temporalSegmentation ?? true,
        body.warningSigma ?? 3.0,
        body.criticalSigma ?? 5.0,
        body.minDataPoints ?? 30,
        body.stddevFloor ?? 0.001,
        body.createAlertOnAnomaly ?? true,
        body.workspaceId,
        body.notificationChannelIds,
      ),
    );
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update detection rule', description: 'Updates an existing anomaly detection rule configuration.' })
  @RequirePermissions('ai-intelligence:write')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateDetectionRuleRequestDto,
  ) {
    return this.commandBus.execute(
      new UpdateDetectionRuleCommand(
        id,
        requireOrgId(user),
        body.name,
        body.metricName,
        body.signalType,
        body.detectionMethod,
        body.lookbackWeeks,
        body.temporalSegmentation,
        body.warningSigma,
        body.criticalSigma,
        body.minDataPoints,
        body.stddevFloor,
        body.createAlertOnAnomaly,
        body.notificationChannelIds,
      ),
    );
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete detection rule', description: 'Permanently removes an anomaly detection rule and its associated baseline data.' })
  @RequirePermissions('ai-intelligence:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    await this.commandBus.execute(new DeleteDetectionRuleCommand(id, requireOrgId(user)));
  }

  @Post(':id/toggle')
  @ApiOperation({ summary: 'Toggle detection rule', description: 'Enables or disables an anomaly detection rule without deleting its configuration.' })
  @RequirePermissions('ai-intelligence:write')
  async toggle(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { enabled: boolean },
  ) {
    return this.commandBus.execute(
      new ToggleDetectionRuleCommand(id, requireOrgId(user), body.enabled),
    );
  }

  @Post(':id/recompute-baseline')
  @ApiOperation({ summary: 'Recompute baseline', description: 'Triggers asynchronous recomputation of the statistical baseline for the detection rule.' })
  @RequirePermissions('ai-intelligence:write')
  @HttpCode(HttpStatus.ACCEPTED)
  async recomputeBaseline(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.commandBus.execute(new TriggerBaselineComputeCommand(id, requireOrgId(user)));
  }
}
