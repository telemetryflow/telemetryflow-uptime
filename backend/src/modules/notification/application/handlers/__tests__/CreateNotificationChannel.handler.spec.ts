import { ConflictException } from '@nestjs/common';
import { CreateNotificationChannelHandler } from '../CreateNotificationChannel.handler';
import { CreateNotificationChannelCommand } from '../../commands/CreateNotificationChannel.command';
import { NotificationChannelRepository } from '../../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../../infrastructure/entities/NotificationChannel.entity';

const makeRepo = (): jest.Mocked<NotificationChannelRepository> =>
  ({
    findByType: jest.fn(),
    findByOrganizationId: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>);

function makeEntity(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: 'chan-uuid',
    organizationId: 'org-1',
    name: 'My Slack',
    type: 'slack',
    config: { webhookUrl: 'https://hooks.slack.com/xxx' },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as NotificationChannelEntity;
}

const baseCommand = new CreateNotificationChannelCommand(
  'org-1',
  'My Slack',
  'slack',
  { webhookUrl: 'https://hooks.slack.com/xxx' },
  true,
  'user-1',
);

describe('CreateNotificationChannelHandler', () => {
  it('should create a channel and return a DTO when no name conflict exists', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([]);
    const created = makeEntity();
    repo.create.mockResolvedValue(created);

    const handler = new CreateNotificationChannelHandler(repo);
    const result = await handler.execute(baseCommand);

    expect(repo.findByType).toHaveBeenCalledWith('org-1', 'slack');
    expect(repo.create).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('My Slack');
    expect(result.type).toBe('slack');
    expect(result.verified).toBe(false);
  });

  it('should set verified to false on the new entity regardless of command input', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([]);
    const created = makeEntity({ verified: false });
    repo.create.mockResolvedValue(created);

    const handler = new CreateNotificationChannelHandler(repo);
    await handler.execute(baseCommand);

    const createArg = (repo.create as jest.Mock).mock.calls[0][0];
    expect(createArg.verified).toBe(false);
  });

  it('should throw ConflictException when a channel with the same name already exists', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([makeEntity()]);

    const handler = new CreateNotificationChannelHandler(repo);
    await expect(handler.execute(baseCommand)).rejects.toThrow(ConflictException);
  });

  it('should not create when a duplicate name is found even among multiple existing channels', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([
      makeEntity({ name: 'Other Channel' }),
      makeEntity({ name: 'My Slack' }),
    ]);

    const handler = new CreateNotificationChannelHandler(repo);
    await expect(handler.execute(baseCommand)).rejects.toThrow(ConflictException);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('should allow creation if existing channels have different names', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([makeEntity({ name: 'Other Channel' })]);
    const created = makeEntity();
    repo.create.mockResolvedValue(created);

    const handler = new CreateNotificationChannelHandler(repo);
    const result = await handler.execute(baseCommand);
    expect(result.id).toBe(created.id);
  });

  it('should map all entity fields to the response DTO', async () => {
    const now = new Date('2026-06-01T00:00:00Z');
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([]);
    const entity = makeEntity({ createdAt: now, updatedAt: now });
    repo.create.mockResolvedValue(entity);

    const handler = new CreateNotificationChannelHandler(repo);
    const dto = await handler.execute(baseCommand);

    expect(dto.organizationId).toBe('org-1');
    expect(dto.config).toEqual({ webhookUrl: 'https://hooks.slack.com/*****' });
    expect(dto.lastTestedAt).toBeNull();
    expect(dto.createdAt).toEqual(now);
    expect(dto.updatedAt).toEqual(now);
  });
});
