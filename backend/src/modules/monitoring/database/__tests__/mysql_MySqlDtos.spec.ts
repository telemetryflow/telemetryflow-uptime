import 'reflect-metadata';
import { TimeSeriesPoint, QueryCacheTimeSeries, QueryCacheMetricsResponseDto } from '../db-mysql/presentation/dto/QueryCacheMetricsResponse.dto';
import { AriaPagecacheTimeSeries, AriaMetricsResponseDto } from '../db-mysql/presentation/dto/AriaMetricsResponse.dto';
import { AuditTimeSeries, AuditMetricsResponseDto } from '../db-mysql/presentation/dto/AuditMetricsResponse.dto';
import { ColumnStoreTimeSeries, ColumnStoreMetricsResponseDto } from '../db-mysql/presentation/dto/ColumnStoreMetricsResponse.dto';
import { PXCTimeSeries, PXCStatusResponseDto } from '../db-mysql/presentation/dto/PXCStatusResponse.dto';
import { PerconaThreadPoolTimeSeries, PerconaThreadPoolResponseDto } from '../db-mysql/presentation/dto/PerconaThreadPoolResponse.dto';
import { PerconaUserStatsRow, PerconaUserStatsResponseDto } from '../db-mysql/presentation/dto/PerconaUserStatsResponse.dto';
import { QRTBucketEntry, QRTPercentileTrends, QueryResponseTimeResponseDto } from '../db-mysql/presentation/dto/QueryResponseTimeResponse.dto';
import { ReplicationChannel, ReplicationChannelsResponseDto } from '../db-mysql/presentation/dto/ReplicationChannelsResponse.dto';
import { SpiderTimeSeries, SpiderMetricsResponseDto } from '../db-mysql/presentation/dto/SpiderMetricsResponse.dto';
import { ThreadPoolTimeSeries, ThreadPoolMetricsResponseDto } from '../db-mysql/presentation/dto/ThreadPoolMetricsResponse.dto';
import { UpdateMonitoringRuleRequestDto } from '../db-mysql/presentation/dto/UpdateMonitoringRuleRequest.dto';
import { UserStatsRow, UserStatsPagination, UserStatsResponseDto } from '../db-mysql/presentation/dto/UserStatsResponse.dto';
import { XtraBackupTimeSeries, XtraBackupMetricsResponseDto } from '../db-mysql/presentation/dto/XtraBackupMetricsResponse.dto';

const tsPoint = (): TimeSeriesPoint => ({ time: new Date(), value: 1.0 });

