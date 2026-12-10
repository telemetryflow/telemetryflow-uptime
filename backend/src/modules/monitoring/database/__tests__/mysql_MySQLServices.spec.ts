import { Test, TestingModule } from '@nestjs/testing';
import { PasswordEncryptionService } from '../db-mysql/application/services/PasswordEncryption.service';
import { MariaDBMetricsService } from '../db-mysql/application/services/MariaDBMetrics.service';
import { MariaDBUserStatsService } from '../db-mysql/application/services/MariaDBUserStats.service';
import { PerconaMetricsService } from '../db-mysql/application/services/PerconaMetrics.service';
import { PerconaUserStatsService } from '../db-mysql/application/services/PerconaUserStats.service';
import { ColumnStoreStorageService } from '../db-mysql/application/services/ColumnStoreStorage.service';
import { MySQLMetricsService } from '../db-mysql/application/services/MySQLMetrics.service';
import { QueryAnalyticsService } from '../db-mysql/application/services/QueryAnalytics.service';
import { SchemaMonitoringService } from '../db-mysql/application/services/SchemaMonitoring.service';
import { MySQLMetricsRepository } from '../db-mysql/infrastructure/persistence/repositories/MySQLMetricsRepository';
import { ClickHouseService } from '../shared/clickhouse/clickhouse.service';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = '123e4567-e89b-12d3-a456-426614174001';

function createMockClickHouse(queryResult: any = []) {
  return {
    getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
    getClient: jest.fn().mockReturnValue({
      query: jest.fn().mockResolvedValue({
        json: jest.fn().mockResolvedValue(queryResult),
      }),
    }),
  };
}

function createMockCHWithResults(results: any[]) {
  let callIndex = 0;
  return {
    getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
    getClient: jest.fn().mockReturnValue({
      query: jest.fn().mockImplementation(() => {
        const result = results[callIndex++] || [];
        return Promise.resolve({
          json: jest.fn().mockResolvedValue(result),
        });
      }),
    }),
  };
}

