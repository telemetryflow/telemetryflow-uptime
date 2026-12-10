import { TimeRange } from '../TimeRange';

describe('TimeRange', () => {
  const FROM = new Date('2026-01-01T00:00:00.000Z');
  const TO   = new Date('2026-01-01T01:00:00.000Z'); // 1 hour later

  describe('create', () => {
    it('should create a valid range', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.from).toEqual(FROM);
      expect(range.to).toEqual(TO);
    });

    it('should throw when from equals to', () => {
      expect(() => TimeRange.create(FROM, FROM)).toThrow('Invalid time range: from must be before to');
    });

    it('should throw when from is after to', () => {
      expect(() => TimeRange.create(TO, FROM)).toThrow('Invalid time range: from must be before to');
    });
  });

  describe('fromStrings', () => {
    it('should parse ISO 8601 strings correctly', () => {
      const range = TimeRange.fromStrings(
        '2026-01-01T00:00:00.000Z',
        '2026-01-01T01:00:00.000Z',
      );
      expect(range.from.toISOString()).toBe('2026-01-01T00:00:00.000Z');
      expect(range.to.toISOString()).toBe('2026-01-01T01:00:00.000Z');
    });

    it('should throw when parsed from >= to', () => {
      expect(() =>
        TimeRange.fromStrings('2026-01-01T01:00:00.000Z', '2026-01-01T00:00:00.000Z'),
      ).toThrow();
    });
  });

  describe('last / lastMinutes / lastHours / lastDays', () => {
    it('last() should produce a range where to - from = given milliseconds', () => {
      const range = TimeRange.last(5_000);
      expect(range.getDurationMs()).toBeCloseTo(5_000, -1);
    });

    it('lastMinutes() should produce a range of exactly n minutes', () => {
      const range = TimeRange.lastMinutes(30);
      expect(range.getDurationMs()).toBeCloseTo(30 * 60 * 1000, -1);
    });

    it('lastHours() should produce a range of exactly n hours', () => {
      const range = TimeRange.lastHours(6);
      expect(range.getDurationMs()).toBeCloseTo(6 * 60 * 60 * 1000, -1);
    });

    it('lastDays() should produce a range of exactly n days', () => {
      const range = TimeRange.lastDays(7);
      expect(range.getDurationMs()).toBeCloseTo(7 * 24 * 60 * 60 * 1000, -1);
    });
  });

  describe('getDuration helpers', () => {
    it('should return correct duration in ms', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.getDurationMs()).toBe(3_600_000);
    });

    it('should return correct duration in seconds', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.getDurationSeconds()).toBe(3600);
    });

    it('should return correct duration in minutes', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.getDurationMinutes()).toBe(60);
    });

    it('should return correct duration in hours', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.getDurationHours()).toBe(1);
    });
  });

  describe('suggestInterval', () => {
    it('should suggest 1m for ranges <= 1 hour', () => {
      const range = TimeRange.create(FROM, TO); // 1h
      expect(range.suggestInterval()).toBe('1m');
    });

    it('should suggest 5m for ranges <= 6 hours', () => {
      const range = TimeRange.create(
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-01T04:00:00.000Z'), // 4h
      );
      expect(range.suggestInterval()).toBe('5m');
    });

    it('should suggest 15m for ranges <= 24 hours', () => {
      const range = TimeRange.create(
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-01T12:00:00.000Z'), // 12h
      );
      expect(range.suggestInterval()).toBe('15m');
    });

    it('should suggest 1h for ranges <= 7 days', () => {
      const range = TimeRange.create(
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-04T00:00:00.000Z'), // 3 days
      );
      expect(range.suggestInterval()).toBe('1h');
    });

    it('should suggest 6h for ranges <= 30 days', () => {
      const range = TimeRange.create(
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-15T00:00:00.000Z'), // 14 days
      );
      expect(range.suggestInterval()).toBe('6h');
    });

    it('should suggest 1d for ranges > 30 days', () => {
      const range = TimeRange.create(
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-03-01T00:00:00.000Z'), // ~59 days
      );
      expect(range.suggestInterval()).toBe('1d');
    });
  });

  describe('contains', () => {
    it('should return true for a timestamp inside the range', () => {
      const range = TimeRange.create(FROM, TO);
      const mid = new Date(FROM.getTime() + 30 * 60 * 1000); // 30 min after FROM
      expect(range.contains(mid)).toBe(true);
    });

    it('should return true for the boundary timestamps', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.contains(FROM)).toBe(true);
      expect(range.contains(TO)).toBe(true);
    });

    it('should return false for a timestamp outside the range', () => {
      const range = TimeRange.create(FROM, TO);
      const before = new Date(FROM.getTime() - 1);
      const after  = new Date(TO.getTime() + 1);
      expect(range.contains(before)).toBe(false);
      expect(range.contains(after)).toBe(false);
    });
  });

  describe('expand', () => {
    it('should expand the range by the given percentage on both sides', () => {
      // 1h range; 10% expansion = 6 minutes on each side → new range = 1h 12m
      const range = TimeRange.create(FROM, TO);
      const expanded = range.expand(10);
      const expansionMs = 3_600_000 * 0.1;

      expect(expanded.from.getTime()).toBe(FROM.getTime() - expansionMs);
      expect(expanded.to.getTime()).toBe(TO.getTime() + expansionMs);
    });

    it('should create a new immutable TimeRange instance', () => {
      const range = TimeRange.create(FROM, TO);
      const expanded = range.expand(10);
      expect(expanded).not.toBe(range);
    });
  });

  describe('shiftBackward', () => {
    it('should shift the range back by its own duration', () => {
      const range = TimeRange.create(FROM, TO); // [00:00, 01:00]
      const shifted = range.shiftBackward();    // [-1h:00, 00:00]
      expect(shifted.to.getTime()).toBe(FROM.getTime());
      expect(shifted.from.getTime()).toBe(FROM.getTime() - 3_600_000);
    });
  });

  describe('shiftForward', () => {
    it('should shift the range forward by its own duration', () => {
      const range = TimeRange.create(FROM, TO); // [00:00, 01:00]
      const shifted = range.shiftForward();     // [01:00, 02:00]
      expect(shifted.from.getTime()).toBe(TO.getTime());
      expect(shifted.to.getTime()).toBe(TO.getTime() + 3_600_000);
    });
  });

  describe('getFrom / getTo', () => {
    it('should return the same values as the from/to getters', () => {
      const range = TimeRange.create(FROM, TO);
      expect(range.getFrom()).toEqual(range.from);
      expect(range.getTo()).toEqual(range.to);
    });
  });

  describe('toJSON', () => {
    it('should serialize both dates as ISO strings', () => {
      const range = TimeRange.create(FROM, TO);
      const json = range.toJSON();
      expect(json.from).toBe(FROM.toISOString());
      expect(json.to).toBe(TO.toISOString());
    });
  });
});
