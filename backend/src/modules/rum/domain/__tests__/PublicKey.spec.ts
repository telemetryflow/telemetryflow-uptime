import { PublicKey } from '../value-objects/PublicKey';

describe('PublicKey', () => {
  it('generates a key with the tfo_rum_pk_ prefix and 32 hex chars', () => {
    // Act
    const key = PublicKey.generate();

    // Assert
    expect(key.getValue().startsWith(PublicKey.PREFIX)).toBe(true);
    const suffix = key.getValue().slice(PublicKey.PREFIX.length);
    expect(suffix).toMatch(/^[0-9a-f]{32}$/);
  });

  it('generates unique keys', () => {
    // Arrange / Act
    const a = PublicKey.generate();
    const b = PublicKey.generate();

    // Assert
    expect(a.equals(b)).toBe(false);
  });

  it('reconstructs a valid key from a string', () => {
    // Arrange
    const raw = `${PublicKey.PREFIX}abcdef0123456789`;

    // Act
    const key = PublicKey.fromString(raw);

    // Assert
    expect(key.getValue()).toBe(raw);
    expect(key.toString()).toBe(raw);
  });

  it('rejects a value without the required prefix', () => {
    // Act / Assert
    expect(() => PublicKey.fromString('bad_key_123456789')).toThrow(
      /must start with/,
    );
  });

  it('rejects a value with too short a suffix', () => {
    // Act / Assert
    expect(() => PublicKey.fromString(`${PublicKey.PREFIX}abc`)).toThrow(
      /too short/,
    );
  });

  it('rejects an empty value', () => {
    // Act / Assert
    expect(() => PublicKey.fromString('')).toThrow();
  });

  it('treats identical values as equal', () => {
    // Arrange
    const raw = `${PublicKey.PREFIX}00112233445566778899aabbccddeeff`;

    // Act / Assert
    expect(PublicKey.fromString(raw).equals(PublicKey.fromString(raw))).toBe(
      true,
    );
  });
});