describe('PasswordEncryptionService', () => {
  let service: PasswordEncryptionService;

  beforeEach(() => {
    process.env.DB_MONITORING_ENCRYPTION_KEY = 'test-encryption-key-for-unit-tests-32b';
    service = new PasswordEncryptionService();
  });

  afterEach(() => {
    delete process.env.DB_MONITORING_ENCRYPTION_KEY;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should use default key when env var not set', () => {
    delete process.env.DB_MONITORING_ENCRYPTION_KEY;
    const svc = new PasswordEncryptionService();
    expect(svc).toBeDefined();
  });

  it('should encrypt and decrypt a string correctly', () => {
    const plaintext = 'my-secret-password';
    const encrypted = service.encrypt(plaintext);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it('should produce different ciphertext for same plaintext', () => {
    const plaintext = 'same-password';
    const encrypted1 = service.encrypt(plaintext);
    const encrypted2 = service.encrypt(plaintext);
    expect(encrypted1).not.toBe(encrypted2);
  });

  it('should produce encrypted string with three colon-separated parts', () => {
    const encrypted = service.encrypt('test');
    const parts = encrypted.split(':');
    expect(parts).toHaveLength(3);
  });

  it('should handle empty string encryption', () => {
    const encrypted = service.encrypt('');
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe('');
  });

  it('should handle long strings', () => {
    const longStr = 'a'.repeat(10000);
    const encrypted = service.encrypt(longStr);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(longStr);
  });

  it('should handle special characters', () => {
    const special = 'p@$$w0rd!#%^&*()_+-=[]{}|;:,.<>?/~`"\'\\';
    const encrypted = service.encrypt(special);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(special);
  });

  it('should handle unicode characters', () => {
    const unicode = '密码パスワードмотdeпасівод🔥';
    const encrypted = service.encrypt(unicode);
    const decrypted = service.decrypt(encrypted);
    expect(decrypted).toBe(unicode);
  });

  it('should throw on corrupted ciphertext', () => {
    expect(() => service.decrypt('not-valid-encrypted')).toThrow();
  });

  it('should throw on tampered auth tag', () => {
    const encrypted = service.encrypt('test');
    const parts = encrypted.split(':');
    parts[1] = Buffer.from('tampered').toString('base64');
    const tampered = parts.join(':');
    expect(() => service.decrypt(tampered)).toThrow();
  });

  it('should throw on wrong key', () => {
    const encrypted = service.encrypt('test');
    process.env.DB_MONITORING_ENCRYPTION_KEY = 'different-key-entirely-32-bytes!!';
    const svc2 = new PasswordEncryptionService();
    expect(() => svc2.decrypt(encrypted)).toThrow();
  });

  it('should produce base64 encoded parts', () => {
    const encrypted = service.encrypt('test');
    const parts = encrypted.split(':');
    for (const part of parts) {
      expect(Buffer.from(part, 'base64').toString('base64')).toBe(part);
    }
  });

  it('should round-trip multiple times', () => {
    const passwords = ['pass1', 'pass2', 'pass3', 'pass4', 'pass5'];
    for (const pw of passwords) {
      expect(service.decrypt(service.encrypt(pw))).toBe(pw);
    }
  });
});

describe('MariaDBMetricsService', () => {
  let service: MariaDBMetricsService;
  let mockCH: ReturnType<typeof createMockClickHouse>;

  const from = new Date('2025-01-01T00:00:00Z');
  const to = new Date('2025-01-01T01:00:00Z');

  describe('getQueryCacheMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.qcache.hit_ratio', value: 85.5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.qcache.fragmentation', value: 12.3, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.qcache.hit_ratio', value: 90.0, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.qcache.memory_utilization', value: 75.0, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should return transformed query cache metrics', async () => {
      const result = await service.getQueryCacheMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.hitRatio).toBe(90);
      expect(result.fragmentation).toBe(12.3);
      expect(result.memoryUtilization).toBe(75);
      expect(result.timeSeries).toBeDefined();
      expect(result.timeSeries.hitRatio).toHaveLength(2);
    });

    it('should return 0 values for empty data', async () => {
      mockCH = createMockClickHouse([]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      const result = await service.getQueryCacheMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.hitRatio).toBe(0);
      expect(result.fragmentation).toBe(0);
      expect(result.freeMemory).toBe(0);
      expect(result.lowmemPrunes).toBe(0);
    });

    it('should throw NotFoundException on query error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('connection refused')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      await expect(service.getQueryCacheMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch query cache metrics');
    });
  });

  describe('getAriaMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.pagecache.hit_ratio', value: 0.95, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.pagecache.blocks_used', value: 200, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.aria.pagecache.hit_ratio', value: 0.97, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.pagecache.blocks_unused', value: 800, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.pagecache.blocks_not_flushed', value: 5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.reads', value: 1000, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.aria.writes', value: 500, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
    });

    it('should return transformed aria metrics with latest values', async () => {
      const result = await service.getAriaMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pagecacheHitRatio).toBe(0.97);
      expect(result.blocksUsed).toBe(200);
      expect(result.blocksUnused).toBe(800);
      expect(result.blocksNotFlushed).toBe(5);
      expect(result.timeSeries.pagecacheHitRatio).toHaveLength(2);
    });

    it('should return 0 for missing metrics', async () => {
      mockCH = createMockClickHouse([]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      const result = await service.getAriaMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pagecacheHitRatio).toBe(0);
      expect(result.blocksUsed).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      await expect(service.getAriaMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch Aria metrics');
    });
  });

  describe('getColumnStoreMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.extent_total', value: 1000, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.extent_used', value: 500, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.pm_cache_hit_ratio', value: 0.85, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.pm_cache_blocks_used', value: 200, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.pm_cache_blocks_total', value: 500, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.batch_insert_rows', value: 10000, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.columnstore.batch_insert_blocks', value: 50, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
    });

    it('should return transformed columnstore metrics', async () => {
      const result = await service.getColumnStoreMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.extentTotal).toBe(1000);
      expect(result.extentUsed).toBe(500);
      expect(result.pmCacheHitRatio).toBe(0.85);
      expect(result.timeSeries).toBeDefined();
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      await expect(service.getColumnStoreMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch ColumnStore metrics');
    });
  });

  describe('getSpiderMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.conn_pool_used', value: 5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.conn_pool_total', value: 20, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.link_errors', value: 3, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.link_threads_running', value: 2, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.direct_errors', value: 1, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
    });

    it('should return transformed spider metrics with utilization', async () => {
      const result = await service.getSpiderMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.connPoolUsed).toBe(5);
      expect(result.connPoolTotal).toBe(20);
      expect(result.connPoolUtilization).toBe(0.25);
      expect(result.linkErrors).toBe(3);
      expect(result.linkThreadsRunning).toBe(2);
      expect(result.directErrors).toBe(1);
    });

    it('should return 0 utilization when total is 0', async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.conn_pool_used', value: 0, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.spider.conn_pool_total', value: 0, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      const result = await service.getSpiderMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.connPoolUtilization).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      await expect(service.getSpiderMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch Spider metrics');
    });
  });

  describe('getThreadPoolMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.threads', value: 16, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.active_threads', value: 4, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.idle_threads', value: 12, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.overflows', value: 2, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.waits', value: 100, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.queues', value: 8, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
    });

    it('should return transformed thread pool metrics with utilization', async () => {
      const result = await service.getThreadPoolMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.threads).toBe(16);
      expect(result.activeThreads).toBe(4);
      expect(result.idleThreads).toBe(12);
      expect(result.overflows).toBe(2);
      expect(result.waits).toBe(100);
      expect(result.queues).toBe(8);
      expect(result.utilization).toBe(0.25);
    });

    it('should return 0 utilization when threads is 0', async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.active_threads', value: 0, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      const result = await service.getThreadPoolMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.utilization).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBMetricsService>(MariaDBMetricsService);
      await expect(service.getThreadPoolMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch thread pool metrics');
    });
  });
});

