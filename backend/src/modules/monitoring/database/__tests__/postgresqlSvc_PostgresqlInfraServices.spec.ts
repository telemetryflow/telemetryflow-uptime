/**
 * db-postgresql Infrastructure Services — Unit Tests
 *
 * Covers the three infrastructure services exported from
 * db-postgresql/infrastructure/services:
 *
 *  - ClickHouseQueryBuilder: MV-aware routing (raw/1m/1h/1d) + recommendedStep
 *      buckets + per-resolution value/timeBucket expressions
 *  - EncryptionAdapter: encrypt/decrypt/mask delegation to CredentialEncryptionService
 *  - PostgreSQLAnalysisPrompts: static prompt constants + builder methods
 *      (query optimization / vacuum tuning / index recommendation) — verifies
 *      that builders include the supplied payload and JSON schema requirements
 *
 * No external services required.
 */
import {
  ClickHouseQueryBuilder,
  RollupResolution,
} from '../db-postgresql/infrastructure/services/ClickHouseQueryBuilder';
import { EncryptionAdapter } from '../db-postgresql/infrastructure/services/EncryptionAdapter';
import { PostgreSQLAnalysisPrompts } from '../db-postgresql/infrastructure/services/PostgreSQLAnalysisPrompts';

const DB = 'telemetryflow_db';
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// ---------------------------------------------------------------------------
// ClickHouseQueryBuilder
// ---------------------------------------------------------------------------

