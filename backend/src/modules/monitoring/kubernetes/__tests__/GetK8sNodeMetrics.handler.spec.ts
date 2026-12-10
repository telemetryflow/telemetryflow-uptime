import { Test, TestingModule } from '@nestjs/testing';
import { GetK8sNodeMetricsHandler } from '../application/handlers/GetK8sNodeMetrics.handler';
import { GetK8sNodeMetricsQuery } from '../application/queries/GetK8sNodeMetrics.query';
import { NODE_REPOSITORY, CLUSTER_REPOSITORY } from '../domain/repositories';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { getModuleCache } from '@/shared/cache/MetricsCache';

const CLUSTER_ID = '223e4567-e89b-12d3-a456-426614174001';
const ORG_ID = 'org-1';

function makeNode(name: string, cpu = '4', mem = '8Gi') {
  return {
    getName: () => name,
    getCpuCapacity: () => cpu,
    getMemoryCapacity: () => mem,
  };
}

function makeClickhouseMock(rows: any[] = []) {
  const queryMock = jest.fn().mockResolvedValue({
    json: jest.fn().mockResolvedValue(rows),
  });
  return {
    getClient: jest.fn().mockReturnValue({ query: queryMock }),
    qualifyTable: jest.fn((t: string) => t),
    _queryMock: queryMock,
  };
}

