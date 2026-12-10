import { AggregationInterval, AggregationType, FillStrategy, SortOrder } from '../AggregationInterval';

describe('AggregationInterval', () => {
  describe('static instances', () => {
    it('should have correct label and seconds for ONE_MINUTE', () => {
      expect(AggregationInterval.ONE_MINUTE.label).toBe('1m');
      expect(AggregationInterval.ONE_MINUTE.seconds).toBe(60);
      expect(AggregationInterval.ONE_MINUTE.milliseconds).toBe(60_000);
    });

    it('should have correct label and seconds for ONE_HOUR', () => {
      expect(AggregationInterval.ONE_HOUR.label).toBe('1h');
      expect(AggregationInterval.ONE_HOUR.seconds).toBe(3600);
    });

    it('should have correct label and seconds for ONE_DAY', () => {
      expect(AggregationInterval.ONE_DAY.label).toBe('1d');
      expect(AggregationInterval.ONE_DAY.seconds).toBe(86400);
    });

    it('should have correct label and seconds for ONE_WEEK', () => {
      expect(AggregationInterval.ONE_WEEK.label).toBe('1w');
      expect(AggregationInterval.ONE_WEEK.seconds).toBe(7 * 86400);
    });
  });

  describe('fromString', () => {
    it('should return the matching static instance for a valid label', () => {
      expect(AggregationInterval.fromString('1m')).toBe(AggregationInterval.ONE_MINUTE);
      expect(AggregationInterval.fromString('5m')).toBe(AggregationInterval.FIVE_MINUTES);
      expect(AggregationInterval.fromString('15m')).toBe(AggregationInterval.FIFTEEN_MINUTES);
      expect(AggregationInterval.fromString('30m')).toBe(AggregationInterval.THIRTY_MINUTES);
      expect(AggregationInterval.fromString('1h')).toBe(AggregationInterval.ONE_HOUR);
      expect(AggregationInterval.fromString('6h')).toBe(AggregationInterval.SIX_HOURS);
      expect(AggregationInterval.fromString('12h')).toBe(AggregationInterval.TWELVE_HOURS);
      expect(AggregationInterval.fromString('1d')).toBe(AggregationInterval.ONE_DAY);
      expect(AggregationInterval.fromString('1w')).toBe(AggregationInterval.ONE_WEEK);
    });

    it('should throw for an invalid label', () => {
      expect(() => AggregationInterval.fromString('2m')).toThrow('Invalid interval: 2m');
      expect(() => AggregationInterval.fromString('')).toThrow();
      expect(() => AggregationInterval.fromString('10m')).toThrow();
    });
  });

  describe('fromSeconds', () => {
    it('should return the closest interval for an exact match', () => {
      expect(AggregationInterval.fromSeconds(60)).toBe(AggregationInterval.ONE_MINUTE);
      expect(AggregationInterval.fromSeconds(300)).toBe(AggregationInterval.FIVE_MINUTES);
      expect(AggregationInterval.fromSeconds(3600)).toBe(AggregationInterval.ONE_HOUR);
    });

    it('should return the closest interval when no exact match exists', () => {
      // 120s is closer to 1m (60) than to 5m (300)? No: |120-60|=60, |120-300|=180 → 1m
      expect(AggregationInterval.fromSeconds(120)).toBe(AggregationInterval.ONE_MINUTE);
      // 200s: |200-60|=140, |200-300|=100 → 5m
      expect(AggregationInterval.fromSeconds(200)).toBe(AggregationInterval.FIVE_MINUTES);
    });
  });

  describe('toClickHouseInterval', () => {
    it('should return MINUTE expression for 5m', () => {
      expect(AggregationInterval.FIVE_MINUTES.toClickHouseInterval()).toBe('INTERVAL 5 MINUTE');
    });

    it('should return HOUR expression for 1h', () => {
      expect(AggregationInterval.ONE_HOUR.toClickHouseInterval()).toBe('INTERVAL 1 HOUR');
    });

    it('should return DAY expression for 1d', () => {
      expect(AggregationInterval.ONE_DAY.toClickHouseInterval()).toBe('INTERVAL 1 DAY');
    });

    it('should return MINUTE expression for 15m', () => {
      expect(AggregationInterval.FIFTEEN_MINUTES.toClickHouseInterval()).toBe('INTERVAL 15 MINUTE');
    });
  });

  describe('toClickHouseFunction', () => {
    it('should return toStartOfMinute for 1m', () => {
      expect(AggregationInterval.ONE_MINUTE.toClickHouseFunction()).toBe('toStartOfMinute');
    });

    it('should return toStartOfFiveMinutes for 5m', () => {
      expect(AggregationInterval.FIVE_MINUTES.toClickHouseFunction()).toBe('toStartOfFiveMinutes');
    });

    it('should return toStartOfFifteenMinutes for 15m', () => {
      expect(AggregationInterval.FIFTEEN_MINUTES.toClickHouseFunction()).toBe('toStartOfFifteenMinutes');
    });

    it('should return toStartOfHour for 1h', () => {
      expect(AggregationInterval.ONE_HOUR.toClickHouseFunction()).toBe('toStartOfHour');
    });

    it('should return toStartOfDay for 1d', () => {
      expect(AggregationInterval.ONE_DAY.toClickHouseFunction()).toBe('toStartOfDay');
    });

    it('should return toStartOfWeek for 1w', () => {
      expect(AggregationInterval.ONE_WEEK.toClickHouseFunction()).toBe('toStartOfWeek');
    });

    it('should return toStartOfInterval expression for 30m (no dedicated function)', () => {
      const fn = AggregationInterval.THIRTY_MINUTES.toClickHouseFunction();
      expect(fn).toContain('toStartOfInterval');
      expect(fn).toContain('INTERVAL 30 MINUTE');
    });
  });

  describe('equals', () => {
    it('should return true for intervals with the same seconds', () => {
      expect(AggregationInterval.ONE_MINUTE.equals(AggregationInterval.ONE_MINUTE)).toBe(true);
    });

    it('should return false for different intervals', () => {
      expect(AggregationInterval.ONE_MINUTE.equals(AggregationInterval.ONE_HOUR)).toBe(false);
    });
  });

  describe('toString', () => {
    it('should return the label string', () => {
      expect(AggregationInterval.ONE_HOUR.toString()).toBe('1h');
      expect(AggregationInterval.ONE_DAY.toString()).toBe('1d');
    });
  });
});

describe('AggregationType enum', () => {
  it('should have all expected values', () => {
    expect(AggregationType.COUNT).toBe('count');
    expect(AggregationType.SUM).toBe('sum');
    expect(AggregationType.AVG).toBe('avg');
    expect(AggregationType.MIN).toBe('min');
    expect(AggregationType.MAX).toBe('max');
    expect(AggregationType.P50).toBe('p50');
    expect(AggregationType.P99).toBe('p99');
    expect(AggregationType.RATE).toBe('rate');
    expect(AggregationType.INCREASE).toBe('increase');
    expect(AggregationType.HISTOGRAM).toBe('histogram');
  });
});

describe('FillStrategy enum', () => {
  it('should have all expected values', () => {
    expect(FillStrategy.NULL).toBe('null');
    expect(FillStrategy.ZERO).toBe('zero');
    expect(FillStrategy.PREVIOUS).toBe('previous');
    expect(FillStrategy.LINEAR).toBe('linear');
  });
});

describe('SortOrder enum', () => {
  it('should have ASC and DESC values', () => {
    expect(SortOrder.ASC).toBe('ASC');
    expect(SortOrder.DESC).toBe('DESC');
  });
});
