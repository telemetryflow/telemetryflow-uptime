import { ListNotificationTemplatesHandler } from '../ListNotificationTemplates.handler';
import { ListNotificationTemplatesQuery } from '../../queries/ListNotificationTemplates.query';
import { NotificationTemplateRepository } from '../../../infrastructure/repositories/NotificationTemplateRepository';
import { NotificationTemplateEntity } from '../../../infrastructure/entities/NotificationTemplate.entity';

const makeRepo = (): jest.Mocked<NotificationTemplateRepository> =>
  ({
    findByIdOrKey: jest.fn(),
    findCatalog: jest.fn(),
  } as unknown as jest.Mocked<NotificationTemplateRepository>);

function makeEntity(
  overrides: Partial<NotificationTemplateEntity> = {},
): NotificationTemplateEntity {
  return {
    id: 'tmpl-1',
    organizationId: 'org-1',
    name: 'Welcome Email',
    templateKey: 'welcome',
    type: 'email',
    category: 'auth',
    subject: 'Welcome aboard',
    body: '',
    variables: ['name'],
    isSystem: false,
    isDefault: true,
    enabled: true,
    locale: 'en',
    updatedBy: null,
    timesSent: 0,
    lastSentAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-02T12:00:00.000Z'),
    ...overrides,
  } as NotificationTemplateEntity;
}

describe('ListNotificationTemplatesHandler', () => {
  it('maps every catalog entity to a DTO and forwards the filters', async () => {
    const repo = makeRepo();
    repo.findCatalog.mockResolvedValue([
      makeEntity({ id: 'tmpl-1', templateKey: 'welcome' }),
      makeEntity({ id: 'tmpl-2', templateKey: 'password-reset' }),
    ]);

    const handler = new ListNotificationTemplatesHandler(repo);
    const result = await handler.execute(
      new ListNotificationTemplatesQuery('org-1', 'auth', 'email', true),
    );

    expect(repo.findCatalog).toHaveBeenCalledWith('org-1', {
      category: 'auth',
      channel: 'email',
      enabled: true,
    });
    expect(result).toHaveLength(2);
    expect(result.map((t) => t.key)).toEqual(['welcome', 'password-reset']);
    // list payload omits the body, so bodyPreview is the empty-string fallback
    expect(result[0].bodyPreview).toBe('');
  });

  it('returns an empty array when the catalog has no templates', async () => {
    const repo = makeRepo();
    repo.findCatalog.mockResolvedValue([]);

    const handler = new ListNotificationTemplatesHandler(repo);
    const result = await handler.execute(
      new ListNotificationTemplatesQuery('org-1'),
    );

    expect(result).toEqual([]);
    expect(repo.findCatalog).toHaveBeenCalledWith('org-1', {
      category: undefined,
      channel: undefined,
      enabled: undefined,
    });
  });
});
