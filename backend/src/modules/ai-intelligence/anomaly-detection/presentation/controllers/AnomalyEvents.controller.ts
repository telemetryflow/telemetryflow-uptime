import { requireOrgId } from "@/shared/utils/org-resolver";
import {
  Controller, Get, Post, Param, Query,
  HttpCode, HttpStatus, UseGuards, Logger,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import type { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';
import { ListAnomalyEventsQuery } from '../../application/queries/ListAnomalyEvents.query';
import { GetAnomalyTimelineQuery } from '../../application/queries/GetAnomalyTimeline.query';
import { GetAnomalyStatsQuery } from '../../application/queries/GetAnomalyStats.query';
import { ListAnomalyEventsQueryDto } from '../dto/ListAnomalyEvents.query';
import { Inject } from '@nestjs/common';
import { ANOMALY_EVENT_REPOSITORY } from '../../domain/repositories/IAnomalyEventRepository';
import type { IAnomalyEventRepository } from '../../domain/repositories/IAnomalyEventRepository';
import { LLMAnomalyService } from '../../application/services/LLMAnomaly.service';
import { AnomalyCorrelationService } from '../../application/services/AnomalyCorrelation.service';

@ApiTags('anomaly-events')
@ApiBearerAuth()
@Controller('anomaly-events')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AnomalyEventsController {
  private readonly logger = new Logger(AnomalyEventsController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    @Inject(ANOMALY_EVENT_REPOSITORY)
    private readonly eventRepo: IAnomalyEventRepository,
    private readonly llmService: LLMAnomalyService,
    private readonly correlationService: AnomalyCorrelationService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List anomaly events', description: 'Returns paginated anomaly events for the organization, with optional filters by rule, severity, signal type, and time range.' })
  @RequirePermissions('ai-intelligence:read')
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListAnomalyEventsQueryDto,
  ) {
    return this.queryBus.execute(
      new ListAnomalyEventsQuery(
        requireOrgId(user),
        query.page,
        query.pageSize,
        query.detectionRuleId,
        query.severity,
        query.signalType,
        query.from ? new Date(query.from) : undefined,
        query.to ? new Date(query.to) : undefined,
      ),
    );
  }

  @Get('timeline')
  @ApiOperation({ summary: 'Get anomaly timeline', description: 'Returns bucketed anomaly counts over a time range for trend visualization.' })
  @RequirePermissions('ai-intelligence:read')
  async timeline(
    @CurrentUser() user: AuthenticatedUser,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('interval') interval?: string,
  ) {
    const fromDate = from ? new Date(from) : new Date(Date.now() - 24 * 3600 * 1000);
    const toDate = to ? new Date(to) : new Date();
    return this.queryBus.execute(
      new GetAnomalyTimelineQuery(requireOrgId(user), fromDate, toDate, interval),
    );
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get anomaly statistics', description: 'Returns aggregate anomaly counts and severity distribution for the organization.' })
  @RequirePermissions('ai-intelligence:read')
  async stats(@CurrentUser() user: AuthenticatedUser) {
    return this.queryBus.execute(new GetAnomalyStatsQuery(requireOrgId(user)));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get anomaly event by ID', description: 'Returns a single anomaly event record by its UUID.' })
  @RequirePermissions('ai-intelligence:read')
  async get(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.eventRepo.findById(id, requireOrgId(user));
  }

  @Post(':id/analyze')
  @ApiOperation({ summary: 'Analyze anomaly with LLM', description: 'Triggers LLM-based root-cause analysis for the given anomaly event, enriched with correlated events.' })
  @RequirePermissions('ai-intelligence:write')
  @HttpCode(HttpStatus.ACCEPTED)
  async analyze(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    const event = await this.eventRepo.findById(id, requireOrgId(user));
    if (!event) {
      return { ok: false, message: 'Event not found' };
    }

    const correlatedIds = await this.correlationService.findCorrelatedEventIds(
      requireOrgId(user),
      id,
    );
    const correlatedEvents = await Promise.all(
      correlatedIds.slice(0, 5).map(cid => this.eventRepo.findById(cid, requireOrgId(user))),
    );

    const analysis = await this.llmService.analyzeAnomaly(
      event,
      correlatedEvents.filter(Boolean) as any[],
    );

    return { ok: true, analysis };
  }
}
