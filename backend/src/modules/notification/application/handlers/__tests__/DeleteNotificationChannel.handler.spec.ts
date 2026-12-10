import { NotFoundException } from '@nestjs/common';
import { DeleteNotificationChannelHandler } from '../DeleteNotificationChannel.handler';
import { DeleteNotificationChannelCommand } from '../../commands/DeleteNotificationChannel.command';
import { NotificationChannelRepository } from '../../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../../infrastructure/entities/NotificationChannel.entity';

const makeRepo = (): jest.Mocked<NotificationChannelRepository> =>
  ({
    findById: jest.fn(),
    delete: jest.fn(),
    findByOrganizationId: jest.fn(),
    findByType: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>);

function makeEntity(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: 'chan-del',
    organizationId: 'org-1',
    name: 'Teams Alerts',
    type: 'teams',
    config: { webhookUrl: 'https://teams.example.com/webhook' },
    enabled: true,
    verified: false,
    lastTestedAt: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    ...overrides,
  } as NotificationChannelEntity;
}

describe('DeleteNotificationChannelHandler', () => {
  it('should delete the channel and resolve without a return value', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity());
    repo.delete.mockResolvedValue(undefined);

    const handler = new DeleteNotificationChannelHandler(repo);
    const command = new DeleteNotificationChannelCommand('chan-del', 'org-1');
    await expect(handler.execute(command)).resolves.toBeUndefined();
    expect(repo.delete).toHaveBeenCalledWith('chan-del');
  });

  it('should call findById with the channel id before deleting', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity());
    repo.delete.mockResolvedValue(undefined);

    const handler = new DeleteNotificationChannelHandler(repo);
    await handler.execute(new DeleteNotificationChannelCommand('chan-del', 'org-1'));

    expect(repo.findById).toHaveBeenCalledWith('chan-del');
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when the channel does not exist', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(null);

    const handler = new DeleteNotificationChannelHandler(repo);
    await expect(
      handler.execute(new DeleteNotificationChannelCommand('nonexistent', 'org-1')),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when the channel belongs to a different organization', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity({ organizationId: 'org-other' }));

    const handler = new DeleteNotificationChannelHandler(repo);
    await expect(
      handler.execute(new DeleteNotificationChannelCommand('chan-del', 'org-1')),
    ).rejects.toThrow(NotFoundException);
  });

  it('should not call delete when the ownership check fails', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity({ organizationId: 'org-other' }));

    const handler = new DeleteNotificationChannelHandler(repo);
    await handler.execute(new DeleteNotificationChannelCommand('chan-del', 'org-1')).catch(() => {});
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('should include the channel id in the NotFoundException message', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(null);

    const handler = new DeleteNotificationChannelHandler(repo);
    await expect(
      handler.execute(new DeleteNotificationChannelCommand('missing-id', 'org-1')),
    ).rejects.toThrow(/missing-id/);
  });
});
