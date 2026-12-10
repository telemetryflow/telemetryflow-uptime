import { NetworkDeviceId } from '../NetworkDeviceId';

describe('NetworkDeviceId', () => {
  describe('generate()', () => {
    it('returns a non-empty string value', () => {
      // The project mocks uuid globally (deterministic RFC 4122 v4-shaped).
      // We test that NetworkDeviceId.generate() wraps uuidv4() and exposes
      // a non-empty string — real UUID format is uuid's own concern.
      const id = NetworkDeviceId.generate();
      expect(typeof id.value).toBe('string');
      expect(id.value.length).toBeGreaterThan(0);
    });

    it('produces unique values on successive calls', () => {
      const a = NetworkDeviceId.generate();
      const b = NetworkDeviceId.generate();
      expect(a.value).not.toBe(b.value);
    });
  });

  describe('from()', () => {
    it('preserves the supplied string', () => {
      const raw = '550e8400-e29b-41d4-a716-446655440000';
      const id = NetworkDeviceId.from(raw);
      expect(id.value).toBe(raw);
    });
  });

  describe('equals()', () => {
    it('returns true for same value', () => {
      const raw = '550e8400-e29b-41d4-a716-446655440000';
      expect(NetworkDeviceId.from(raw).equals(NetworkDeviceId.from(raw))).toBe(true);
    });

    it('returns false for different values', () => {
      const a = NetworkDeviceId.generate();
      const b = NetworkDeviceId.generate();
      expect(a.equals(b)).toBe(false);
    });
  });

  describe('toString()', () => {
    it('returns the underlying string value', () => {
      const raw = '550e8400-e29b-41d4-a716-446655440000';
      expect(NetworkDeviceId.from(raw).toString()).toBe(raw);
    });
  });
});
