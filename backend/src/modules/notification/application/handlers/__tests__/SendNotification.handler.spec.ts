import { NotFoundException, BadRequestException } from '@nestjs/common';
import { SendNotificationHandler } from '../SendNotification.handler';
import { SendNotificationCommand } from '../../commands/SendNotification.command';
import { NotificationChannelRepository } from '../../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationLogRepository } from '../../../infrastructure/repositories/NotificationLogRepository';
import {
  IEmailProvider,
  EmailResult,
} from '../../../infrastructure/providers/IEmailProvider';
import { NotificationChannelEntity } from '../../../infrastructure/entities/NotificationChannel.entity';

// Stub global fetch so webhook/pagerduty tests don't hit the network
const mockFetch = jest.fn();
global.fetch = mockFetch as unknown as typeof fetch;

const makeChannelRepo = (): jest.Mocked<NotificationChannelRepository> =>
  ({
    findById: jest.fn(),
    findByOrganizationId: jest.fn(),
    findByType: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>);

const makeLogRepo = (): jest.Mocked<NotificationLogRepository> =>
  ({
    create: jest.fn().mockResolvedValue(undefined),
    findById: jest.fn(),
  } as unknown as jest.Mocked<NotificationLogRepository>);

const makeEmailProvider = (): jest.Mocked<IEmailProvider> => ({
  send: jest.fn().mockResolvedValue({ success: true, messageId: 'msg-ok' } as EmailResult),
  verify: jest.fn().mockResolvedValue(true),
});

function makeChannel(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: 'chan-1',
    organizationId: 'org-1',
    name: 'Ops Email',
    type: 'email',
    config: { recipients: ['ops@test.com'] },
    enabled: true,
    verified: true,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as NotificationChannelEntity;
}

const baseCommand = new SendNotificationCommand(
  'org-1',
  'chan-1',
  'email',
  'Alert: CPU High',
  '<p>CPU exceeded 90%</p>',
);

describe('SendNotificationHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should send via email provider and log with status "sent" on success', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();

    channelRepo.findById.mockResolvedValue(makeChannel());

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    const result = await handler.execute(baseCommand);

    expect(emailProvider.send).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('sent');
    expect(result.channelType).toBe('email');
    expect(typeof result.logId).toBe('string');
  });

  it('should create a notification log entry with status "sent" on success', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();

    channelRepo.findById.mockResolvedValue(makeChannel());

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    await handler.execute(baseCommand);

    const logArg = (logRepo.create as jest.Mock).mock.calls[0][0];
    expect(logArg.status).toBe('sent');
    expect(logArg.sentAt).toBeInstanceOf(Date);
    expect(logArg.errorMessage).toBeNull();
    expect(logArg.organizationId).toBe('org-1');
    expect(logArg.subject).toBe('Alert: CPU High');
  });

  it('should log status "failed" and set errorMessage when provider throws', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();
    (emailProvider.send as jest.Mock).mockRejectedValueOnce(new Error('SMTP down'));

    channelRepo.findById.mockResolvedValue(makeChannel());

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    const result = await handler.execute(baseCommand);

    expect(result.status).toBe('failed');
    const logArg = (logRepo.create as jest.Mock).mock.calls[0][0];
    expect(logArg.status).toBe('failed');
    expect(logArg.errorMessage).toContain('SMTP down');
    expect(logArg.sentAt).toBeNull();
  });

  it('should throw NotFoundException when the channel does not exist', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();
    channelRepo.findById.mockResolvedValue(null);

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    await expect(handler.execute(baseCommand)).rejects.toThrow(NotFoundException);
    expect(logRepo.create).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when the channel belongs to a different org', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();
    channelRepo.findById.mockResolvedValue(makeChannel({ organizationId: 'org-other' }));

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    await expect(handler.execute(baseCommand)).rejects.toThrow(NotFoundException);
  });

  it('should throw BadRequestException when the channel is disabled', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();
    channelRepo.findById.mockResolvedValue(makeChannel({ enabled: false }));

    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    await expect(handler.execute(baseCommand)).rejects.toThrow(BadRequestException);
    expect(emailProvider.send).not.toHaveBeenCalled();
    expect(logRepo.create).not.toHaveBeenCalled();
  });

  it('should dispatch via fetch for webhook channels and log success', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();

    const webhookChannel = makeChannel({
      type: 'webhook',
      config: { webhookUrl: 'https://hooks.example.com/alert' },
    });
    channelRepo.findById.mockResolvedValue(webhookChannel);
    mockFetch.mockResolvedValueOnce({ ok: true, status: 200 });

    const command = new SendNotificationCommand(
      'org-1',
      'chan-1',
      'webhook',
      'Alert Subject',
      'Alert Body',
    );
    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    const result = await handler.execute(command);

    expect(mockFetch).toHaveBeenCalledWith(
      'https://hooks.example.com/alert',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(result.status).toBe('sent');
    expect(emailProvider.send).not.toHaveBeenCalled();
  });

  it('should log failure and return failed status when webhook returns non-ok response', async () => {
    const channelRepo = makeChannelRepo();
    const logRepo = makeLogRepo();
    const emailProvider = makeEmailProvider();

    channelRepo.findById.mockResolvedValue(
      makeChannel({ type: 'webhook', config: { webhookUrl: 'https://fail.example.com' } }),
    );
    mockFetch.mockResolvedValueOnce({ ok: false, status: 503 });

    const command = new SendNotificationCommand('org-1', 'chan-1', 'webhook', 'Subj', 'Body');
    const handler = new SendNotificationHandler(channelRepo, logRepo, emailProvider);
    const result = await handler.execute(command);

    expect(result.status).toBe('failed');
    const logArg = (logRepo.create as jest.Mock).mock.calls[0][0];
    expect(logArg.errorMessage).toContain('503');
  });
});
