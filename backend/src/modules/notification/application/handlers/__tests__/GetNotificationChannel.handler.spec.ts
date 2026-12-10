import { NotFoundException } from '@nestjs/common';
import { GetNotificationChannelHandler } from '../GetNotificationChannel.handler';
import { GetNotificationChannelQuery } from '../../queries/GetNotificationChannel.query';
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
    id: 'chan-abc',
    organizationId: 'org-1',
    name: 'PagerDuty',
    type: 'pagerduty',
    config: { integrationKey: 'pd-key' },
    enabled: true,
    verified: true,
    lastTestedAt: new Date('2026-03-01'),
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-03-01'),
    ...overrides,
  } as NotificationChannelEntity;
}

describe('GetNotificationChannelHandler', () => {
  it('should return the channel DTO when it exists and belongs to the org', async () => {
    const repo = makeRepo();
    const entity = makeEntity();
    repo.findById.mockResolvedValue(entity);

    const handler = new GetNotificationChannelHandler(repo);
    const query = new GetNotificationChannelQuery('chan-abc', 'org-1');
    const result = await handler.execute(query);

    expect(repo.findById).toHaveBeenCalledWith('chan-abc');
    expect(result.id).toBe('chan-abc');
    expect(result.name).toBe('PagerDuty');
    expect(result.type).toBe('pagerduty');
  });

  it('should map all entity fields to the DTO', async () => {
    const repo = makeRepo();
    const entity = makeEntity();
    repo.findById.mockResolvedValue(entity);

    const handler = new GetNotificationChannelHandler(repo);
    const dto = await handler.execute(new GetNotificationChannelQuery('chan-abc', 'org-1'));

    expect(dto.organizationId).toBe('org-1');
    expect(dto.config).toEqual({ integrationKey: '*****' });
    expect(dto.verified).toBe(true);
    expect(dto.lastTestedAt).toEqual(new Date('2026-03-01'));
  });

  it('should throw NotFoundException when the channel does not exist', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(null);

    const handler = new GetNotificationChannelHandler(repo);
    const query = new GetNotificationChannelQuery('missing-id', 'org-1');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when the channel belongs to a different organization', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity({ organizationId: 'org-other' }));

    const handler = new GetNotificationChannelHandler(repo);
    const query = new GetNotificationChannelQuery('chan-abc', 'org-1');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should include the channel id in the NotFoundException message', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(null);

    const handler = new GetNotificationChannelHandler(repo);
    await expect(
      handler.execute(new GetNotificationChannelQuery('bad-id', 'org-1')),
    ).rejects.toThrow(/bad-id/);
  });

  it('should call findById with the exact id from the query', async () => {
    const repo = makeRepo();
    repo.findById.mockResolvedValue(makeEntity({ id: 'exact-id' }));

    const handler = new GetNotificationChannelHandler(repo);
    await handler.execute(new GetNotificationChannelQuery('exact-id', 'org-1'));

    expect(repo.findById).toHaveBeenCalledWith('exact-id');
  });
});