describe('GetK8sNodeMetricsHandler', () => {
  let handler: GetK8sNodeMetricsHandler;
  let nodeRepo: any;
  let clusterRepo: any;
  let clickhouse: ReturnType<typeof makeClickhouseMock>;

  beforeEach(async () => {
    // The handler memoises per (cluster, org, interval) in a process-level module
    // cache (getModuleCache("kubernetes")). Without clearing it, a result cached by
    // an earlier test (e.g. the empty-series "1h" case) is returned on a later test
    // that reuses the same key, so executeUncached/findByClusterId/ClickHouse are
    // never invoked. Clear it to keep each test isolated.
    getModuleCache('kubernetes').clear();
    clickhouse = makeClickhouseMock();
    nodeRepo = {
      findByClusterId: jest.fn().mockResolvedValue([
        makeNode('node-1', '4', '8Gi'),
        makeNode('node-2', '8', '16Gi'),
      ]),
    };
    // Cluster lookup must return a cluster owned by the caller's org, otherwise
    // the handler fails closed (tenant isolation) and returns empty series.
    clusterRepo = {
      findById: jest.fn().mockResolvedValue({
        getOrganizationId: () => ORG_ID,
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetK8sNodeMetricsHandler,
        { provide: NODE_REPOSITORY, useValue: nodeRepo },
        { provide: CLUSTER_REPOSITORY, useValue: clusterRepo },
        { provide: ClickHouseService, useValue: clickhouse },
      ],
    }).compile();

    handler = module.get<GetK8sNodeMetricsHandler>(GetK8sNodeMetricsHandler);
  });

  it('should be defined', () => {
    expect(handler).toBeDefined();
  });

  it('should return empty arrays when no nodes found', async () => {
    nodeRepo.findByClusterId.mockResolvedValue([]);

    const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, 'org-1', '1h');
    const result = await handler.execute(query);

    expect(result.cpuByNode).toEqual([]);
    expect(result.memoryByNode).toEqual([]);
    expect(result.diskByNode).toEqual([]);
    expect(result.networkByNode).toEqual([]);
  });

  it('should return response with all four metric series', async () => {
    const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, 'org-1', '1h');
    const result = await handler.execute(query);

    expect(result).toHaveProperty('cpuByNode');
    expect(result).toHaveProperty('memoryByNode');
    expect(result).toHaveProperty('diskByNode');
    expect(result).toHaveProperty('networkByNode');
    expect(Array.isArray(result.cpuByNode)).toBe(true);
    expect(Array.isArray(result.memoryByNode)).toBe(true);
    expect(Array.isArray(result.diskByNode)).toBe(true);
    expect(Array.isArray(result.networkByNode)).toBe(true);
  });

  it('should map ClickHouse rows to per-node time series', async () => {
    const nowMs = Date.now();
    clickhouse._queryMock.mockResolvedValue({
      json: jest.fn().mockResolvedValue([
        { node_name: 'node-1', metric_name: 'k8s.node.cpu.usage', ts_ms: nowMs, avg_val: 2 },
        { node_name: 'node-2', metric_name: 'k8s.node.cpu.usage', ts_ms: nowMs, avg_val: 4 },
        { node_name: 'node-1', metric_name: 'k8s.node.memory.usage', ts_ms: nowMs, avg_val: 4 * 1024 ** 3 },
        { node_name: 'node-1', metric_name: 'k8s.node.filesystem.usage', ts_ms: nowMs, avg_val: 10 * 1024 ** 3 },
        { node_name: 'node-1', metric_name: 'k8s.node.network.io', ts_ms: nowMs, avg_val: 5 * 1024 ** 2 },
      ]),
    });

    const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, 'org-1', '1h');
    const result = await handler.execute(query);

    // CPU: 2 cores / 4 capacity = 50%
    const node1Cpu = result.cpuByNode.find((s) => s.name === 'node-1');
    expect(node1Cpu).toBeDefined();
    expect(node1Cpu!.data[0][1]).toBeCloseTo(50, 1);

    // Memory: 4GiB / 8GiB = 50%
    const node1Mem = result.memoryByNode.find((s) => s.name === 'node-1');
    expect(node1Mem).toBeDefined();
    expect(node1Mem!.data[0][1]).toBeCloseTo(50, 1);

    // Disk: 10GiB absolute
    const node1Disk = result.diskByNode.find((s) => s.name === 'node-1');
    expect(node1Disk).toBeDefined();
    expect(node1Disk!.data[0][1]).toBeCloseTo(10, 1);

    // Network: 5MB/s
    const node1Net = result.networkByNode.find((s) => s.name === 'node-1');
    expect(node1Net).toBeDefined();
    expect(node1Net!.data[0][1]).toBeCloseTo(5, 1);
  });

  describe('interval → MV table mapping', () => {
    const cases: Array<[string, string, string]> = [
      ['5m',  'kubernetes_metrics_1m', 'one_minute'],
      ['15m', 'kubernetes_metrics_1m', 'one_minute'],
      ['30m', 'kubernetes_metrics_1m', 'one_minute'],
      ['3h',  'kubernetes_metrics_1m', 'one_minute'],
      ['6h',  'kubernetes_metrics_1h', 'hour'],
      ['12h', 'kubernetes_metrics_1h', 'hour'],
      ['24h', 'kubernetes_metrics_6h', 'six_hours'],
      ['2d',  'kubernetes_metrics_1d', 'day'],
      ['7d',  'kubernetes_metrics_1d', 'day'],
      ['14d', 'kubernetes_metrics_1d', 'day'],
      ['30d', 'kubernetes_metrics_1d', 'day'],
      ['90d', 'kubernetes_metrics_1d', 'day'],
      ['1h',  'kubernetes_metrics_1m', 'one_minute'],
    ];

    test.each(cases)('interval %s → MV %s', async (interval, expectedMv, expectedTimeCol) => {
      clickhouse.qualifyTable.mockClear();
      clickhouse._queryMock.mockClear();

      const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, 'org-1', interval);
      await handler.execute(query);

      expect(clickhouse.qualifyTable).toHaveBeenCalledWith(expectedMv);

      const allCalls = clickhouse._queryMock.mock.calls;
      const hasTimeCol = allCalls.some((call: any[]) =>
        call[0]?.query?.includes(expectedTimeCol),
      );
      expect(hasTimeCol).toBe(true);
    });
  });

  it('should handle ClickHouse errors and return empty series', async () => {
    clickhouse._queryMock.mockRejectedValue(new Error('ClickHouse down'));

    const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, 'org-1', '1h');
    const result = await handler.execute(query);

    expect(result.cpuByNode).toEqual([]);
    expect(result.memoryByNode).toEqual([]);
    expect(result.diskByNode).toEqual([]);
    expect(result.networkByNode).toEqual([]);
  });

  it('should scope query to the provided clusterId via bound parameter (not string interpolation)', async () => {
    const query = new GetK8sNodeMetricsQuery(CLUSTER_ID, ORG_ID, '1h');
    await handler.execute(query);

    expect(nodeRepo.findByClusterId).toHaveBeenCalledWith(CLUSTER_ID);

    const allCalls = clickhouse._queryMock.mock.calls;

    // clusterId MUST be passed as a query parameter, never interpolated into
    // the SQL text — this is the SQL-injection fix.
    const boundAsParam = allCalls.some(
      (call: any[]) => call[0]?.query_params?.clusterId === CLUSTER_ID,
    );
    expect(boundAsParam).toBe(true);

    // And it MUST NOT appear raw inside the query string.
    const interpolatedRaw = allCalls.some((call: any[]) =>
      call[0]?.query?.includes(CLUSTER_ID),
    );
    expect(interpolatedRaw).toBe(false);

    // The query uses the {clusterId:String} placeholder instead.
    const usesPlaceholder = allCalls.some((call: any[]) =>
      call[0]?.query?.includes('{clusterId:String}'),
    );
    expect(usesPlaceholder).toBe(true);
  });

  it('rejects a non-UUID clusterId before building any query', async () => {
    const malicious = "' OR '1'='1";
    const query = new GetK8sNodeMetricsQuery(malicious, ORG_ID, '1h');

    await expect(handler.execute(query)).rejects.toThrow();
    expect(clickhouse._queryMock).not.toHaveBeenCalled();
  });
});
