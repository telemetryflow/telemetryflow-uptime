import * as applicationApi from '../index';

/**
 * Smoke test for the notification application-layer barrel. DDD structure gate 3
 * mandates a barrel `index.ts` per layer; this test loads it (and transitively
 * its command/query/dto/handler barrels) so the public surface stays wired up
 * and exercised by the suite.
 */
describe('notification application barrel', () => {
  it('re-exports the handler classes', () => {
    expect(typeof applicationApi.GetNotificationTemplateHandler).toBe('function');
    expect(typeof applicationApi.ListNotificationTemplatesHandler).toBe('function');
    expect(typeof applicationApi.SendNotificationHandler).toBe('function');
  });

  it('re-exports the registered handler collection', () => {
    expect(Array.isArray(applicationApi.NotificationHandlers)).toBe(true);
    expect(applicationApi.NotificationHandlers).toContain(
      applicationApi.GetNotificationTemplateHandler,
    );
  });

  it('re-exports the query classes', () => {
    expect(typeof applicationApi.GetNotificationTemplateQuery).toBe('function');
    expect(typeof applicationApi.ListNotificationTemplatesQuery).toBe('function');
  });
});
