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
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { RequirePermissions } from '@/modules/auth/decorators/permissions.decorator';
import { CurrentUser } from '@/modules/auth/presentation/decorators/current-user.decorator';
import { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';

import {
  CreateNotificationChannelCommand,
  UpdateNotificationChannelCommand,
  DeleteNotificationChannelCommand,
  SendNotificationCommand,
} from '../application/commands';
import {
  ListNotificationChannelsQuery,
  GetNotificationChannelQuery,
  ListNotificationTemplatesQuery,
  GetNotificationTemplateQuery,
} from '../application/queries';
import {
  CreateNotificationChannelDto,
  UpdateNotificationChannelDto,
  NotificationChannelResponseDto,
  NotificationTemplateResponseDto,
  SendNotificationDto,
} from '../application/dto';
import { SendNotificationResult } from '../application/handlers/SendNotification.handler';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller('notifications')
export class NotificationController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  // ── Channels ─────────────────────────────────────────────────────────────────

  @Get('channels')
  @RequirePermissions('notifications:read')
  @ApiOperation({
    summary: 'List notification channels',
    description: 'Returns all notification channels for the authenticated organization.',
  })
  @ApiQuery({ name: 'enabled', required: false, type: Boolean })
  @ApiQuery({ name: 'type', required: false, type: String, description: 'Filter by channel type (email, slack, webhook, pagerduty, teams)' })
  @ApiResponse({ status: 200, description: 'Channel list', type: [NotificationChannelResponseDto] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listChannels(
    @CurrentUser() user: AuthenticatedUser,
    @Query('enabled') enabled?: string,
    @Query('type') type?: string,
  ): Promise<NotificationChannelResponseDto[]> {
    const enabledFilter =
      enabled === undefined ? undefined : enabled === 'true';

    return this.queryBus.execute(
      new ListNotificationChannelsQuery(user.organizationId, enabledFilter, type),
    );
  }

  @Get('channels/:id')
  @RequirePermissions('notifications:read')
  @ApiOperation({
    summary: 'Get a notification channel',
    description: 'Returns a single notification channel by ID.',
  })
  @ApiParam({ name: 'id', description: 'Channel UUID' })
  @ApiResponse({ status: 200, description: 'Channel detail', type: NotificationChannelResponseDto })
  @ApiResponse({ status: 404, description: 'Channel not found' })
  async getChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<NotificationChannelResponseDto> {
    return this.queryBus.execute(
      new GetNotificationChannelQuery(id, user.organizationId),
    );
  }

  @Post('channels')
  @RequirePermissions('notifications:create')
  @ApiOperation({
    summary: 'Create a notification channel',
    description: 'Creates a new notification channel for the organization (email, Slack, webhook, PagerDuty, Teams).',
  })
  @ApiResponse({ status: 201, description: 'Channel created', type: NotificationChannelResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid payload' })
  @ApiResponse({ status: 409, description: 'Channel name already exists' })
  async createChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateNotificationChannelDto,
  ): Promise<NotificationChannelResponseDto> {
    return this.commandBus.execute(
      new CreateNotificationChannelCommand(
        user.organizationId,
        dto.name,
        dto.type,
        dto.config,
        dto.enabled ?? true,
        user.userId,
      ),
    );
  }

  @Put('channels/:id')
  @RequirePermissions('notifications:update')
  @ApiOperation({
    summary: 'Update a notification channel',
    description: 'Updates name, config, or enabled state of an existing channel.',
  })
  @ApiParam({ name: 'id', description: 'Channel UUID' })
  @ApiResponse({ status: 200, description: 'Channel updated', type: NotificationChannelResponseDto })
  @ApiResponse({ status: 404, description: 'Channel not found' })
  async updateChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateNotificationChannelDto,
  ): Promise<NotificationChannelResponseDto> {
    return this.commandBus.execute(
      new UpdateNotificationChannelCommand(
        id,
        user.organizationId,
        dto.name,
        dto.config,
        dto.enabled,
      ),
    );
  }

  @Delete('channels/:id')
  @RequirePermissions('notifications:delete')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete a notification channel',
    description: 'Permanently deletes a notification channel.',
  })
  @ApiParam({ name: 'id', description: 'Channel UUID' })
  @ApiResponse({ status: 204, description: 'Channel deleted' })
  @ApiResponse({ status: 404, description: 'Channel not found' })
  async deleteChannel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ): Promise<void> {
    return this.commandBus.execute(
      new DeleteNotificationChannelCommand(id, user.organizationId),
    );
  }

  // ── Templates (catalog) ────────────────────────────────────────────────────

  @Get('templates')
  @RequirePermissions('notifications:read')
  @ApiOperation({
    summary: 'List notification templates',
    description:
      'Returns the notification-template catalog (system templates + the organization overrides): email/slack/webhook message bodies for auth, security, alert, uptime, report and billing emails.',
  })
  @ApiQuery({ name: 'category', required: false, type: String, description: 'auth | security | alert | uptime | report | billing' })
  @ApiQuery({ name: 'channel', required: false, type: String, description: 'email | slack | webhook' })
  @ApiQuery({ name: 'enabled', required: false, type: Boolean })
  @ApiResponse({ status: 200, description: 'Template catalog', type: [NotificationTemplateResponseDto] })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  async listTemplates(
    @CurrentUser() user: AuthenticatedUser,
    @Query('category') category?: string,
    @Query('channel') channel?: string,
    @Query('enabled') enabled?: string,
  ): Promise<NotificationTemplateResponseDto[]> {
    const enabledFilter =
      enabled === undefined ? undefined : enabled === 'true';

    return this.queryBus.execute(
      new ListNotificationTemplatesQuery(
        user.organizationId,
        category,
        channel,
        enabledFilter,
      ),
    );
  }

  @Get('templates/:idOrKey')
  @RequirePermissions('notifications:read')
  @ApiOperation({
    summary: 'Get a notification template',
    description: 'Returns a single notification template by UUID id or by its stable template key.',
  })
  @ApiParam({ name: 'idOrKey', description: 'Template UUID or stable key (e.g. welcome)' })
  @ApiResponse({ status: 200, description: 'Template detail', type: NotificationTemplateResponseDto })
  @ApiResponse({ status: 404, description: 'Template not found' })
  async getTemplate(
    @CurrentUser() user: AuthenticatedUser,
    @Param('idOrKey') idOrKey: string,
  ): Promise<NotificationTemplateResponseDto> {
    return this.queryBus.execute(
      new GetNotificationTemplateQuery(idOrKey, user.organizationId),
    );
  }

  // ── Send ─────────────────────────────────────────────────────────────────────

  @Post('send')
  @RequirePermissions('notifications:send')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Send a notification',
    description: 'Dispatches a notification through the specified channel and records it in the notification log.',
  })
  @ApiResponse({ status: 200, description: 'Notification dispatched' })
  @ApiResponse({ status: 400, description: 'Invalid payload or channel disabled' })
  @ApiResponse({ status: 404, description: 'Channel not found' })
  async sendNotification(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendNotificationDto,
  ): Promise<SendNotificationResult> {
    return this.commandBus.execute(
      new SendNotificationCommand(
        user.organizationId,
        dto.channelId,
        dto.channelType as SendNotificationCommand['channelType'],
        dto.subject,
        dto.body,
        dto.templateName,
        dto.templateData,
        dto.metadata,
      ),
    );
  }
}
