import {
  ICockroachdbInstanceRepository,
} from '../db-cockroachdb/domain/repositories/ICockroachdbInstanceRepository';
import {
  ICockroachdbMetricsRepository,
  TimeSeriesPoint,
  MetricSeries,
} from '../db-cockroachdb/domain/repositories/ICockroachdbMetricsRepository';
import {
  ICockroachdbQueriesRepository,
  QueryFingerprint,
  ContentotionEvent,
} from '../db-cockroachdb/domain/repositories/ICockroachdbQueriesRepository';

describe('ICockroachdbInstanceRepository mock implementation', () => {
  let repo: ICockroachdbInstanceRepository;

  beforeEach(() => {
    repo = {
      findByOrganization: jest.fn().mockResolvedValue([[{ id: '1' }], 1]),
      findById: jest.fn().mockResolvedValue({ id: '1', name: 'test' }),
      findByClusterId: jest.fn().mockResolvedValue(null),
      save: jest.fn().mockResolvedValue({ id: '1' }),
      remove: jest.fn().mockResolvedValue(undefined),
    };
  });

  it('should implement all methods', async () => {
    const [instances, count] = await repo.findByOrganization('org-1', 1, 10);
    expect(instances).toHaveLength(1);
    expect(count).toBe(1);

    const found = await repo.findById('1', 'org-1');
    expect(found).toBeDefined();

    const byCluster = await repo.findByClusterId('cluster-1', 'org-1');
    expect(byCluster).toBeNull();

    const saved = await repo.save({ id: '1' } as any);
    expect(saved).toBeDefined();

    await repo.remove('1', 'org-1');
    expect(repo.remove).toHaveBeenCalledWith('1', 'org-1');
  });
});

describe('ICockroachdbMetricsRepository mock implementation', () => {
  let repo: ICockroachdbMetricsRepository;

  beforeEach(() => {
    repo = {
      queryTimeSeries: jest.fn().mockResolvedValue([]),
      queryLatestByNode: jest.fn().mockResolvedValue({}),
      queryRangeHeatmap: jest.fn().mockResolvedValue({}),
    };
  });

  it('should implement all methods', async () => {
    const ts = await repo.queryTimeSeries('org-1', 'inst-1', ['cpu'], new Date(), new Date(), 60);
    expect(ts).toEqual([]);

    const byNode = await repo.queryLatestByNode('org-1', 'inst-1');
    expect(byNode).toEqual({});

    const heatmap = await repo.queryRangeHeatmap('org-1', 'inst-1');
    expect(heatmap).toEqual({});
  });
});

describe('ICockroachdbQueriesRepository mock implementation', () => {
  let repo: ICockroachdbQueriesRepository;

  beforeEach(() => {
    repo = {
      queryTopStatements: jest.fn().mockResolvedValue([]),
      queryStatementDetail: jest.fn().mockResolvedValue(null),
      queryContentionEvents: jest.fn().mockResolvedValue([]),
    };
  });

  it('should implement all methods', async () => {
    const top = await repo.queryTopStatements('org-1', 'inst-1', new Date(), new Date(), 'latency', 10);
    expect(top).toEqual([]);

    const detail = await repo.queryStatementDetail('org-1', 'inst-1', 'fp-1', new Date(), new Date());
    expect(detail).toBeNull();

    const contention = await repo.queryContentionEvents('org-1', 'inst-1', new Date(), new Date());
    expect(contention).toEqual([]);
  });
});

describe('CockroachDB type structures', () => {
  it('TimeSeriesPoint shape', () => {
    const point: TimeSeriesPoint = { timestamp: '2026-01-01T00:00:00Z', value: 42.5 };
    expect(point.timestamp).toBe('2026-01-01T00:00:00Z');
    expect(point.value).toBe(42.5);
  });

  it('MetricSeries shape', () => {
    const series: MetricSeries = {
      metricName: 'cpu_usage',
      labels: { node: 'n1' },
      points: [{ timestamp: '2026-01-01T00:00:00Z', value: 10 }],
    };
    expect(series.metricName).toBe('cpu_usage');
    expect(series.points).toHaveLength(1);
  });

  it('QueryFingerprint shape', () => {
    const fp: QueryFingerprint = {
      fingerprintId: 'fp-1',
      queryFingerprint: 'SELECT $1',
      appName: 'app',
      executionCount: 100,
      rowsReadAvg: 50,
      rowsWrittenAvg: 10,
      latencyMeanMs: 5,
      latencyP50Ms: 4,
      latencyP90Ms: 8,
      latencyP99Ms: 15,
      maxMemUsageAvg: 1024,
      contentionTimeAvgMs: 0.5,
      cpuNanosAvg: 200,
      queryType: 'DML',
    };
    expect(fp.fingerprintId).toBe('fp-1');
    expect(fp.queryType).toBe('DML');
  });

  it('ContentotionEvent shape', () => {
    const evt: ContentotionEvent = {
      tableId: 't1',
      indexId: 'i1',
      numContentionEvents: 5,
      cumulativeContentionTime: '10s',
      key: 'k1',
      txnId: 'tx1',
      count: 3,
    };
    expect(evt.tableId).toBe('t1');
    expect(evt.count).toBe(3);
  });
});
