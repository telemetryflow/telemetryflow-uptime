import { ListNotificationChannelsHandler } from '../ListNotificationChannels.handler';
import { ListNotificationChannelsQuery } from '../../queries/ListNotificationChannels.query';
import { NotificationChannelRepository } from '../../../infrastructure/repositories/NotificationChannelRepository';
import { NotificationChannelEntity } from '../../../infrastructure/entities/NotificationChannel.entity';

const makeRepo = (): jest.Mocked<NotificationChannelRepository> =>
  ({
    findByOrganizationId: jest.fn(),
    findByType: jest.fn(),
    findById: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  } as unknown as jest.Mocked<NotificationChannelRepository>);

function makeEntity(overrides: Partial<NotificationChannelEntity> = {}): NotificationChannelEntity {
  return {
    id: 'chan-1',
    organizationId: 'org-1',
    name: 'Ops Email',
    type: 'email',
    config: { recipients: ['ops@test.com'] },
    enabled: true,
    verified: true,
    lastTestedAt: new Date('2026-01-10'),
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-10'),
    ...overrides,
  } as NotificationChannelEntity;
}

describe('ListNotificationChannelsHandler', () => {
  it('should return all channels for an organization when no filters are provided', async () => {
    const repo = makeRepo();
    const entities = [makeEntity(), makeEntity({ id: 'chan-2', name: 'Slack Alerts', type: 'slack' })];
    repo.findByOrganizationId.mockResolvedValue(entities);

    const handler = new ListNotificationChannelsHandler(repo);
    const query = new ListNotificationChannelsQuery('org-1');
    const result = await handler.execute(query);

    expect(repo.findByOrganizationId).toHaveBeenCalledWith('org-1', { enabled: undefined });
    expect(result).toHaveLength(2);
    expect(result[0].id).toBe('chan-1');
    expect(result[1].id).toBe('chan-2');
  });

  it('should filter by type using findByType when type is specified', async () => {
    const repo = makeRepo();
    const emailChannel = makeEntity();
    repo.findByType.mockResolvedValue([emailChannel]);

    const handler = new ListNotificationChannelsHandler(repo);
    // Query constructor: (organizationId, enabled?, type?)
    const query = new ListNotificationChannelsQuery('org-1', undefined, 'email');
    const result = await handler.execute(query);

    expect(repo.findByType).toHaveBeenCalledWith('org-1', 'email');
    expect(repo.findByOrganizationId).not.toHaveBeenCalled();
    expect(result).toHaveLength(1);
    expect(result[0].type).toBe('email');
  });

  it('should further filter by enabled flag when both type and enabled are provided', async () => {
    const repo = makeRepo();
    repo.findByType.mockResolvedValue([
      makeEntity({ enabled: true }),
      makeEntity({ id: 'chan-dis', name: 'Disabled', enabled: false }),
    ]);

    const handler = new ListNotificationChannelsHandler(repo);
    // Query constructor: (organizationId, enabled?, type?)
    const query = new ListNotificationChannelsQuery('org-1', true, 'email');
    const result = await handler.execute(query);

    expect(result).toHaveLength(1);
    expect(result[0].enabled).toBe(true);
  });

  it('should return an empty array when no channels match', async () => {
    const repo = makeRepo();
    repo.findByOrganizationId.mockResolvedValue([]);

    const handler = new ListNotificationChannelsHandler(repo);
    const query = new ListNotificationChannelsQuery('org-99');
    const result = await handler.execute(query);

    expect(result).toEqual([]);
  });

  it('should map all entity fields to response DTOs', async () => {
    const repo = makeRepo();
    const entity = makeEntity();
    repo.findByOrganizationId.mockResolvedValue([entity]);

    const handler = new ListNotificationChannelsHandler(repo);
    const query = new ListNotificationChannelsQuery('org-1');
    const [dto] = await handler.execute(query);

    expect(dto.id).toBe(entity.id);
    expect(dto.organizationId).toBe(entity.organizationId);
    expect(dto.config).toEqual(entity.config);
    expect(dto.verified).toBe(entity.verified);
    expect(dto.lastTestedAt).toEqual(entity.lastTestedAt);
  });

  it('should pass the enabled filter through to findByOrganizationId when no type is given', async () => {
    const repo = makeRepo();
    repo.findByOrganizationId.mockResolvedValue([makeEntity({ enabled: false })]);

    const handler = new ListNotificationChannelsHandler(repo);
    // Query constructor: (organizationId, enabled?, type?) — enabled=false, no type
    const query = new ListNotificationChannelsQuery('org-1', false);
    await handler.execute(query);

    expect(repo.findByOrganizationId).toHaveBeenCalledWith('org-1', { enabled: false });
  });
});
