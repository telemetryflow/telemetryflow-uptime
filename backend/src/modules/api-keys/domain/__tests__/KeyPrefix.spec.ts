/**
 * Unit tests for KeyPrefix value object.
 *
 * Covers: key(), secret(), fromString(), getValue(), isTest(), isSecret(),
 * toString(), equals(), and error handling for invalid prefixes.
 */

import { KeyPrefix, KeyPrefixType } from '../value-objects/KeyPrefix';

// ── static factories ──────────────────────────────────────────────────────────

describe('KeyPrefix.key()', () => {
  it('should create a KEY_ID prefix (tfk_)', () => {
    // Arrange / Act
    const prefix = KeyPrefix.key();

    // Assert
    expect(prefix.getValue()).toBe(KeyPrefixType.KEY_ID);
  });

  it('should report isTest() as true', () => {
    // Arrange / Act
    const prefix = KeyPrefix.key();

    // Assert
    expect(prefix.isTest()).toBe(true);
  });

  it('should report isSecret() as false', () => {
    // Arrange / Act
    const prefix = KeyPrefix.key();

    // Assert
    expect(prefix.isSecret()).toBe(false);
  });
});

describe('KeyPrefix.secret()', () => {
  it('should create a SECRET_ID prefix (tfs_)', () => {
    // Arrange / Act
    const prefix = KeyPrefix.secret();

    // Assert
    expect(prefix.getValue()).toBe(KeyPrefixType.SECRET_ID);
  });

  it('should report isSecret() as true', () => {
    // Arrange / Act
    const prefix = KeyPrefix.secret();

    // Assert
    expect(prefix.isSecret()).toBe(true);
  });

  it('should report isTest() as false', () => {
    // Arrange / Act
    const prefix = KeyPrefix.secret();

    // Assert
    expect(prefix.isTest()).toBe(false);
  });
});

// ── fromString() ─────────────────────────────────────────────────────────────

describe('KeyPrefix.fromString()', () => {
  it('should accept "tfk_" and return a test prefix', () => {
    // Arrange / Act
    const prefix = KeyPrefix.fromString('tfk_');

    // Assert
    expect(prefix.getValue()).toBe(KeyPrefixType.KEY_ID);
  });

  it('should accept "tfs_" and return a secret prefix', () => {
    // Arrange / Act
    const prefix = KeyPrefix.fromString('tfs_');

    // Assert
    expect(prefix.getValue()).toBe(KeyPrefixType.SECRET_ID);
  });

  it('should throw for an unknown prefix string', () => {
    // Act / Assert
    expect(() => KeyPrefix.fromString('xyz_')).toThrow('Invalid key prefix');
  });

  it('should throw for an empty string', () => {
    // Act / Assert
    expect(() => KeyPrefix.fromString('')).toThrow('Invalid key prefix');
  });
});

// ── toString() ────────────────────────────────────────────────────────────────

describe('KeyPrefix.toString()', () => {
  it('should return "tfk_" for a test prefix', () => {
    // Arrange
    const prefix = KeyPrefix.key();

    // Act / Assert
    expect(prefix.toString()).toBe('tfk_');
  });

  it('should return "tfs_" for a secret prefix', () => {
    // Arrange
    const prefix = KeyPrefix.secret();

    // Act / Assert
    expect(prefix.toString()).toBe('tfs_');
  });
});

// ── equals() ─────────────────────────────────────────────────────────────────

describe('KeyPrefix.equals()', () => {
  it('should return true when both prefixes are of the same type', () => {
    // Arrange
    const p1 = KeyPrefix.secret();
    const p2 = KeyPrefix.secret();

    // Act / Assert
    expect(p1.equals(p2)).toBe(true);
  });

  it('should return false when prefixes are of different types', () => {
    // Arrange
    const p1 = KeyPrefix.key();
    const p2 = KeyPrefix.secret();

    // Act / Assert
    expect(p1.equals(p2)).toBe(false);
  });
});
