import { NotFoundException } from '@nestjs/common';
import { GetNotificationTemplateHandler } from '../GetNotificationTemplate.handler';
import { GetNotificationTemplateQuery } from '../../queries/GetNotificationTemplate.query';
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
    body: '<h1>Hello {{name}}</h1>',
    variables: ['name'],
    isSystem: false,
    isDefault: true,
    enabled: true,
    locale: 'en',
    updatedBy: 'admin@telemetryflow.id',
    timesSent: 3,
    lastSentAt: new Date('2026-03-01T10:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-02T12:00:00.000Z'),
    ...overrides,
  } as NotificationTemplateEntity;
}

describe('GetNotificationTemplateHandler', () => {
  it('returns the mapped template DTO when found', async () => {
    const repo = makeRepo();
    repo.findByIdOrKey.mockResolvedValue(makeEntity());

    const handler = new GetNotificationTemplateHandler(repo);
    const result = await handler.execute(
      new GetNotificationTemplateQuery('welcome', 'org-1'),
    );

    expect(repo.findByIdOrKey).toHaveBeenCalledWith('welcome', 'org-1');
    expect(result.id).toBe('tmpl-1');
    expect(result.key).toBe('welcome');
    expect(result.bodyPreview).toBe('<h1>Hello {{name}}</h1>');
    expect(result.channel).toBe('email');
  });

  it('throws NotFoundException when the template does not exist', async () => {
    const repo = makeRepo();
    repo.findByIdOrKey.mockResolvedValue(null);

    const handler = new GetNotificationTemplateHandler(repo);
    await expect(
      handler.execute(new GetNotificationTemplateQuery('missing', 'org-1')),
    ).rejects.toThrow(NotFoundException);
  });

  it('includes the requested idOrKey in the NotFoundException message', async () => {
    const repo = makeRepo();
    repo.findByIdOrKey.mockResolvedValue(null);

    const handler = new GetNotificationTemplateHandler(repo);
    await expect(
      handler.execute(new GetNotificationTemplateQuery('bad-key', 'org-1')),
    ).rejects.toThrow(/bad-key/);
  });
});
