const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('IQueryAnalyticsRepository Interface', () => {
  it('exports the interface and types', () => {
    const repo = require('../domain/repositories/IQueryAnalyticsRepository');
    expect(repo).toBeDefined();
    expect(typeof repo).toBe('object');
  });
});