describe('MySQL DTOs', () => {
  describe('TimeSeriesPoint', () => {
    it('should set and get properties', () => {
      const dto = new TimeSeriesPoint();
      dto.time = new Date('2024-01-01');
      dto.value = 42.5;
      expect(dto.time).toEqual(new Date('2024-01-01'));
      expect(dto.value).toBe(42.5);
    });
  });

  describe('QueryCacheMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new QueryCacheTimeSeries();
      ts.hitRatio = [tsPoint()];
      ts.fragmentation = [tsPoint()];
      ts.memoryUtilization = [tsPoint()];
      ts.queriesInCache = [tsPoint()];
      ts.freeMemory = [tsPoint()];
      ts.lowmemPrunes = [tsPoint()];

      const dto = new QueryCacheMetricsResponseDto();
      dto.hitRatio = 0.85;
      dto.fragmentation = 0.15;
      dto.memoryUtilization = 0.72;
      dto.queriesInCache = 1523;
      dto.freeMemory = 1048576;
      dto.lowmemPrunes = 2.5;
      dto.timeSeries = ts;

      expect(dto.hitRatio).toBe(0.85);
      expect(dto.fragmentation).toBe(0.15);
      expect(dto.memoryUtilization).toBe(0.72);
      expect(dto.queriesInCache).toBe(1523);
      expect(dto.freeMemory).toBe(1048576);
      expect(dto.lowmemPrunes).toBe(2.5);
      expect(dto.timeSeries).toBe(ts);
      expect(dto.timeSeries.hitRatio).toHaveLength(1);
    });
  });

  describe('AriaMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new AriaPagecacheTimeSeries();
      ts.hitRatio = [tsPoint()];
      ts.blocksUsed = [tsPoint()];
      ts.blocksUnused = [tsPoint()];
      ts.blocksNotFlushed = [tsPoint()];
      ts.readRequests = [tsPoint()];
      ts.reads = [tsPoint()];
      ts.writeRequests = [tsPoint()];
      ts.writes = [tsPoint()];

      const dto = new AriaMetricsResponseDto();
      dto.pagecacheHitRatio = 0.98;
      dto.blocksUsed = 8523;
      dto.blocksUnused = 1477;
      dto.blocksNotFlushed = 23;
      dto.readRequests = 1523423;
      dto.reads = 28456;
      dto.writeRequests = 42523;
      dto.writes = 42523;
      dto.timeSeries = ts;

      expect(dto.pagecacheHitRatio).toBe(0.98);
      expect(dto.blocksUsed).toBe(8523);
      expect(dto.blocksUnused).toBe(1477);
      expect(dto.blocksNotFlushed).toBe(23);
      expect(dto.readRequests).toBe(1523423);
      expect(dto.reads).toBe(28456);
      expect(dto.writeRequests).toBe(42523);
      expect(dto.writes).toBe(42523);
      expect(dto.timeSeries.hitRatio).toHaveLength(1);
    });
  });

  describe('AuditMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new AuditTimeSeries();
      ts.events = [tsPoint()];
      ts.eventsFiltered = [tsPoint()];
      ts.eventsLost = [tsPoint()];
      ts.eventsWritten = [tsPoint()];
      ts.logSize = [tsPoint()];

      const dto = new AuditMetricsResponseDto();
      dto.events = 45;
      dto.eventsFiltered = 12;
      dto.eventsLost = 0;
      dto.eventsWritten = 45;
      dto.logSize = 2432696320;
      dto.timeSeries = ts;

      expect(dto.events).toBe(45);
      expect(dto.eventsFiltered).toBe(12);
      expect(dto.eventsLost).toBe(0);
      expect(dto.eventsWritten).toBe(45);
      expect(dto.logSize).toBe(2432696320);
      expect(dto.timeSeries.events).toHaveLength(1);
    });
  });

  describe('ColumnStoreMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new ColumnStoreTimeSeries();
      ts.extentTotal = [tsPoint()];
      ts.extentUsed = [tsPoint()];
      ts.pmCacheHitRatio = [tsPoint()];
      ts.pmCacheBlocksUsed = [tsPoint()];
      ts.pmCacheBlocksTotal = [tsPoint()];
      ts.batchInsertRows = [tsPoint()];
      ts.batchInsertBlocks = [tsPoint()];

      const dto = new ColumnStoreMetricsResponseDto();
      dto.extentTotal = 1024;
      dto.extentUsed = 856;
      dto.pmCacheHitRatio = 0.92;
      dto.pmCacheBlocksUsed = 7243;
      dto.pmCacheBlocksTotal = 8192;
      dto.batchInsertRows = 152342;
      dto.batchInsertBlocks = 234;
      dto.timeSeries = ts;

      expect(dto.extentTotal).toBe(1024);
      expect(dto.extentUsed).toBe(856);
      expect(dto.pmCacheHitRatio).toBe(0.92);
      expect(dto.pmCacheBlocksUsed).toBe(7243);
      expect(dto.pmCacheBlocksTotal).toBe(8192);
      expect(dto.batchInsertRows).toBe(152342);
      expect(dto.batchInsertBlocks).toBe(234);
      expect(dto.timeSeries.extentTotal).toHaveLength(1);
    });
  });

  describe('PXCStatusResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new PXCTimeSeries();
      ts.clusterHealth = [tsPoint()];
      ts.flowControlImpact = [tsPoint()];
      ts.certificationEfficiency = [tsPoint()];
      ts.writeThroughput = [tsPoint()];
      ts.replicationThroughput = [tsPoint()];

      const dto = new PXCStatusResponseDto();
      dto.clusterHealth = 1;
      dto.flowControlImpact = 0.02;
      dto.certificationEfficiency = 0.999;
      dto.writeThroughput = 1048576;
      dto.replicationThroughput = 524288;
      dto.timeSeries = ts;

      expect(dto.clusterHealth).toBe(1);
      expect(dto.flowControlImpact).toBe(0.02);
      expect(dto.certificationEfficiency).toBe(0.999);
      expect(dto.writeThroughput).toBe(1048576);
      expect(dto.replicationThroughput).toBe(524288);
      expect(dto.timeSeries.clusterHealth).toHaveLength(1);
    });
  });

  describe('PerconaThreadPoolResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new PerconaThreadPoolTimeSeries();
      ts.threads = [tsPoint()];
      ts.activeThreads = [tsPoint()];
      ts.idleThreads = [tsPoint()];
      ts.highPrioThreads = [tsPoint()];
      ts.overflows = [tsPoint()];
      ts.highPrioOverflows = [tsPoint()];
      ts.waits = [tsPoint()];
      ts.queues = [tsPoint()];
      ts.utilization = [tsPoint()];

      const dto = new PerconaThreadPoolResponseDto();
      dto.threads = 32;
      dto.activeThreads = 12;
      dto.idleThreads = 20;
      dto.highPrioThreads = 4;
      dto.overflows = 0;
      dto.highPrioOverflows = 0;
      dto.waits = 152;
      dto.queues = 3;
      dto.utilization = 0.375;
      dto.timeSeries = ts;

      expect(dto.threads).toBe(32);
      expect(dto.activeThreads).toBe(12);
      expect(dto.idleThreads).toBe(20);
      expect(dto.highPrioThreads).toBe(4);
      expect(dto.overflows).toBe(0);
      expect(dto.highPrioOverflows).toBe(0);
      expect(dto.waits).toBe(152);
      expect(dto.queues).toBe(3);
      expect(dto.utilization).toBe(0.375);
      expect(dto.timeSeries.threads).toHaveLength(1);
    });
  });

  describe('PerconaUserStatsResponseDto', () => {
    it('should set and get all properties', () => {
      const row = new PerconaUserStatsRow();
      row.user = 'app_user';
      row.totalConnections = 1523;
      row.concurrentConnections = 5;
      row.cpuTime = 42.5;
      row.rowsRead = 250000;
      row.rowsWritten = 12000;
      row.busyTime = 15.3;
      row.selectCommands = 8500;
      row.updateCommands = 3200;
      row.emptyQueries = 120;

      const dto = new PerconaUserStatsResponseDto();
      dto.users = [row];
      dto.total = 5;
      dto.page = 1;
      dto.pageSize = 50;

      expect(dto.users[0].user).toBe('app_user');
      expect(dto.users[0].totalConnections).toBe(1523);
      expect(dto.users[0].concurrentConnections).toBe(5);
      expect(dto.users[0].cpuTime).toBe(42.5);
      expect(dto.users[0].rowsRead).toBe(250000);
      expect(dto.users[0].rowsWritten).toBe(12000);
      expect(dto.users[0].busyTime).toBe(15.3);
      expect(dto.users[0].selectCommands).toBe(8500);
      expect(dto.users[0].updateCommands).toBe(3200);
      expect(dto.users[0].emptyQueries).toBe(120);
      expect(dto.total).toBe(5);
      expect(dto.page).toBe(1);
      expect(dto.pageSize).toBe(50);
    });
  });

  describe('QueryResponseTimeResponseDto', () => {
    it('should set and get all properties', () => {
      const bucket = new QRTBucketEntry();
      bucket.range = '0-1ms';
      bucket.count = 1000;
      bucket.total = 500;
      bucket.pctOfTotal = 0.85;

      const trends = new QRTPercentileTrends();
      trends.p50 = [tsPoint()];
      trends.p95 = [tsPoint()];
      trends.p99 = [tsPoint()];
      trends.pctBelow1ms = [tsPoint()];
      trends.pctAbove100ms = [tsPoint()];

      const dto = new QueryResponseTimeResponseDto();
      dto.p50 = 0.15;
      dto.p95 = 2.5;
      dto.p99 = 15.0;
      dto.pctBelow1ms = 0.85;
      dto.pctAbove100ms = 0.02;
      dto.buckets = { '0-1ms': [{ time: new Date(), count: 100, total: 50 }] };
      dto.timeSeries = trends;

      expect(dto.p50).toBe(0.15);
      expect(dto.p95).toBe(2.5);
      expect(dto.p99).toBe(15.0);
      expect(dto.pctBelow1ms).toBe(0.85);
      expect(dto.pctAbove100ms).toBe(0.02);
      expect(dto.buckets['0-1ms']).toHaveLength(1);
      expect(bucket.range).toBe('0-1ms');
      expect(bucket.count).toBe(1000);
      expect(bucket.total).toBe(500);
      expect(bucket.pctOfTotal).toBe(0.85);
      expect(dto.timeSeries.p50).toHaveLength(1);
    });
  });

  describe('ReplicationChannelsResponseDto', () => {
    it('should set and get all properties', () => {
      const channel = new ReplicationChannel();
      channel.name = 'master-1';
      channel.ioRunning = true;
      channel.sqlRunning = true;
      channel.lagSeconds = 0;
      channel.gtidPos = '0-1-15234';
      channel.lastError = '';
      channel.retriedTransactions = 0;
      channel.ioState = 'Waiting for master';
      channel.sqlState = 'Slave has read all relay log';
      channel.masterHost = 'master1.example.com';
      channel.masterPort = 3306;
      channel.masterServerId = 1;
      channel.connectionName = 'master-1';

      const dto = new ReplicationChannelsResponseDto();
      dto.channels = [channel];
      dto.total = 2;
      dto.healthyChannels = 2;
      dto.unhealthyChannels = 0;
      dto.maxLagSeconds = 0;
      dto.hasErrors = false;

      expect(dto.channels[0].name).toBe('master-1');
      expect(dto.channels[0].ioRunning).toBe(true);
      expect(dto.channels[0].sqlRunning).toBe(true);
      expect(dto.channels[0].lagSeconds).toBe(0);
      expect(dto.channels[0].gtidPos).toBe('0-1-15234');
      expect(dto.channels[0].lastError).toBe('');
      expect(dto.channels[0].retriedTransactions).toBe(0);
      expect(dto.channels[0].ioState).toBe('Waiting for master');
      expect(dto.channels[0].sqlState).toBe('Slave has read all relay log');
      expect(dto.channels[0].masterHost).toBe('master1.example.com');
      expect(dto.channels[0].masterPort).toBe(3306);
      expect(dto.channels[0].masterServerId).toBe(1);
      expect(dto.channels[0].connectionName).toBe('master-1');
      expect(dto.total).toBe(2);
      expect(dto.healthyChannels).toBe(2);
      expect(dto.unhealthyChannels).toBe(0);
      expect(dto.maxLagSeconds).toBe(0);
      expect(dto.hasErrors).toBe(false);
    });
  });

  describe('SpiderMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new SpiderTimeSeries();
      ts.connPoolUsed = [tsPoint()];
      ts.connPoolTotal = [tsPoint()];
      ts.linkErrors = [tsPoint()];
      ts.linkThreadsRunning = [tsPoint()];
      ts.directErrors = [tsPoint()];

      const dto = new SpiderMetricsResponseDto();
      dto.connPoolUsed = 18;
      dto.connPoolTotal = 24;
      dto.linkErrors = 0.5;
      dto.linkThreadsRunning = 8;
      dto.directErrors = 0.1;
      dto.connPoolUtilization = 0.75;
      dto.timeSeries = ts;

      expect(dto.connPoolUsed).toBe(18);
      expect(dto.connPoolTotal).toBe(24);
      expect(dto.linkErrors).toBe(0.5);
      expect(dto.linkThreadsRunning).toBe(8);
      expect(dto.directErrors).toBe(0.1);
      expect(dto.connPoolUtilization).toBe(0.75);
      expect(dto.timeSeries.connPoolUsed).toHaveLength(1);
    });
  });

  describe('ThreadPoolMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new ThreadPoolTimeSeries();
      ts.threads = [tsPoint()];
      ts.activeThreads = [tsPoint()];
      ts.idleThreads = [tsPoint()];
      ts.overflows = [tsPoint()];
      ts.waits = [tsPoint()];
      ts.queues = [tsPoint()];

      const dto = new ThreadPoolMetricsResponseDto();
      dto.threads = 20;
      dto.activeThreads = 12;
      dto.idleThreads = 8;
      dto.overflows = 0.2;
      dto.waits = 152;
      dto.queues = 3;
      dto.utilization = 0.6;
      dto.timeSeries = ts;

      expect(dto.threads).toBe(20);
      expect(dto.activeThreads).toBe(12);
      expect(dto.idleThreads).toBe(8);
      expect(dto.overflows).toBe(0.2);
      expect(dto.waits).toBe(152);
      expect(dto.queues).toBe(3);
      expect(dto.utilization).toBe(0.6);
      expect(dto.timeSeries.threads).toHaveLength(1);
    });
  });

  describe('UpdateMonitoringRuleRequestDto', () => {
    it('should instantiate with partial properties', () => {
      const dto = new UpdateMonitoringRuleRequestDto();
      dto.metricName = 'cpu_usage';
      dto.threshold = 90;
      expect(dto.metricName).toBe('cpu_usage');
      expect(dto.threshold).toBe(90);
      expect(dto.instanceId).toBeUndefined();
    });
  });

  describe('UserStatsResponseDto', () => {
    it('should set and get all properties', () => {
      const row = new UserStatsRow();
      row.user = 'app_user';
      row.totalConnections = 15234;
      row.concurrentConnections = 8;
      row.cpuTime = 15234.56;
      row.rowsRead = 152345234;
      row.rowsWritten = 234234;
      row.busyTime = 12345.67;
      row.selectCommands = 1234567;
      row.updateCommands = 23456;
      row.otherCommands = 1234;

      const pagination = new UserStatsPagination();
      pagination.total = 45;
      pagination.page = 1;
      pagination.pageSize = 50;
      pagination.totalPages = 1;

      const dto = new UserStatsResponseDto();
      dto.users = [row];
      dto.pagination = pagination;

      expect(dto.users[0].user).toBe('app_user');
      expect(dto.users[0].totalConnections).toBe(15234);
      expect(dto.users[0].concurrentConnections).toBe(8);
      expect(dto.users[0].cpuTime).toBe(15234.56);
      expect(dto.users[0].rowsRead).toBe(152345234);
      expect(dto.users[0].rowsWritten).toBe(234234);
      expect(dto.users[0].busyTime).toBe(12345.67);
      expect(dto.users[0].selectCommands).toBe(1234567);
      expect(dto.users[0].updateCommands).toBe(23456);
      expect(dto.users[0].otherCommands).toBe(1234);
      expect(dto.pagination.total).toBe(45);
      expect(dto.pagination.page).toBe(1);
      expect(dto.pagination.pageSize).toBe(50);
      expect(dto.pagination.totalPages).toBe(1);
    });
  });

  describe('XtraBackupMetricsResponseDto', () => {
    it('should set and get all properties', () => {
      const ts = new XtraBackupTimeSeries();
      ts.changedPages = [tsPoint()];
      ts.oldestLsn = [tsPoint()];

      const dto = new XtraBackupMetricsResponseDto();
      dto.changedPages = 15000;
      dto.oldestLsn = 987654321;
      dto.timeSeries = ts;

      expect(dto.changedPages).toBe(15000);
      expect(dto.oldestLsn).toBe(987654321);
      expect(dto.timeSeries.changedPages).toHaveLength(1);
    });
  });
});
