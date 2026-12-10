/**
 * Unit tests for NotificationController
 *
 * Verifies that each route delegates the correct command or query
 * to the CommandBus / QueryBus. Guards and Swagger decorators are
 * stripped — this spec focuses on route orchestration logic only.
 *
 * All bus calls are mocked.
 */

import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { NotificationController } from '../presentation/Notification.controller';
import { CreateNotificationChannelCommand } from '../application/commands/CreateNotificationChannel.command';
import { UpdateNotificationChannelCommand } from '../application/commands/UpdateNotificationChannel.command';
import { DeleteNotificationChannelCommand } from '../application/commands/DeleteNotificationChannel.command';
import { SendNotificationCommand } from '../application/commands/SendNotification.command';
import { ListNotificationChannelsQuery } from '../application/queries/ListNotificationChannels.query';
import { GetNotificationChannelQuery } from '../application/queries/GetNotificationChannel.query';
import { CreateNotificationChannelDto } from '../application/dto/CreateNotificationChannel.dto';
import { UpdateNotificationChannelDto } from '../application/dto/UpdateNotificationChannel.dto';
import { SendNotificationDto } from '../application/dto/SendNotification.dto';
import { AuthenticatedUser } from '@/modules/auth/interfaces/jwt-payload.interface';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-ctrl-001';
const CHANNEL_ID = 'chan-ctrl-001';
const USER_ID = 'user-ctrl-001';

const mockUser: AuthenticatedUser = {
  userId: USER_ID,
  email: 'admin@example.com',
  organizationId: ORG_ID,
  roles: ['Administrator'],
  permissions: ['notifications:read', 'notifications:create', 'notifications:update', 'notifications:delete', 'notifications:send'],
} as unknown as AuthenticatedUser;

function makeChannelDto(
  overrides: Partial<CreateNotificationChannelDto> = {},
): CreateNotificationChannelDto {
  const dto = new CreateNotificationChannelDto();
  dto.name = overrides.name ?? 'Ops Slack';
  dto.type = overrides.type ?? 'slack';
  dto.config = overrides.config ?? { webhookUrl: 'https://hooks.slack.com/...' };
  dto.enabled = overrides.enabled ?? true;
  return dto;
}

// ─── Mock buses ──────────────────────────────────────────────────────────────

