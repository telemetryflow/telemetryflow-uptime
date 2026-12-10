import { RumAppId } from '../value-objects/RumAppId';

describe('RumAppId', () => {
  it('generates a non-empty UUID value', () => {
    // Act
    const id = RumAppId.create();

    // Assert
    expect(id.getValue()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
  });

  it('reconstructs from a string and round-trips via toString', () => {
    // Arrange
    const raw = '33333333-3333-3333-3333-333333333333';

    // Act
    const id = RumAppId.fromString(raw);

    // Assert
    expect(id.getValue()).toBe(raw);
    expect(id.toString()).toBe(raw);
  });

  it('compares equality by value', () => {
    // Arrange
    const raw = '44444444-4444-4444-4444-444444444444';

    // Act / Assert
    expect(RumAppId.fromString(raw).equals(RumAppId.fromString(raw))).toBe(true);
    expect(RumAppId.fromString(raw).equals(RumAppId.create())).toBe(false);
  });

  it('rejects an empty or blank value', () => {
    // Act / Assert
    expect(() => RumAppId.fromString('')).toThrow(/cannot be empty/);
    expect(() => RumAppId.fromString('   ')).toThrow(/cannot be empty/);
  });
});