describe('ClickHouseQueryBuilder', () => {
  describe('resolveMetricsRollup — MV routing', () => {
    it('routes ranges <= 6h to raw db_postgresql_metrics', () => {
      const start = Date.now() - (6 * HOUR_MS);
      const end = Date.now();
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);

      expect(res.table).toBe('telemetryflow_db.db_postgresql_metrics');
      expect(res.timestampCol).toBe('timestamp');
      expect(res.isMaterializedView).toBe(false);
      expect(res.engineType).toBe('raw');
      expect(res.intervalSeconds).toBe(0);
    });

    it('routes 6h < range <= 48h to 1m SummingMV', () => {
      const start = Date.now() - (12 * HOUR_MS);
      const end = Date.now();
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);

      expect(res.table).toBe('telemetryflow_db.db_postgresql_metrics_1m_target');
      expect(res.isMaterializedView).toBe(true);
      expect(res.engineType).toBe('summing');
      expect(res.intervalSeconds).toBe(60);
    });

    it('routes 48h < range <= 30d to 1h AggregatingMV', () => {
      const start = Date.now() - (5 * DAY_MS);
      const end = Date.now();
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);

      expect(res.table).toBe('telemetryflow_db.db_postgresql_metrics_1h_target');
      expect(res.isMaterializedView).toBe(true);
      expect(res.engineType).toBe('aggregating');
      expect(res.intervalSeconds).toBe(3600);
    });

    it('routes range > 30d to 1d AggregatingMV', () => {
      const start = Date.now() - (60 * DAY_MS);
      const end = Date.now();
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);

      expect(res.table).toBe('telemetryflow_db.db_postgresql_metrics_1d_target');
      expect(res.isMaterializedView).toBe(true);
      expect(res.engineType).toBe('aggregating');
      expect(res.intervalSeconds).toBe(86400);
    });

    it('returns resolution at exactly 6h boundary as raw', () => {
      const start = 0;
      const end = 6 * HOUR_MS;
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);
      expect(res.engineType).toBe('raw');
    });

    it('returns 1m MV at exactly 48h boundary', () => {
      const start = 0;
      const end = 48 * HOUR_MS;
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);
      expect(res.engineType).toBe('summing');
    });

    it('returns 1h MV at exactly 30d boundary', () => {
      const start = 0;
      const end = 30 * DAY_MS;
      const res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);
      expect(res.engineType).toBe('aggregating');
      expect(res.intervalSeconds).toBe(3600);
    });
  });

  describe('RawResolution — timeBucket + valueExpression', () => {
    const start = Date.now() - HOUR_MS;
    const end = Date.now();
    let res: RollupResolution;

    beforeEach(() => {
      res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);
    });

    it('builds timeBucketExpression with toStartOfInterval', () => {
      expect(res.timeBucketExpression(60)).toBe(
        'toStartOfInterval(timestamp, INTERVAL 60 SECOND) AS ts',
      );
    });

    it('uses custom alias when provided', () => {
      expect(res.timeBucketExpression(300, 'bucket')).toContain('AS bucket');
    });

    it('returns sum/min/max/count/avg for valueExpression', () => {
      expect(res.valueExpression('sum')).toBe('sum(value)');
      expect(res.valueExpression('min')).toBe('min(value)');
      expect(res.valueExpression('max')).toBe('max(value)');
      expect(res.valueExpression('count')).toBe('count()');
      expect(res.valueExpression('avg')).toBe('avg(value)');
    });

    it('defaults unknown aggType to avg', () => {
      expect(res.valueExpression('unknown')).toBe('avg(value)');
    });
  });

  describe('SummingMVResolution — timeBucket + valueExpression', () => {
    let res: RollupResolution;

    beforeEach(() => {
      const start = Date.now() - (12 * HOUR_MS);
      const end = Date.now();
      res = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start, end, 60);
    });

    it('passes through timestamp when step equals interval', () => {
      // SummingMV uses 60s interval
      expect(res.timeBucketExpression(60)).toBe('timestamp AS ts');
    });

    it('falls back to toStartOfInterval when step differs from interval', () => {
      expect(res.timeBucketExpression(300)).toBe(
        'toStartOfInterval(timestamp, INTERVAL 300 SECOND) AS ts',
      );
    });

    it('valueExpression supports sum/count/avg only (no min/max)', () => {
      expect(res.valueExpression('sum')).toBe('sum(value)');
      expect(res.valueExpression('count')).toBe('count()');
      expect(res.valueExpression('avg')).toBe('avg(value)');
      // Falls through to default avg
      expect(res.valueExpression('min')).toBe('avg(value)');
      expect(res.valueExpression('max')).toBe('avg(value)');
    });
  });

  describe('AggregatingMVResolution — timeBucket + valueExpression', () => {
    let res1h: RollupResolution;
    let res1d: RollupResolution;

    beforeEach(() => {
      const start1h = Date.now() - (5 * DAY_MS);
      const now = Date.now();
      res1h = ClickHouseQueryBuilder.resolveMetricsRollup(DB, start1h, now, 60);
      res1d = ClickHouseQueryBuilder.resolveMetricsRollup(DB, now - (60 * DAY_MS), now, 60);
    });

    it('1h MV uses *Merge() functions for aggregating engine', () => {
      expect(res1h.valueExpression('avg')).toBe('avgMerge(avg_value)');
      expect(res1h.valueExpression('min')).toBe('minMerge(min_value)');
      expect(res1h.valueExpression('max')).toBe('maxMerge(max_value)');
      expect(res1h.valueExpression('count')).toBe('countMerge(count_value)');
      expect(res1h.valueExpression('p95')).toBe('quantileMerge(0.95)(p95_value)');
    });

    it('1h MV falls back to sum(value) (not in AggregatingMT)', () => {
      expect(res1h.valueExpression('sum')).toBe('sum(value)');
    });

    it('1h MV defaults unknown aggType to avgMerge', () => {
      expect(res1h.valueExpression('unknown')).toBe('avgMerge(avg_value)');
    });

    it('1h MV passes through timestamp when step equals interval', () => {
      expect(res1h.timeBucketExpression(3600)).toBe('timestamp AS ts');
    });

    it('1d MV has 86400s interval', () => {
      expect(res1d.intervalSeconds).toBe(86400);
    });

    it('1d MV passes through timestamp when step equals interval', () => {
      expect(res1d.timeBucketExpression(86400)).toBe('timestamp AS ts');
    });
  });

  describe('recommendedStep', () => {
    it('returns 60s (1m) for ranges <= 6h', () => {
      expect(ClickHouseQueryBuilder.recommendedStep(0, 6 * HOUR_MS)).toBe(60);
    });

    it('returns 300s (5m) for ranges <= 48h', () => {
      expect(ClickHouseQueryBuilder.recommendedStep(0, 48 * HOUR_MS)).toBe(300);
    });

    it('returns 3600s (1h) for ranges <= 14d', () => {
      expect(ClickHouseQueryBuilder.recommendedStep(0, 14 * DAY_MS)).toBe(3600);
    });

    it('returns 21600s (6h) for ranges <= 30d', () => {
      expect(ClickHouseQueryBuilder.recommendedStep(0, 30 * DAY_MS)).toBe(21600);
    });

    it('returns 86400s (1d) for ranges > 30d', () => {
      expect(ClickHouseQueryBuilder.recommendedStep(0, 60 * DAY_MS)).toBe(86400);
    });
  });
});

// ---------------------------------------------------------------------------
// EncryptionAdapter
// ---------------------------------------------------------------------------

describe('EncryptionAdapter', () => {
  let adapter: EncryptionAdapter;
  let encryption: any;

  beforeEach(() => {
    encryption = {
      encrypt: jest.fn().mockReturnValue('encrypted-payload'),
      decrypt: jest.fn().mockReturnValue('plaintext-password'),
      mask: jest.fn().mockReturnValue('********'),
    };
    adapter = new EncryptionAdapter(encryption);
  });

  describe('encrypt', () => {
    it('delegates to CredentialEncryptionService.encrypt', () => {
      const result = adapter.encrypt('plaintext-password');
      expect(encryption.encrypt).toHaveBeenCalledWith('plaintext-password');
      expect(result).toBe('encrypted-payload');
    });

    it('propagates errors from underlying service', () => {
      encryption.encrypt.mockImplementation(() => { throw new Error('key missing'); });
      expect(() => adapter.encrypt('p')).toThrow('key missing');
    });
  });

  describe('decrypt', () => {
    it('delegates to CredentialEncryptionService.decrypt', () => {
      const result = adapter.decrypt('encrypted-payload');
      expect(encryption.decrypt).toHaveBeenCalledWith('encrypted-payload');
      expect(result).toBe('plaintext-password');
    });

    it('propagates errors from underlying service', () => {
      encryption.decrypt.mockImplementation(() => { throw new Error('bad ciphertext'); });
      expect(() => adapter.decrypt('x')).toThrow('bad ciphertext');
    });
  });

  describe('mask', () => {
    it('delegates to CredentialEncryptionService.mask', () => {
      const result = adapter.mask();
      expect(encryption.mask).toHaveBeenCalled();
      expect(result).toBe('********');
    });
  });
});

