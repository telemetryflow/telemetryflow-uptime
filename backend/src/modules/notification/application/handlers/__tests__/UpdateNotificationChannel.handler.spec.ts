import { NotFoundException } from '@nestjs/common';
import { UpdateNotificationChannelHandler } from '../UpdateNotificationChannel.handler';
import { UpdateNotificationChannelCommand } from '../../commands/UpdateNotificationChannel.command';
import { NotificationChannelRepository } from '../../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../../infrastructure/entities/NotificationChannel.entity';

const makeRepo = (): jest.Mocked<NotificationChannelRepository> =>
  ({
    findById: jest.fn(),
    findByOrganizationId: jest.fn(),
    findByType: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>);

function makeEntity(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: 'chan-x',
    organizationId: 'org-1',
    name: 'Webhook Alert',
    type: 'webhook',
    config: { webhookUrl: 'https://hooks.example.com' },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as NotificationChannelEntity;
}

describe('UpdateNotificationChannelHandler', () => {
  it('should update the channel and return the updated DTO', async () => {
    const repo = makeRepo();
    const original = makeEntity();
    const updated = makeEntity({ name: 'Renamed Webhook', enabled: false });

    repo.findById
      .mockResolvedValueOnce(original)  // existence check
      .mockResolvedValueOnce(updated);  // re-fetch after update
    repo.update.mockResolvedValue(undefined);

    const handler = new UpdateNotificationChannelHandler(repo);
    const command = new UpdateNotificationChannelCommand(
      'chan-x',
      'org-1',
      'Renamed Webhook',
      undefined,
      false,
    );
    const result = await handler.execute(command);

    expect(repo.update).toHaveBeenCalledWith('chan-x', expect.objectContaining({ name: 'Renamed Webhook', enabled: false }));
    expect(result.name).toBe('Renamed Webhook');
    expect(result.enabled).toBe(false);
  });

  it('should only include defined fields in the patch object', async () => {
    const repo = makeRepo();
    const entity = makeEntity();
    repo.findById.mockResolvedValue(entity);
    repo.update.mockResolvedValue(undefined);

    const handler = new UpdateNotificationChannelHandler(repo);
    // Only name is defined, config and enabled are undefined
    const command = new UpdateNotificationChannelCommand('chan-x', 'org-1', 'New Name');
    await handler.execute(command);

    const patch = (repo.update as jest.Mock).mock.calls[0][1];
    expect(patch).toHaveProperty('name', 'New Name');
    expect(patch).not.toHaveProperty('config');
    expect(patch).not.toHaveProperty('enabled');
  });

  it('should throw NotFoundException when the channel does not exist', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(null);

    const handler = new UpdateNotificationChannelHandler(repo);
    const command = new UpdateNotificationChannelCommand('ghost-id', 'org-1', 'X');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when the channel belongs to a different org', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity({ organizationId: 'org-other' }));

    const handler = new UpdateNotificationChannelHandler(repo);
    const command = new UpdateNotificationChannelCommand('chan-x', 'org-1', 'X');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should re-fetch the entity after update to return fresh data', async () => {
    const repo = makeRepo();
    const original = makeEntity();
    const refreshed = makeEntity({ name: 'Updated', updatedAt: new Date('2026-06-15') });
    repo.findById
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(refreshed);
    repo.update.mockResolvedValue(undefined);

    const handler = new UpdateNotificationChannelHandler(repo);
    const command = new UpdateNotificationChannelCommand('chan-x', 'org-1', 'Updated');
    const result = await handler.execute(command);

    expect(repo.findById).toHaveBeenCalledTimes(2);
    expect(result.name).toBe('Updated');
    expect(result.updatedAt).toEqual(new Date('2026-06-15'));
  });

  it('should include config in patch when config is provided in command', async () => {
    const repo = makeRepo();
    const entity = makeEntity();
    const newConfig = { webhookUrl: 'https://new.example.com' };
    const updated = makeEntity({ config: newConfig });
    repo.findById
      .mockResolvedValueOnce(entity)
      .mockResolvedValueOnce(updated);
    repo.update.mockResolvedValue(undefined);

    const handler = new UpdateNotificationChannelHandler(repo);
    const command = new UpdateNotificationChannelCommand('chan-x', 'org-1', undefined, newConfig);
    const result = await handler.execute(command);

    const patch = (repo.update as jest.Mock).mock.calls[0][1];
    expect(patch).toHaveProperty('config', newConfig);
    expect(result.config).toEqual({ webhookUrl: 'https://new.example.com/*****' });
  });
});
