import { mapTemplateToDto } from '../mapTemplateToDto';
import { NotificationTemplateEntity } from '../../../infrastructure/entities/NotificationTemplate.entity';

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
    variables: ['name', 'orgName'],
    isSystem: false,
    isDefault: true,
    enabled: true,
    locale: 'en',
    updatedBy: 'admin@telemetryflow.id',
    timesSent: 42,
    lastSentAt: new Date('2026-03-01T10:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-03-02T12:00:00.000Z'),
    ...overrides,
  } as NotificationTemplateEntity;
}

describe('mapTemplateToDto', () => {
  it('maps every populated entity field to the response DTO', () => {
    const dto = mapTemplateToDto(makeEntity());

    expect(dto).toEqual({
      id: 'tmpl-1',
      key: 'welcome',
      name: 'Welcome Email',
      category: 'auth',
      channel: 'email',
      subject: 'Welcome aboard',
      bodyPreview: '<h1>Hello {{name}}</h1>',
      tokens: ['name', 'orgName'],
      enabled: true,
      isDefault: true,
      locale: 'en',
      updatedBy: 'admin@telemetryflow.id',
      lastEditedAt: '2026-03-02T12:00:00.000Z',
      lastSentAt: '2026-03-01T10:00:00.000Z',
      timesSent: 42,
    });
  });

  it('falls back to the id as the key when templateKey is null', () => {
    const dto = mapTemplateToDto(makeEntity({ templateKey: null }));
    expect(dto.key).toBe('tmpl-1');
  });

  it('applies defaults for every nullable/optional field', () => {
    const dto = mapTemplateToDto(
      makeEntity({
        templateKey: null,
        category: null as unknown as string,
        body: null as unknown as string,
        variables: undefined as unknown as string[],
        isDefault: undefined as unknown as boolean,
        locale: null as unknown as string,
        updatedBy: null,
        timesSent: undefined as unknown as number,
        lastSentAt: null,
      }),
    );

    expect(dto.key).toBe('tmpl-1');
    expect(dto.category).toBe('auth');
    expect(dto.bodyPreview).toBe('');
    expect(dto.tokens).toEqual([]);
    expect(dto.isDefault).toBe(false);
    expect(dto.locale).toBe('en');
    expect(dto.updatedBy).toBeNull();
    expect(dto.timesSent).toBe(0);
    expect(dto.lastSentAt).toBeNull();
  });

  it('returns an empty tokens array when variables is not an array', () => {
    const dto = mapTemplateToDto(
      makeEntity({ variables: 'not-an-array' as unknown as string[] }),
    );
    expect(dto.tokens).toEqual([]);
  });

  it('synthesizes an ISO lastEditedAt when updatedAt is missing', () => {
    const dto = mapTemplateToDto(
      makeEntity({ updatedAt: undefined as unknown as Date }),
    );
    expect(typeof dto.lastEditedAt).toBe('string');
    expect(() => new Date(dto.lastEditedAt).toISOString()).not.toThrow();
    expect(new Date(dto.lastEditedAt).toISOString()).toBe(dto.lastEditedAt);
  });
});
