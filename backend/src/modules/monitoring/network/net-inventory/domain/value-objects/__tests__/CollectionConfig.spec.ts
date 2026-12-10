import { defaultCollectionConfig } from '../CollectionConfig';

describe('defaultCollectionConfig()', () => {
  it('returns snmpEnabled: true', () => {
    expect(defaultCollectionConfig().snmpEnabled).toBe(true);
  });

  it('returns pingEnabled: true', () => {
    expect(defaultCollectionConfig().pingEnabled).toBe(true);
  });

  it('returns pollIntervalSeconds: 60', () => {
    expect(defaultCollectionConfig().pollIntervalSeconds).toBe(60);
  });

  it('returns a fresh object on each call (no shared reference)', () => {
    const a = defaultCollectionConfig();
    const b = defaultCollectionConfig();
    expect(a).not.toBe(b);
  });
});
