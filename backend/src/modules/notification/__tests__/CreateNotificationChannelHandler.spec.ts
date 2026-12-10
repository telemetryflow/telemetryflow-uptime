/**
 * Unit tests for CreateNotificationChannelHandler
 *
 * Covers: successful creation, name conflict detection, all channel types.
 * TypeORM repository is fully mocked — no real DB.
 */

import { ConflictException } from '@nestjs/common';
import { CreateNotificationChannelHandler } from '../application/handlers/CreateNotificationChannel.handler';
import { CreateNotificationChannelCommand } from '../application/commands/CreateNotificationChannel.command';
import { NotificationChannelRepository } from '../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../infrastructure/entities/NotificationChannel.entity';
import { NotificationChannelResponseDto } from '../application/dto/NotificationChannelResponse.dto';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-create-001';

function makeChannel(
  overrides: Partial<NotificationChannelEntity> = {},
): NotificationChannelEntity {
  return {
    id: 'chan-new-001',
    organizationId: ORG_ID,
    name: 'Ops Slack',
    type: 'slack',
    config: { webhookUrl: 'https://hooks.slack.com/services/T.../B.../xyz' },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeCommand(
  overrides: Partial<{
    organizationId: string;
    name: string;
    type: string;
    config: Record<string, unknown>;
    enabled: boolean;
  }> = {},
): CreateNotificationChannelCommand {
  return new CreateNotificationChannelCommand(
    overrides.organizationId ?? ORG_ID,
    overrides.name ?? 'Ops Slack',
    overrides.type ?? 'slack',
    overrides.config ?? { webhookUrl: 'https://hooks.slack.com/services/...' },
    overrides.enabled ?? true,
    'user-creator-001',
  );
}

// ─── Mock factory ─────────────────────────────────────────────────────────────

function buildMockRepo(existingChannels: NotificationChannelEntity[] = []) {
  return {
    findByType: jest.fn().mockResolvedValue(existingChannels),
    create: jest
      .fn()
      .mockImplementation((data: Partial<NotificationChannelEntity>) =>
        Promise.resolve(makeChannel(data)),
      ),
  } as unknown as jest.Mocked<NotificationChannelRepository>;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('CreateNotificationChannelHandler', () => {
  // ── Successful creation ───────────────────────────────────────────────────

  describe('when no channel with the same name exists', () => {
    it('creates and returns a NotificationChannelResponseDto', async () => {
      // Arrange
      const repo = buildMockRepo([]);
      const handler = new CreateNotificationChannelHandler(repo);
      const command = makeCommand();

      // Act
      const result: NotificationChannelResponseDto = await handler.execute(command);

      // Assert
      expect(repo.findByType).toHaveBeenCalledWith(ORG_ID, 'slack');
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          name: 'Ops Slack',
          type: 'slack',
          enabled: true,
          verified: false,
          lastTestedAt: null,
        }),
      );
      expect(result.organizationId).toBe(ORG_ID);
      expect(result.type).toBe('slack');
      expect(result.verified).toBe(false);
    });

    it('generates a UUID id for the new channel', async () => {
      // Arrange
      const repo = buildMockRepo([]);
      const handler = new CreateNotificationChannelHandler(repo);

      // Act
      await handler.execute(makeCommand());

      // Assert — create was called with a valid UUID
      const createArg = (repo.create as jest.Mock).mock.calls[0][0] as Partial<NotificationChannelEntity>;
      expect(createArg.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });
  });

  // ── Conflict detection ────────────────────────────────────────────────────

  describe('when a channel with the same name already exists', () => {
    it('throws ConflictException and does not call create()', async () => {
      // Arrange
      const existing = makeChannel({ name: 'Ops Slack', type: 'slack' });
      const repo = buildMockRepo([existing]);
      const handler = new CreateNotificationChannelHandler(repo);
      const command = makeCommand({ name: 'Ops Slack' });

      // Act & Assert
      await expect(handler.execute(command)).rejects.toThrow(ConflictException);
      expect(repo.create).not.toHaveBeenCalled();
    });

    it('does not conflict when names differ even within the same type', async () => {
      // Arrange
      const existing = makeChannel({ name: 'Ops Slack #general', type: 'slack' });
      const repo = buildMockRepo([existing]);
      const handler = new CreateNotificationChannelHandler(repo);
      const command = makeCommand({ name: 'Ops Slack #incidents' });

      // Act
      const result = await handler.execute(command);

      // Assert
      expect(repo.create).toHaveBeenCalledTimes(1);
      expect(result).toBeDefined();
    });
  });

  // ── Channel types ─────────────────────────────────────────────────────────

  describe.each([
    ['email', { recipients: ['ops@example.com'] }],
    ['slack', { webhookUrl: 'https://hooks.slack.com/...' }],
    ['webhook', { webhookUrl: 'https://hooks.example.com/tfo' }],
    ['pagerduty', { integrationKey: 'pk_xxx' }],
    ['teams', { webhookUrl: 'https://outlook.office.com/webhook/...' }],
  ])('when creating a %s channel', (type, config) => {
    it('persists the channel with the correct type', async () => {
      // Arrange
      const repo = buildMockRepo([]);
      const handler = new CreateNotificationChannelHandler(repo);
      const command = makeCommand({ type, config });

      // Act
      await handler.execute(command);

      // Assert
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ type }),
      );
    });
  });

  // ── disabled channel creation ─────────────────────────────────────────────

  describe('when enabled=false is passed', () => {
    it('creates the channel in disabled state', async () => {
      // Arrange
      const repo = buildMockRepo([]);
      const handler = new CreateNotificationChannelHandler(repo);
      const command = makeCommand({ enabled: false });

      // Act
      await handler.execute(command);

      // Assert
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ enabled: false }),
      );
    });
  });
});