// ---------------------------------------------------------------------------
// PostgreSQLAnalysisPrompts
// ---------------------------------------------------------------------------

describe('PostgreSQLAnalysisPrompts', () => {
  describe('static system prompt constants', () => {
    it('QUERY_OPTIMIZATION_SYSTEM is a non-empty string requiring JSON-only output', () => {
      expect(typeof PostgreSQLAnalysisPrompts.QUERY_OPTIMIZATION_SYSTEM).toBe('string');
      expect(PostgreSQLAnalysisPrompts.QUERY_OPTIMIZATION_SYSTEM.length).toBeGreaterThan(0);
      expect(PostgreSQLAnalysisPrompts.QUERY_OPTIMIZATION_SYSTEM).toContain('valid JSON');
    });

    it('VACUUM_TUNING_SYSTEM references XID wraparound', () => {
      expect(PostgreSQLAnalysisPrompts.VACUUM_TUNING_SYSTEM).toContain('XID');
      expect(PostgreSQLAnalysisPrompts.VACUUM_TUNING_SYSTEM).toContain('wraparound');
    });

    it('INDEX_RECOMMENDATION_SYSTEM mentions multiple index types', () => {
      const prompt = PostgreSQLAnalysisPrompts.INDEX_RECOMMENDATION_SYSTEM;
      expect(prompt).toContain('B-tree');
      expect(prompt).toContain('BRIN');
      expect(prompt).toContain('CONCURRENTLY');
    });
  });

  describe('buildQueryOptimizationPrompt', () => {
    it('serializes queries, tableStats, indexStats as JSON blocks', () => {
      const queries = [{ id: 'q1', meanTime: 12.3 }];
      const tableStats = [{ name: 'users' }];
      const indexStats = [{ name: 'users_pkey' }];
      const metadata = { version: '16.2' };

      const prompt = PostgreSQLAnalysisPrompts.buildQueryOptimizationPrompt({
        queries, tableStats, indexStats, instanceMetadata: metadata,
      });

      expect(prompt).toContain('"id": "q1"');
      expect(prompt).toContain('"name": "users"');
      expect(prompt).toContain('"name": "users_pkey"');
      expect(prompt).toContain('"version": "16.2"');
      expect(prompt).toContain('query_rewrite');
      expect(prompt).toContain('recommendations');
    });

    it('substitutes "Not available" when instanceMetadata missing', () => {
      const prompt = PostgreSQLAnalysisPrompts.buildQueryOptimizationPrompt({
        queries: [], tableStats: [], indexStats: [],
      });
      expect(prompt).toContain('Not available');
    });
  });

  describe('buildVacuumTuningPrompt', () => {
    it('serializes vacuumMetrics and tableStats', () => {
      const vacuumMetrics = [{ table: 'orders', deadTuples: 1000 }];
      const tableStats = [{ table: 'orders', liveTuples: 5000 }];

      const prompt = PostgreSQLAnalysisPrompts.buildVacuumTuningPrompt({
        vacuumMetrics, tableStats,
      });

      expect(prompt).toContain('"deadTuples": 1000');
      expect(prompt).toContain('"liveTuples": 5000');
      expect(prompt).toContain('xidWraparoundRisk');
      expect(prompt).toContain('riskLevel');
    });

    it('includes both global and table-specific scope in schema', () => {
      const prompt = PostgreSQLAnalysisPrompts.buildVacuumTuningPrompt({
        vacuumMetrics: [], tableStats: [],
      });
      expect(prompt).toContain('global');
      expect(prompt).toContain('table_specific');
    });
  });

  describe('buildIndexRecommendationPrompt', () => {
    it('serializes tableStats and indexStats', () => {
      const tableStats = [{ name: 'orders', seqScan: 1000 }];
      const indexStats = [{ name: 'orders_pkey', scans: 0 }];

      const prompt = PostgreSQLAnalysisPrompts.buildIndexRecommendationPrompt({
        tableStats, indexStats,
      });

      expect(prompt).toContain('"seqScan": 1000');
      expect(prompt).toContain('"scans": 0');
      expect(prompt).toContain('create_index');
      expect(prompt).toContain('drop_index');
      expect(prompt).toContain('reindex');
    });

    it('requires indexType enum including btree, gin, gist, brin, hash', () => {
      const prompt = PostgreSQLAnalysisPrompts.buildIndexRecommendationPrompt({
        tableStats: [], indexStats: [],
      });
      ['btree', 'gin', 'gist', 'brin', 'hash'].forEach((t) => {
        expect(prompt).toContain(t);
      });
    });
  });
});