function buildBuses() {
  const commandBus = { execute: jest.fn() } as unknown as jest.Mocked<CommandBus>;
  const queryBus = { execute: jest.fn() } as unknown as jest.Mocked<QueryBus>;
  const controller = new NotificationController(commandBus, queryBus);
  return { commandBus, queryBus, controller };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('NotificationController', () => {
  let buses: ReturnType<typeof buildBuses>;

  beforeEach(() => {
    jest.clearAllMocks();
    buses = buildBuses();
  });

  // ── listChannels ──────────────────────────────────────────────────────────

  describe('GET /notifications/channels', () => {
    it('executes ListNotificationChannelsQuery with org and no filters', async () => {
      // Arrange
      buses.queryBus.execute.mockResolvedValueOnce([]);

      // Act
      const result = await buses.controller.listChannels(mockUser);

      // Assert
      expect(buses.queryBus.execute).toHaveBeenCalledWith(
        expect.any(ListNotificationChannelsQuery),
      );
      const query: ListNotificationChannelsQuery = (buses.queryBus.execute as jest.Mock).mock
        .calls[0][0];
      expect(query.organizationId).toBe(ORG_ID);
      expect(query.enabled).toBeUndefined();
      expect(query.type).toBeUndefined();
      expect(result).toEqual([]);
    });

    it('passes enabled=true filter when query param is "true"', async () => {
      // Arrange
      buses.queryBus.execute.mockResolvedValueOnce([]);

      // Act
      await buses.controller.listChannels(mockUser, 'true');

      // Assert
      const query: ListNotificationChannelsQuery = (buses.queryBus.execute as jest.Mock).mock
        .calls[0][0];
      expect(query.enabled).toBe(true);
    });

    it('passes enabled=false filter when query param is "false"', async () => {
      // Arrange
      buses.queryBus.execute.mockResolvedValueOnce([]);

      // Act
      await buses.controller.listChannels(mockUser, 'false');

      // Assert
      const query: ListNotificationChannelsQuery = (buses.queryBus.execute as jest.Mock).mock
        .calls[0][0];
      expect(query.enabled).toBe(false);
    });

    it('passes type filter when provided', async () => {
      // Arrange
      buses.queryBus.execute.mockResolvedValueOnce([]);

      // Act
      await buses.controller.listChannels(mockUser, undefined, 'slack');

      // Assert
      const query: ListNotificationChannelsQuery = (buses.queryBus.execute as jest.Mock).mock
        .calls[0][0];
      expect(query.type).toBe('slack');
    });
  });

  // ── getChannel ────────────────────────────────────────────────────────────

  describe('GET /notifications/channels/:id', () => {
    it('executes GetNotificationChannelQuery with id and org', async () => {
      // Arrange
      buses.queryBus.execute.mockResolvedValueOnce({ id: CHANNEL_ID });

      // Act
      const result = await buses.controller.getChannel(mockUser, CHANNEL_ID);

      // Assert
      expect(buses.queryBus.execute).toHaveBeenCalledWith(
        expect.any(GetNotificationChannelQuery),
      );
      const query: GetNotificationChannelQuery = (buses.queryBus.execute as jest.Mock).mock
        .calls[0][0];
      expect(query.id).toBe(CHANNEL_ID);
      expect(query.organizationId).toBe(ORG_ID);
      expect(result).toEqual({ id: CHANNEL_ID });
    });
  });

  // ── createChannel ─────────────────────────────────────────────────────────

  describe('POST /notifications/channels', () => {
    it('executes CreateNotificationChannelCommand with org, name, type, config', async () => {
      // Arrange
      buses.commandBus.execute.mockResolvedValueOnce({ id: CHANNEL_ID });
      const dto = makeChannelDto();

      // Act
      await buses.controller.createChannel(mockUser, dto);

      // Assert
      expect(buses.commandBus.execute).toHaveBeenCalledWith(
        expect.any(CreateNotificationChannelCommand),
      );
      const cmd: CreateNotificationChannelCommand = (buses.commandBus.execute as jest.Mock)
        .mock.calls[0][0];
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.name).toBe('Ops Slack');
      expect(cmd.type).toBe('slack');
      expect(cmd.config).toEqual(dto.config);
      expect(cmd.enabled).toBe(true);
      expect(cmd.createdBy).toBe(USER_ID);
    });

    it('defaults enabled to true when dto.enabled is undefined', async () => {
      // Arrange
      buses.commandBus.execute.mockResolvedValueOnce({ id: CHANNEL_ID });
      const dto = makeChannelDto({ enabled: undefined });

      // Act
      await buses.controller.createChannel(mockUser, dto);

      // Assert
      const cmd: CreateNotificationChannelCommand = (buses.commandBus.execute as jest.Mock)
        .mock.calls[0][0];
      expect(cmd.enabled).toBe(true);
    });
  });

  // ── updateChannel ─────────────────────────────────────────────────────────

  describe('PUT /notifications/channels/:id', () => {
    it('executes UpdateNotificationChannelCommand with correct fields', async () => {
      // Arrange
      buses.commandBus.execute.mockResolvedValueOnce({ id: CHANNEL_ID });
      const dto = new UpdateNotificationChannelDto();
      dto.enabled = false;

      // Act
      await buses.controller.updateChannel(mockUser, CHANNEL_ID, dto);

      // Assert
      const cmd: UpdateNotificationChannelCommand = (buses.commandBus.execute as jest.Mock)
        .mock.calls[0][0];
      expect(cmd.id).toBe(CHANNEL_ID);
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.enabled).toBe(false);
    });
  });

  // ── deleteChannel ─────────────────────────────────────────────────────────

  describe('DELETE /notifications/channels/:id', () => {
    it('executes DeleteNotificationChannelCommand with id and org', async () => {
      // Arrange
      buses.commandBus.execute.mockResolvedValueOnce(undefined);

      // Act
      await buses.controller.deleteChannel(mockUser, CHANNEL_ID);

      // Assert
      const cmd: DeleteNotificationChannelCommand = (buses.commandBus.execute as jest.Mock)
        .mock.calls[0][0];
      expect(cmd.id).toBe(CHANNEL_ID);
      expect(cmd.organizationId).toBe(ORG_ID);
    });
  });

  // ── sendNotification ──────────────────────────────────────────────────────

  describe('POST /notifications/send', () => {
    it('executes SendNotificationCommand with all fields from dto', async () => {
      // Arrange
      buses.commandBus.execute.mockResolvedValueOnce({ logId: 'log-001', status: 'sent', channelType: 'slack' });

      const dto = new SendNotificationDto();
      dto.channelId = CHANNEL_ID;
      dto.channelType = 'slack';
      dto.subject = 'CPU critical';
      dto.body = 'CPU is at 99%';
      dto.metadata = { alertId: 'alr-001' };

      // Act
      const result = await buses.controller.sendNotification(mockUser, dto);

      // Assert
      expect(buses.commandBus.execute).toHaveBeenCalledWith(
        expect.any(SendNotificationCommand),
      );
      const cmd: SendNotificationCommand = (buses.commandBus.execute as jest.Mock)
        .mock.calls[0][0];
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.channelId).toBe(CHANNEL_ID);
      expect(cmd.subject).toBe('CPU critical');
      expect(cmd.metadata).toEqual({ alertId: 'alr-001' });
      expect(result).toEqual({ logId: 'log-001', status: 'sent', channelType: 'slack' });
    });
  });
});
