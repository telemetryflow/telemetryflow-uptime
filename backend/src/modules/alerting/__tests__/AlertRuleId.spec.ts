import { AlertRuleId } from '../domain/value-objects/AlertRuleId';

describe('AlertRuleId value object', () => {
  describe('generate()', () => {
    it('should produce a valid UUID-shaped string', () => {
      // Arrange & Act
      const id = AlertRuleId.generate();

      // Assert
      expect(id.toString()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should produce unique values on consecutive calls', () => {
      const id1 = AlertRuleId.generate();
      const id2 = AlertRuleId.generate();
      expect(id1.toString()).not.toBe(id2.toString());
    });
  });

  describe('fromString()', () => {
    it('should reconstruct an ID from a valid string', () => {
      // Arrange
      const rawId = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';

      // Act
      const id = AlertRuleId.fromString(rawId);

      // Assert
      expect(id.toString()).toBe(rawId);
    });

    it('should throw when passed an empty string', () => {
      expect(() => AlertRuleId.fromString('')).toThrow('Invalid AlertRuleId');
    });

    it('should throw when passed null', () => {
      expect(() => AlertRuleId.fromString(null as unknown as string)).toThrow(
        'Invalid AlertRuleId',
      );
    });
  });

  describe('equals()', () => {
    it('should return true for two IDs with the same raw value', () => {
      const raw = '6ba7b810-9dad-11d1-80b4-00c04fd430c8';
      const a = AlertRuleId.fromString(raw);
      const b = AlertRuleId.fromString(raw);
      expect(a.equals(b)).toBe(true);
    });

    it('should return false for two different IDs', () => {
      const a = AlertRuleId.generate();
      const b = AlertRuleId.generate();
      expect(a.equals(b)).toBe(false);
    });
  });
});
