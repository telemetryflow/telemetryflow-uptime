import { DashboardId } from '../domain/value-objects/DashboardId';

describe('DashboardId value object', () => {
  describe('generate()', () => {
    it('should generate a valid UUID string', () => {
      // Arrange & Act
      const id = DashboardId.generate();

      // Assert
      expect(id.toString()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should generate unique IDs on each call', () => {
      const id1 = DashboardId.generate();
      const id2 = DashboardId.generate();
      expect(id1.toString()).not.toBe(id2.toString());
    });
  });

  describe('fromString()', () => {
    it('should create an ID from a valid string', () => {
      // Arrange
      const uuid = '550e8400-e29b-41d4-a716-446655440000';

      // Act
      const id = DashboardId.fromString(uuid);

      // Assert
      expect(id.toString()).toBe(uuid);
    });

    it('should throw when given an empty string', () => {
      expect(() => DashboardId.fromString('')).toThrow('Invalid dashboard ID');
    });

    it('should throw when given a non-string value', () => {
      expect(() => DashboardId.fromString(null as unknown as string)).toThrow(
        'Invalid dashboard ID',
      );
    });
  });

  describe('equals()', () => {
    it('should return true when two IDs have the same value', () => {
      const uuid = '550e8400-e29b-41d4-a716-446655440000';
      const id1 = DashboardId.fromString(uuid);
      const id2 = DashboardId.fromString(uuid);
      expect(id1.equals(id2)).toBe(true);
    });

    it('should return false when two IDs have different values', () => {
      const id1 = DashboardId.generate();
      const id2 = DashboardId.generate();
      expect(id1.equals(id2)).toBe(false);
    });
  });
});
