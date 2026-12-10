import { DashboardId } from '../DashboardId';

describe('DashboardId', () => {
  describe('generate()', () => {
    it('should produce a non-empty string value', () => {
      const id = DashboardId.generate();
      expect(id.toString()).toBeTruthy();
    });

    it('should produce a UUID v4 format', () => {
      const id = DashboardId.generate();
      expect(id.toString()).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should produce unique IDs on successive calls', () => {
      const id1 = DashboardId.generate();
      const id2 = DashboardId.generate();
      expect(id1.equals(id2)).toBe(false);
    });
  });

  describe('fromString()', () => {
    it('should create an ID from a valid string', () => {
      const id = DashboardId.fromString('my-custom-id');
      expect(id.toString()).toBe('my-custom-id');
    });

    it('should throw when given an empty string', () => {
      expect(() => DashboardId.fromString('')).toThrow('Invalid dashboard ID');
    });

    it('should throw when given null', () => {
      expect(() => DashboardId.fromString(null as unknown as string)).toThrow(
        'Invalid dashboard ID',
      );
    });

    it('should throw when given undefined', () => {
      expect(() =>
        DashboardId.fromString(undefined as unknown as string),
      ).toThrow('Invalid dashboard ID');
    });
  });

  describe('equals()', () => {
    it('should return true for two IDs with the same value', () => {
      const a = DashboardId.fromString('id-abc');
      const b = DashboardId.fromString('id-abc');
      expect(a.equals(b)).toBe(true);
    });

    it('should return false for two IDs with different values', () => {
      const a = DashboardId.fromString('id-one');
      const b = DashboardId.fromString('id-two');
      expect(a.equals(b)).toBe(false);
    });
  });
});
