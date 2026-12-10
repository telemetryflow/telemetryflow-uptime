import { OrganizationId } from '../domain/value-objects/OrganizationId';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('OrganizationId', () => {
  const FIXED_UUID = '550e8400-e29b-41d4-a716-446655440000';

  // ── create() ────────────────────────────────────────────────────────────────

  describe('create()', () => {
    it('should generate a valid UUID when called with no argument', () => {
      const id = OrganizationId.create();
      expect(id.getValue()).toMatch(UUID_REGEX);
    });

    it('should use the provided string value when one is passed', () => {
      const id = OrganizationId.create(FIXED_UUID);
      expect(id.getValue()).toBe(FIXED_UUID);
    });

    it('should throw when an empty string is provided', () => {
      expect(() => OrganizationId.create('')).toThrow(
        'OrganizationId cannot be empty',
      );
    });

    it('should throw when a whitespace-only string is provided', () => {
      expect(() => OrganizationId.create('   ')).toThrow(
        'OrganizationId cannot be empty',
      );
    });

    it('should produce distinct IDs on successive calls without argument', () => {
      const id1 = OrganizationId.create();
      const id2 = OrganizationId.create();
      expect(id1.getValue()).not.toBe(id2.getValue());
    });
  });

  // ── getValue() ───────────────────────────────────────────────────────────────

  describe('getValue()', () => {
    it('should return the underlying string value', () => {
      const id = OrganizationId.create(FIXED_UUID);
      expect(id.getValue()).toBe(FIXED_UUID);
    });
  });

  // ── equals() ─────────────────────────────────────────────────────────────────

  describe('equals()', () => {
    it('should return true when two instances share the same value', () => {
      const id1 = OrganizationId.create(FIXED_UUID);
      const id2 = OrganizationId.create(FIXED_UUID);
      expect(id1.equals(id2)).toBe(true);
    });

    it('should return false when two instances have different values', () => {
      const id1 = OrganizationId.create();
      const id2 = OrganizationId.create();
      expect(id1.equals(id2)).toBe(false);
    });
  });

  // ── toString() ───────────────────────────────────────────────────────────────

  describe('toString()', () => {
    it('should return the raw UUID string', () => {
      const id = OrganizationId.create(FIXED_UUID);
      expect(id.toString()).toBe(FIXED_UUID);
    });

    it('should match getValue()', () => {
      const id = OrganizationId.create();
      expect(id.toString()).toBe(id.getValue());
    });
  });
});
