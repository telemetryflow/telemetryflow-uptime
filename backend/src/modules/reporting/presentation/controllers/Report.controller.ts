import { requireOrgId } from "@/shared/utils/org-resolver";
import { assertWorkspaceInOrg } from "@/shared/utils/assert-workspace-scope";
import { Controller, Get, Post, Patch, Delete, Param, Body, Query, HttpCode, HttpStatus, UseGuards, Logger } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';
import {
  CreateReportDefinitionCommand,
  UpdateReportDefinitionCommand,
  DeleteReportDefinitionCommand,
  DeleteReportExecutionCommand,
  GenerateReportCommand,
  GetReportDefinitionQuery,
  ListReportDefinitionsQuery,
  GetReportExecutionQuery,
  ListReportExecutionsQuery,
  GetReportStatsQuery,
} from '../../application';
import {
  CreateReportDefinitionRequestDto,
  UpdateReportDefinitionRequestDto,
  ListReportDefinitionsQueryDto,
  ListReportExecutionsQueryDto,
} from '../dto';
import { EmailService } from '@/modules/notification/domain/services/EmailService';
import { SMTPEmailProvider } from '@/modules/notification/infrastructure/providers';

@ApiTags('reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReportController {
  private readonly logger = new Logger(ReportController.name);

  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
    private readonly emailService: EmailService,
    private readonly smtpEmailProvider: SMTPEmailProvider,
  ) {}

  private getOrgId(user: AuthenticatedUser): string {
    // Reject org-less JWTs instead of falling back to the default org
    // (AUDIT 2026-09-28 systemic sweep).
    return requireOrgId(user);
  }

  private getUserId(user: AuthenticatedUser): string {
    return user.userId;
  }

  @ApiOperation({ summary: 'List report definitions' })
  @ApiResponse({ status: 200, description: 'Paginated list of report definitions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('definitions')
  @RequirePermissions('reports:read')
  async listDefinitions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListReportDefinitionsQueryDto,
  ) {
    return this.queryBus.execute(
      new ListReportDefinitionsQuery(
        this.getOrgId(user),
        query.page,
        query.pageSize,
        query.type,
        query.schedule,
        query.enabled,
        query.search,
      ),
    );
  }

  @ApiOperation({ summary: 'Create a report definition' })
  @ApiResponse({ status: 201, description: 'Report definition created' })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post('definitions')
  @RequirePermissions('reports:write')
  async createDefinition(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateReportDefinitionRequestDto,
  ) {
    // IDOR hardening: a body workspaceId must belong to the caller's org.
    await assertWorkspaceInOrg(
      this.queryBus,
      body.workspaceId,
      this.getOrgId(user),
    );

    return this.commandBus.execute(
      new CreateReportDefinitionCommand(
        this.getOrgId(user),
        this.getUserId(user),
        body.name,
        body.type,
        body.schedule,
        body.sections,
        body.scheduleConfig,
        body.description,
        body.workspaceId,
        body.format,
        body.recipients,
        body.notificationChannelIds,
        body.filters,
      ),
    );
  }

  @ApiOperation({ summary: 'Get report definition by ID' })
  @ApiParam({ name: 'id', description: 'Report definition UUID' })
  @ApiResponse({ status: 200, description: 'Report definition details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report definition not found' })
  @Get('definitions/:id')
  @RequirePermissions('reports:read')
  async getDefinition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.queryBus.execute(
      new GetReportDefinitionQuery(id, this.getOrgId(user)),
    );
  }

  @ApiOperation({ summary: 'Update a report definition' })
  @ApiParam({ name: 'id', description: 'Report definition UUID' })
  @ApiResponse({ status: 200, description: 'Report definition updated' })
  @ApiResponse({ status: 400, description: 'Invalid request body' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report definition not found' })
  @Patch('definitions/:id')
  @RequirePermissions('reports:write')
  async updateDefinition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: UpdateReportDefinitionRequestDto,
  ) {
    return this.commandBus.execute(
      new UpdateReportDefinitionCommand(
        id,
        this.getOrgId(user),
        body.name,
        body.description,
        body.type,
        body.sections,
        body.schedule,
        body.scheduleConfig as import('../../domain/value-objects').ScheduleConfig | undefined,
        body.format,
        body.recipients,
        body.notificationChannelIds,
        body.filters,
        body.enabled,
      ),
    );
  }

  @ApiOperation({ summary: 'Delete a report definition' })
  @ApiParam({ name: 'id', description: 'Report definition UUID' })
  @ApiResponse({ status: 204, description: 'Report definition deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report definition not found' })
  @Delete('definitions/:id')
  @RequirePermissions('reports:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteDefinition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    await this.commandBus.execute(
      new DeleteReportDefinitionCommand(id, this.getOrgId(user)),
    );
  }

  @ApiOperation({ summary: 'Trigger manual report generation' })
  @ApiParam({ name: 'id', description: 'Report definition UUID' })
  @ApiResponse({ status: 202, description: 'Report generation accepted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report definition not found' })
  @Post('definitions/:id/generate')
  @RequirePermissions('reports:write')
  @HttpCode(HttpStatus.ACCEPTED)
  async generateReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.commandBus.execute(
      new GenerateReportCommand(
        id,
        this.getOrgId(user),
        'manual',
        this.getUserId(user),
      ),
    );
  }

  @ApiOperation({ summary: 'List report executions' })
  @ApiResponse({ status: 200, description: 'Paginated list of report executions' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('executions')
  @RequirePermissions('reports:read')
  async listExecutions(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ListReportExecutionsQueryDto,
  ) {
    return this.queryBus.execute(
      new ListReportExecutionsQuery(
        this.getOrgId(user),
        query.page,
        query.pageSize,
        query.status,
        query.definitionId,
      ),
    );
  }

  @ApiOperation({ summary: 'Get report execution by ID' })
  @ApiParam({ name: 'id', description: 'Report execution UUID' })
  @ApiResponse({ status: 200, description: 'Report execution details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report execution not found' })
  @Get('executions/:id')
  @RequirePermissions('reports:read')
  async getExecution(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.queryBus.execute(
      new GetReportExecutionQuery(id, this.getOrgId(user)),
    );
  }

  @ApiOperation({ summary: 'Delete a report execution record' })
  @ApiParam({ name: 'id', description: 'Report execution UUID' })
  @ApiResponse({ status: 204, description: 'Report execution deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report execution not found' })
  @Delete('executions/:id')
  @RequirePermissions('reports:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteExecution(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    await this.commandBus.execute(
      new DeleteReportExecutionCommand(id, this.getOrgId(user)),
    );
  }

  @ApiOperation({ summary: 'Get reporting statistics summary' })
  @ApiResponse({ status: 200, description: 'Reporting statistics' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('stats')
  @RequirePermissions('reports:read')
  async getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.queryBus.execute(
      new GetReportStatsQuery(this.getOrgId(user)),
    );
  }

  /**
   * POST /reports/test-smtp
   * Verify SMTP connection and optionally send a test email.
   * Body: { email?: string }
   */
  @ApiOperation({ summary: 'Test SMTP connection and optionally send a test email' })
  @ApiResponse({ status: 200, description: 'SMTP test result' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Post('test-smtp')
  @RequirePermissions('reports:write')
  async testSmtp(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { email?: string },
  ) {
    const isEnabled = this.smtpEmailProvider.isEnabled();
    if (!isEnabled) {
      return {
        ok: false,
        message: 'SMTP is disabled (SMTP_ENABLED=false). Set SMTP_ENABLED=true and configure SMTP credentials.',
      };
    }

    const connected = await this.smtpEmailProvider.verify();
    if (!connected) {
      return { ok: false, message: 'SMTP connection verification failed. Check host/port/credentials in environment.' };
    }

    // SECURITY: always send to the authenticated user's own email — never accept
    // an arbitrary recipient from the request body (prevents open email relay).
    const recipient = user.email;
    if (!recipient) {
      return { ok: true, connected, message: 'SMTP connected. No email address provided — skipping test send.' };
    }

    try {
      const result = await this.emailService.sendDailyReportEmail(
        recipient,
        'Test',
        'User',
        {
          reportId: 'test-smtp',
          periodRange: new Date().toLocaleDateString('en-US', { dateStyle: 'medium' }),
          uptimePercentage: 99.97,
          monitorsUp: 12,
          monitorsDown: 0,
          monitorsDegraded: 1,
          monitorsTotal: 13,
          metrics: [
            { label: 'Avg CPU Usage', value: '42%', changePercent: '-2%', changeDirection: 'down' },
            { label: 'Avg Memory Usage', value: '61%', changePercent: '+3%', changeDirection: 'up' },
            { label: 'Error Rate', value: '0.12%', changePercent: '-0.03%', changeDirection: 'down' },
            { label: 'P95 Latency', value: '185ms', changePercent: '+8ms', changeDirection: 'up' },
          ],
          responseTimeDistribution: [
            { label: '< 100ms', count: '5,234', percentage: 52, color: '#16a34a' },
            { label: '100-200ms', count: '2,891', percentage: 29, color: '#22c55e' },
            { label: '200-500ms', count: '1,456', percentage: 15, color: '#d97706' },
            { label: '> 500ms', count: '419', percentage: 4, color: '#dc2626' },
          ],
          topAlerts: [],
        },
      );
      return {
        ok: result.success,
        connected,
        messageId: result.messageId,
        message: result.success
          ? `Test email sent to ${recipient}`
          : `Failed to send: ${result.error}`,
      };
    } catch (error) {
      this.logger.error(`Test SMTP send failed: ${error instanceof Error ? error.message : String(error)}`);
      return {
        ok: false,
        connected,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * POST /reports/definitions/:id/send-email
   * Manually trigger email dispatch for the latest completed execution of a report definition.
   * Body: { executionId?: string, recipients?: string[] }
   */
  @ApiOperation({ summary: 'Manually dispatch the latest report execution email' })
  @ApiParam({ name: 'id', description: 'Report definition UUID' })
  @ApiResponse({ status: 202, description: 'Email dispatch triggered' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Report definition not found' })
  @Post('definitions/:id/send-email')
  @RequirePermissions('reports:write')
  @HttpCode(HttpStatus.ACCEPTED)
  async sendReportEmail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body?: { executionId?: string; recipients?: string[] },
  ) {
    // Simply re-trigger report generation which will send email on completion
    const result = await this.commandBus.execute(
      new GenerateReportCommand(
        id,
        this.getOrgId(user),
        'manual',
        this.getUserId(user),
      ),
    );
    return {
      ok: true,
      message: 'Report generated and email dispatch triggered for configured recipients.',
      executionId: result?.id,
    };
  }
}