describe('MariaDBUserStatsService', () => {
  let service: MariaDBUserStatsService;
  let mockCH: ReturnType<typeof createMockCHWithResults>;

  const from = new Date('2025-01-01T00:00:00Z');
  const to = new Date('2025-01-01T01:00:00Z');

  describe('getUserStats', () => {
    beforeEach(async () => {
      mockCH = createMockCHWithResults([
        [
          { user: 'root', cpuTime: 200.5, rowsRead: 5000, rowsWritten: 1000, totalConnections: 50, concurrentConnections: 5, busyTime: 100, selectCommands: 300, updateCommands: 100 },
          { user: 'app_user', cpuTime: 50.0, rowsRead: 2000, rowsWritten: 500, totalConnections: 20, concurrentConnections: 3, busyTime: 30, selectCommands: 150, updateCommands: 50 },
        ],
        [{ total: 2 }],
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should return user stats with pagination', async () => {
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.users).toHaveLength(2);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.pageSize).toBe(10);
      expect((result.users as any[])[0].user).toBe('root');
    });

    it('should accept custom sort, order, page, pageSize', async () => {
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to, 'rows_read', 'ASC', 2, 5);
      expect(result.pagination.page).toBe(2);
      expect(result.pagination.pageSize).toBe(5);
    });

    it('should handle empty results', async () => {
      mockCH = createMockCHWithResults([[], [{ total: 0 }]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.users).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });

    it('should handle missing total in count result', async () => {
      mockCH = createMockCHWithResults([[], []]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pagination.total).toBe(0);
    });

    it('should throw NotFoundException on query error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      await expect(service.getUserStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch user stats');
    });

    it('should use cpuTime as default sort field for unknown sortBy', async () => {
      mockCH = createMockCHWithResults([[], [{ total: 0 }]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      await service.getUserStats(INSTANCE_ID, ORG_ID, from, to, 'unknown_field');
      const queryCall = mockCH.getClient().query.mock.calls[0][0];
      expect(queryCall.query).toContain('ORDER BY cpuTime');
    });
  });

  describe('getReplicationChannels', () => {
    beforeEach(async () => {
      mockCH = createMockCHWithResults([[
        { name: 'channel1', ioRunning: true, sqlRunning: true, lagSeconds: 0.5, retriedTransactions: 0 },
        { name: 'channel2', ioRunning: false, sqlRunning: false, lagSeconds: 10.0, retriedTransactions: 5 },
      ]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
    });

    it('should return replication channels', async () => {
      const result = await service.getReplicationChannels(INSTANCE_ID, ORG_ID, from, to);
      expect(result.channels).toHaveLength(2);
      expect((result.channels as any[])[0].name).toBe('channel1');
    });

    it('should return empty channels', async () => {
      mockCH = createMockCHWithResults([[]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      const result = await service.getReplicationChannels(INSTANCE_ID, ORG_ID, from, to);
      expect(result.channels).toEqual([]);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MariaDBUserStatsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<MariaDBUserStatsService>(MariaDBUserStatsService);
      await expect(service.getReplicationChannels(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch replication channels');
    });
  });
});

describe('PerconaMetricsService', () => {
  let service: PerconaMetricsService;
  let mockCH: ReturnType<typeof createMockClickHouse>;

  const from = new Date('2025-01-01T00:00:00Z');
  const to = new Date('2025-01-01T01:00:00Z');

  describe('getQueryResponseTime', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.p50', value: 0.005, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.p95', value: 0.05, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.query_response_time.p50', value: 0.006, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.p99', value: 0.1, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.pct_below_1ms', value: 0.8, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.pct_above_100ms', value: 0.01, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should return query response time percentiles', async () => {
      const result = await service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to);
      expect(result.p50).toBe(0.006);
      expect(result.p95).toBe(0.05);
      expect(result.p99).toBe(0.1);
      expect(result.pctBelow1ms).toBe(0.8);
      expect(result.pctAbove100ms).toBe(0.01);
    });

    it('should handle bucket data with string labels', async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.bucket_count', value: 100, labels: '{"bucket":"0-1ms"}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.bucket_total', value: 0.5, labels: '{"bucket":"0-1ms"}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      const result = await service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to);
      expect(result.buckets['0-1ms']).toBeDefined();
      expect(result.buckets['0-1ms'][0].count).toBe(100);
      expect(result.buckets['0-1ms'][0].total).toBe(0.5);
    });

    it('should handle bucket data with parsed labels', async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.query_response_time.bucket_count', value: 50, labels: { bucket: '1-10ms' } },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      const result = await service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to);
      expect(result.buckets['1-10ms']).toBeDefined();
      expect(result.buckets['1-10ms'][0].count).toBe(50);
    });

    it('should merge bucket_count and bucket_total for same time', async () => {
      const t = '2025-01-01T00:00:00';
      mockCH = createMockClickHouse([
        { time: t, metric_name: 'db.mysql.query_response_time.bucket_count', value: 30, labels: '{"bucket":"10-100ms"}' },
        { time: t, metric_name: 'db.mysql.query_response_time.bucket_total', value: 1.5, labels: '{"bucket":"10-100ms"}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      const result = await service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to);
      expect(result.buckets['10-100ms']).toHaveLength(1);
      expect(result.buckets['10-100ms'][0].count).toBe(30);
      expect(result.buckets['10-100ms'][0].total).toBe(1.5);
    });

    it('should handle bucket_total arriving before bucket_count', async () => {
      const t = '2025-01-01T00:00:00';
      mockCH = createMockClickHouse([
        { time: t, metric_name: 'db.mysql.query_response_time.bucket_total', value: 2.0, labels: '{"bucket":"100ms+"}' },
        { time: t, metric_name: 'db.mysql.query_response_time.bucket_count', value: 10, labels: '{"bucket":"100ms+"}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      const result = await service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to);
      expect(result.buckets['100ms+'][0].count).toBe(10);
      expect(result.buckets['100ms+'][0].total).toBe(2);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      await expect(service.getQueryResponseTime(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch query response time');
    });
  });

  describe('getPXCStatus', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.pxc.cluster_health', value: 1, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.pxc.cluster_health', value: 1, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.pxc.flow_control_impact', value: 0.1, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.pxc.certification_efficiency', value: 99.5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.pxc.write_throughput', value: 500, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.pxc.replication_throughput', value: 300, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
    });

    it('should return PXC status with latest values', async () => {
      const result = await service.getPXCStatus(INSTANCE_ID, ORG_ID, from, to);
      expect(result.clusterHealth).toBe(1);
      expect(result.flowControlImpact).toBe(0.1);
      expect(result.certificationEfficiency).toBe(99.5);
      expect(result.writeThroughput).toBe(500);
      expect(result.replicationThroughput).toBe(300);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      await expect(service.getPXCStatus(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch PXC metrics');
    });
  });

  describe('getThreadPoolMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.threads', value: 32, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.active_threads', value: 8, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.idle_threads', value: 24, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.overflows', value: 5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.waits', value: 200, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.queues', value: 16, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.high_prio_threads', value: 4, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.high_prio_overflows', value: 1, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.threadpool.utilization', value: 0.25, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
    });

    it('should return Percona thread pool metrics', async () => {
      const result = await service.getThreadPoolMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.threads).toBe(32);
      expect(result.activeThreads).toBe(8);
      expect(result.idleThreads).toBe(24);
      expect(result.overflows).toBe(5);
      expect(result.waits).toBe(200);
      expect(result.queues).toBe(16);
      expect(result.highPrioThreads).toBe(4);
      expect(result.highPrioOverflows).toBe(1);
      expect(result.utilization).toBe(0.25);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      await expect(service.getThreadPoolMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch Percona thread pool metrics');
    });
  });

  describe('getXtraBackupMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.xtrabackup.changed_pages', value: 5000, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.xtrabackup.changed_pages', value: 5500, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.xtrabackup.oldest_lsn', value: 123456789, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
    });

    it('should return XtraBackup metrics with latest values', async () => {
      const result = await service.getXtraBackupMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.changedPages).toBe(5500);
      expect(result.oldestLsn).toBe(123456789);
      expect(result.timeSeries).toBeDefined();
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      await expect(service.getXtraBackupMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch XtraBackup metrics');
    });
  });

  describe('getAuditMetrics', () => {
    beforeEach(async () => {
      mockCH = createMockClickHouse([
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.audit.events', value: 5000, labels: '{}' },
        { time: '2025-01-01T00:01:00', metric_name: 'db.mysql.audit.events', value: 5200, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.audit.events_filtered', value: 2000, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.audit.events_lost', value: 5, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.audit.events_written', value: 3000, labels: '{}' },
        { time: '2025-01-01T00:00:00', metric_name: 'db.mysql.audit.log_size', value: 1048576, labels: '{}' },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
    });

    it('should return audit metrics with latest values', async () => {
      const result = await service.getAuditMetrics(INSTANCE_ID, ORG_ID, from, to);
      expect(result.events).toBe(5200);
      expect(result.eventsFiltered).toBe(2000);
      expect(result.eventsLost).toBe(5);
      expect(result.eventsWritten).toBe(3000);
      expect(result.logSize).toBe(1048576);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaMetricsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaMetricsService>(PerconaMetricsService);
      await expect(service.getAuditMetrics(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch audit metrics');
    });
  });
});

describe('PerconaUserStatsService', () => {
  let service: PerconaUserStatsService;
  const from = new Date('2025-01-01T00:00:00Z');
  const to = new Date('2025-01-01T01:00:00Z');

  describe('getUserStats', () => {
    beforeEach(async () => {
      const mockCH = createMockCHWithResults([
        [{ user: 'percona_user', cpuTime: 100, rowsRead: 3000, rowsWritten: 800, totalConnections: 30, concurrentConnections: 4, busyTime: 50, selectCommands: 200, updateCommands: 80 }],
        [{ total: 1 }],
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaUserStatsService>(PerconaUserStatsService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should return percona user stats with pagination', async () => {
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.users).toHaveLength(1);
      expect((result.users as any[])[0].user).toBe('percona_user');
      expect(result.pagination.total).toBe(1);
    });

    it('should handle empty results', async () => {
      const mockCH = createMockCHWithResults([[], [{ total: 0 }]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaUserStatsService>(PerconaUserStatsService);
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.users).toEqual([]);
      expect(result.pagination.total).toBe(0);
    });

    it('should handle missing total in count', async () => {
      const mockCH = createMockCHWithResults([[], []]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaUserStatsService>(PerconaUserStatsService);
      const result = await service.getUserStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pagination.total).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaUserStatsService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<PerconaUserStatsService>(PerconaUserStatsService);
      await expect(service.getUserStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch Percona user stats');
    });

    it('should use default sort for unknown sortBy', async () => {
      const mockCH = createMockCHWithResults([[], [{ total: 0 }]]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          PerconaUserStatsService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<PerconaUserStatsService>(PerconaUserStatsService);
      await service.getUserStats(INSTANCE_ID, ORG_ID, from, to, 'unknown_field');
      const queryCall = mockCH.getClient().query.mock.calls[0][0];
      expect(queryCall.query).toContain('ORDER BY cpuTime');
    });
  });
});

describe('ColumnStoreStorageService', () => {
  let service: ColumnStoreStorageService;
  const from = new Date('2025-01-01T00:00:00Z');
  const to = new Date('2025-01-01T01:00:00Z');

  describe('getColumnStoreExtentStats', () => {
    beforeEach(async () => {
      const mockCH = createMockCHWithResults([
        [{ time: '2025-01-01T00:00:00', value: 1000 }, { time: '2025-01-01T00:01:00', value: 1100 }],
        [{ time: '2025-01-01T00:00:00', value: 500 }, { time: '2025-01-01T00:01:00', value: 550 }],
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
    });

    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should return extent stats with latest values and utilization', async () => {
      const result = await service.getColumnStoreExtentStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.extentTotal).toBe(1100);
      expect(result.extentUsed).toBe(550);
      expect(result.extentUtilization).toBe(550 / 1100);
      expect(result.timeSeries.extentTotal).toHaveLength(2);
      expect(result.timeSeries.extentUsed).toHaveLength(2);
    });

    it('should handle empty data with 0 values', async () => {
      const mockCH = createMockCHWithResults([[], []]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      const result = await service.getColumnStoreExtentStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.extentTotal).toBe(0);
      expect(result.extentUsed).toBe(0);
      expect(result.extentUtilization).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      await expect(service.getColumnStoreExtentStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch ColumnStore extent stats');
    });
  });

  describe('getPMCacheStats', () => {
    beforeEach(async () => {
      const mockCH = createMockCHWithResults([
        [{ time: '2025-01-01T00:00:00', value: 0.85 }],
        [{ time: '2025-01-01T00:00:00', value: 200 }],
        [{ time: '2025-01-01T00:00:00', value: 500 }],
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
    });

    it('should return PM cache stats', async () => {
      const result = await service.getPMCacheStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pmCacheHitRatio).toBe(0.85);
      expect(result.pmCacheBlocksUsed).toBe(200);
      expect(result.pmCacheBlocksTotal).toBe(500);
      expect(result.timeSeries.pmCacheHitRatio).toHaveLength(1);
    });

    it('should handle empty data', async () => {
      const mockCH = createMockCHWithResults([[], [], []]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      const result = await service.getPMCacheStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.pmCacheHitRatio).toBe(0);
      expect(result.pmCacheBlocksUsed).toBe(0);
      expect(result.pmCacheBlocksTotal).toBe(0);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      await expect(service.getPMCacheStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch PM cache stats');
    });
  });

  describe('getBatchInsertStats', () => {
    beforeEach(async () => {
      const mockCH = createMockCHWithResults([
        [{ time: '2025-01-01T00:00:00', value: 10000 }],
        [{ time: '2025-01-01T00:00:00', value: 50 }],
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
    });

    it('should return batch insert stats', async () => {
      const result = await service.getBatchInsertStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result.batchInsertRows).toHaveLength(1);
      expect(result.batchInsertBlocks).toHaveLength(1);
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      await expect(service.getBatchInsertStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch batch insert stats');
    });
  });

  describe('getTableStats', () => {
    beforeEach(async () => {
      const mockCH = createMockClickHouse([
        { database: 'app_db', table: 'users', totalRows: 10000, totalExtents: 50, totalSize: 52428800, avgCompressionRatio: 2.5 },
        { database: 'app_db', table: 'orders', totalRows: 50000, totalExtents: 200, totalSize: 104857600, avgCompressionRatio: 3.0 },
      ]);
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: mockCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
    });

    it('should return table stats sorted by totalSize DESC', async () => {
      const result = await service.getTableStats(INSTANCE_ID, ORG_ID, from, to);
      expect(result).toHaveLength(2);
      expect((result as any)[0].table).toBe('users');
      expect((result as any)[1].table).toBe('orders');
    });

    it('should throw NotFoundException on error', async () => {
      const errorCH = {
        getDatabase: jest.fn().mockReturnValue('tf_telemetry'),
        getClient: jest.fn().mockReturnValue({
          query: jest.fn().mockRejectedValue(new Error('fail')),
        }),
      };
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          ColumnStoreStorageService,
          { provide: ClickHouseService, useValue: errorCH },
        ],
      }).compile();
      service = module.get<ColumnStoreStorageService>(ColumnStoreStorageService);
      await expect(service.getTableStats(INSTANCE_ID, ORG_ID, from, to))
        .rejects.toThrow('Failed to fetch table stats');
    });
  });
});

describe('MySQLMetricsService', () => {
  let service: MySQLMetricsService;
  const mockMetricsRepo = {
    queryTimeSeries: jest.fn(),
    getLatestMetrics: jest.fn(),
    getAggregateStats: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MySQLMetricsService,
        { provide: MySQLMetricsRepository, useValue: mockMetricsRepo },
      ],
    }).compile();
    service = module.get<MySQLMetricsService>(MySQLMetricsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should delegate getMetrics to repository', async () => {
    const expected = [{ metricName: 'qps', data: [] }];
    mockMetricsRepo.queryTimeSeries.mockResolvedValue(expected);

    const result = await service.getMetrics(INSTANCE_ID, ['qps'], '2025-01-01', '2025-01-02', '60', 'UTC');

    expect(mockMetricsRepo.queryTimeSeries).toHaveBeenCalledWith(
      INSTANCE_ID, ['qps'], '2025-01-01', '2025-01-02', '60', 'UTC',
    );
    expect(result).toEqual(expected);
  });

  it('should delegate getMetricsSummary to repository with key metrics', async () => {
    const expected = [{ name: 'qps', value: 100 }];
    mockMetricsRepo.getLatestMetrics.mockResolvedValue(expected);

    const result = await service.getMetricsSummary(INSTANCE_ID);

    expect(mockMetricsRepo.getLatestMetrics).toHaveBeenCalledWith(INSTANCE_ID, [
      'db.mysql.connections.active', 'db.mysql.connections.max',
      'db.mysql.qps', 'db.mysql.tps',
      'db.mysql.buffer_pool_hit_ratio', 'db.mysql.connection_utilization',
      'db.mysql.replication_lag_seconds', 'db.mysql.threads_running',
    ]);
    expect(result).toEqual(expected);
  });

  it('should delegate getAggregateStats to repository', async () => {
    const expected = { totalInstances: 5 };
    mockMetricsRepo.getAggregateStats.mockResolvedValue(expected);

    const result = await service.getAggregateStats(ORG_ID);

    expect(mockMetricsRepo.getAggregateStats).toHaveBeenCalledWith(ORG_ID);
    expect(result).toEqual(expected);
  });
});

describe('QueryAnalyticsService', () => {
  let service: QueryAnalyticsService;
  const mockMetricsRepo = {
    queryDigests: jest.fn(),
    getDigestDetail: jest.fn(),
    getDigestTrend: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryAnalyticsService,
        { provide: MySQLMetricsRepository, useValue: mockMetricsRepo },
      ],
    }).compile();
    service = module.get<QueryAnalyticsService>(QueryAnalyticsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should delegate listDigests to repository', async () => {
    const expected = { rows: [{ digest: 'abc' }], total: 1 };
    mockMetricsRepo.queryDigests.mockResolvedValue(expected);

    const result = await service.listDigests(INSTANCE_ID, '2025-01-01', '2025-01-02', 'avg_time', 'DESC', 'app_db', 1, 20);

    expect(mockMetricsRepo.queryDigests).toHaveBeenCalledWith(
      INSTANCE_ID, '2025-01-01', '2025-01-02', 'avg_time', 'DESC', 'app_db', 1, 20,
    );
    expect(result).toEqual(expected);
  });

  it('should delegate getDigestDetail to repository', async () => {
    const expected = { digest: 'abc', queryText: 'SELECT 1' };
    mockMetricsRepo.getDigestDetail.mockResolvedValue(expected);

    const result = await service.getDigestDetail(INSTANCE_ID, 'abc', '2025-01-01', '2025-01-02');

    expect(mockMetricsRepo.getDigestDetail).toHaveBeenCalledWith(INSTANCE_ID, 'abc', '2025-01-01', '2025-01-02');
    expect(result).toEqual(expected);
  });

  it('should return null when digest not found', async () => {
    mockMetricsRepo.getDigestDetail.mockResolvedValue(null);

    const result = await service.getDigestDetail(INSTANCE_ID, 'nonexistent', '2025-01-01', '2025-01-02');
    expect(result).toBeNull();
  });

  it('should delegate getDigestTrend to repository', async () => {
    const expected = [{ timestamp: '2025-01-01', value: 5.0 }];
    mockMetricsRepo.getDigestTrend.mockResolvedValue(expected);

    const result = await service.getDigestTrend(INSTANCE_ID, 'abc', '2025-01-01', '2025-01-02');

    expect(mockMetricsRepo.getDigestTrend).toHaveBeenCalledWith(INSTANCE_ID, 'abc', '2025-01-01', '2025-01-02');
    expect(result).toEqual(expected);
  });
});

describe('SchemaMonitoringService', () => {
  let service: SchemaMonitoringService;
  const mockMetricsRepo = {
    getSchemaStats: jest.fn(),
    getTableDetails: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SchemaMonitoringService,
        { provide: MySQLMetricsRepository, useValue: mockMetricsRepo },
      ],
    }).compile();
    service = module.get<SchemaMonitoringService>(SchemaMonitoringService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should delegate getSchemaOverview to repository', async () => {
    const expected = { databases: 3, tables: 50 };
    mockMetricsRepo.getSchemaStats.mockResolvedValue(expected);

    const result = await service.getSchemaOverview(INSTANCE_ID);

    expect(mockMetricsRepo.getSchemaStats).toHaveBeenCalledWith(INSTANCE_ID);
    expect(result).toEqual(expected);
  });

  it('should delegate getTableDetails to repository', async () => {
    const expected = { name: 'users', rows: 10000, size: '50MB' };
    mockMetricsRepo.getTableDetails.mockResolvedValue(expected);

    const result = await service.getTableDetails(INSTANCE_ID, 'app_db', 'users');

    expect(mockMetricsRepo.getTableDetails).toHaveBeenCalledWith(INSTANCE_ID, 'app_db', 'users');
    expect(result).toEqual(expected);
  });
});
