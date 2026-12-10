/**
 * Unit tests for SendNotificationHandler
 *
 * Covers: email dispatch, webhook dispatch, disabled channel guard,
 * channel-not-found guard, failed send logging.
 *
 * All external dependencies (repositories, email provider) are fully mocked.
 */

import { NotFoundException, BadRequestException } from '@nestjs/common';
import {
  SendNotificationHandler,
  SendNotificationResult,
} from '../application/handlers/SendNotification.handler';
import { SendNotificationCommand } from '../application/commands/SendNotification.command';
import { NotificationChannelEntity } from '../infrastructure/entities/NotificationChannel.entity';
import { NotificationChannelRepository } from '../infrastructure/repositories/NotificationChannelRepository';
import { NotificationLogRepository } from '../infrastructure/repositories/NotificationLogRepository';
import { IEmailProvider, EmailResult } from '../infrastructure/providers/IEmailProvider';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-notif-001';
const CHANNEL_ID = 'chan-001';

function makeEmailChannel(
  overrides: Partial<NotificationChannelEntity> = {},
): NotificationChannelEntity {
  return {
    id: CHANNEL_ID,
    organizationId: ORG_ID,
    name: 'Ops Email',
    type: 'email',
    config: { recipients: ['ops@example.com'] },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  };
}

function makeCommand(
  overrides: Partial<SendNotificationCommand> = {},
): SendNotificationCommand {
  return new SendNotificationCommand(
    overrides.organizationId ?? ORG_ID,
    overrides.channelId ?? CHANNEL_ID,
    overrides.channelType ?? 'email',
    overrides.subject ?? 'Test alert',
    overrides.body ?? '<p>Alert body</p>',
    overrides.templateName,
    overrides.templateData,
    overrides.metadata,
  );
}

// ─── Mocks ───────────────────────────────────────────────────────────────────

function buildMocks() {
  const channelRepo = {
    findById: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>;

  const logRepo = {
    create: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<NotificationLogRepository>;

  const emailProvider: jest.Mocked<IEmailProvider> = {
    send: jest.fn<Promise<EmailResult>, Parameters<IEmailProvider['send']>>(),
    verify: jest.fn<Promise<boolean>, []>(),
  };

  const handler = new SendNotificationHandler(
    channelRepo,
    logRepo,
    emailProvider,
  );

  return { channelRepo, logRepo, emailProvider, handler };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('SendNotificationHandler', () => {
  let mocks: ReturnType<typeof buildMocks>;

  beforeEach(() => {
    jest.clearAllMocks();
    mocks = buildMocks();
  });

  // ── Channel not found ────────────────────────────────────────────────────

  describe('when channel does not exist', () => {
    it('throws NotFoundException and does not log', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(null);

      // Act & Assert
      await expect(
        mocks.handler.execute(makeCommand({ channelId: 'missing' })),
      ).rejects.toThrow(NotFoundException);

      expect(mocks.logRepo.create).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when channel belongs to a different org', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(
        makeEmailChannel({ organizationId: 'org-other' }),
      );

      // Act & Assert
      await expect(mocks.handler.execute(makeCommand())).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ── Disabled channel ─────────────────────────────────────────────────────

  describe('when channel is disabled', () => {
    it('throws BadRequestException and does not log', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(
        makeEmailChannel({ enabled: false }),
      );

      // Act & Assert
      await expect(mocks.handler.execute(makeCommand())).rejects.toThrow(
        BadRequestException,
      );

      expect(mocks.logRepo.create).not.toHaveBeenCalled();
    });
  });

  // ── Successful email send ────────────────────────────────────────────────

  describe('when sending via email channel', () => {
    it('calls emailProvider.send with correct recipients and logs status=sent', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(makeEmailChannel());
      mocks.emailProvider.send.mockResolvedValueOnce({ success: true, messageId: 'msg-001' });

      const command = makeCommand({ channelType: 'email' });

      // Act
      const result: SendNotificationResult = await mocks.handler.execute(command);

      // Assert
      expect(mocks.emailProvider.send).toHaveBeenCalledWith({
        to: ['ops@example.com'],
        subject: command.subject,
        html: command.body,
      });
      expect(result.status).toBe('sent');
      expect(result.channelType).toBe('email');
      expect(typeof result.logId).toBe('string');

      expect(mocks.logRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: ORG_ID,
          type: 'email',
          status: 'sent',
          errorMessage: null,
        }),
      );
    });

    it('logs status=failed when emailProvider.send throws', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(makeEmailChannel());
      mocks.emailProvider.send.mockRejectedValueOnce(new Error('SMTP timeout'));

      // Act
      const result = await mocks.handler.execute(makeCommand());

      // Assert
      expect(result.status).toBe('failed');
      expect(mocks.logRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'failed',
          errorMessage: 'SMTP timeout',
        }),
      );
    });
  });

  // ── Webhook channel ──────────────────────────────────────────────────────

  describe('when sending via webhook channel', () => {
    beforeEach(() => {
      // Mock global fetch
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
      } as Response);
    });

    it('posts JSON to the webhookUrl and logs status=sent', async () => {
      // Arrange
      const webhookUrl = 'https://hooks.example.com/telemetryflow';
      mocks.channelRepo.findById.mockResolvedValueOnce(
        makeEmailChannel({
          type: 'webhook',
          config: { webhookUrl },
        }),
      );

      const command = makeCommand({ channelType: 'webhook' });

      // Act
      const result = await mocks.handler.execute(command);

      // Assert
      expect(global.fetch).toHaveBeenCalledWith(
        webhookUrl,
        expect.objectContaining({ method: 'POST' }),
      );
      expect(result.status).toBe('sent');
    });

    it('logs status=failed when webhook returns non-2xx', async () => {
      // Arrange
      mocks.channelRepo.findById.mockResolvedValueOnce(
        makeEmailChannel({
          type: 'webhook',
          config: { webhookUrl: 'https://hooks.example.com/fail' },
        }),
      );
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 } as Response);

      // Act
      const result = await mocks.handler.execute(makeCommand({ channelType: 'webhook' }));

      // Assert
      expect(result.status).toBe('failed');
      expect(mocks.logRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'failed' }),
      );
    });
  });
});
