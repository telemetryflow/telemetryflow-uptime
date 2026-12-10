import { OriginAllowlist } from '../value-objects/OriginAllowlist';

describe('OriginAllowlist', () => {
  it('creates an empty allowlist by default', () => {
    // Act
    const list = OriginAllowlist.create();

    // Assert
    expect(list.isEmpty()).toBe(true);
    expect(list.size).toBe(0);
    expect(list.toArray()).toEqual([]);
  });

  it('trims, dedupes and filters blank entries', () => {
    // Act
    const list = OriginAllowlist.create([
      '  https://a.example.com ',
      'https://a.example.com',
      '',
    ]);

    // Assert
    expect(list.toArray()).toEqual(['https://a.example.com']);
  });

  it('matches an exact origin', () => {
    // Arrange
    const list = OriginAllowlist.create(['https://app.example.com']);

    // Act / Assert
    expect(list.matches('https://app.example.com')).toBe(true);
    expect(list.matches('https://evil.example.com')).toBe(false);
  });

  it('matches a localhost port wildcard but not a different scheme/host', () => {
    // Arrange
    const list = OriginAllowlist.create(['http://localhost:*']);

    // Act / Assert
    expect(list.matches('http://localhost:3100')).toBe(true);
    expect(list.matches('http://localhost:8080')).toBe(true);
    expect(list.matches('https://localhost:3100')).toBe(false);
    expect(list.matches('http://evil.com:3100')).toBe(false);
  });

  it('matches a subdomain wildcard within a single label', () => {
    // Arrange
    const list = OriginAllowlist.create(['https://*.example.com']);

    // Act / Assert
    expect(list.matches('https://app.example.com')).toBe(true);
    expect(list.matches('https://example.com')).toBe(false);
  });

  it('returns false for an empty origin', () => {
    // Arrange
    const list = OriginAllowlist.create(['http://localhost:*']);

    // Act / Assert
    expect(list.matches('')).toBe(false);
  });

  it('rejects the global wildcard', () => {
    // Act / Assert
    expect(() => OriginAllowlist.create(['*'])).toThrow(/global/);
  });

  it('rejects a malformed origin pattern', () => {
    // Act / Assert
    expect(() => OriginAllowlist.create(['not-an-origin'])).toThrow(
      /Invalid origin pattern/,
    );
    expect(() => OriginAllowlist.create(['ftp://host'])).toThrow(
      /Invalid origin pattern/,
    );
  });
});
