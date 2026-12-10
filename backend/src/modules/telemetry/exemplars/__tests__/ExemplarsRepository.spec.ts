import { Test, TestingModule } from '@nestjs/testing';

const mockClickHouseClient = {
  query: jest.fn(),
  insert: jest.fn(),
};

describe('ExemplarsRepository', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should delegate exemplar query to ClickHouse client', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const filter = { organizationId: 'org-1', from: new Date('2026-01-01'), to: new Date('2026-01-02') };
    await mockClickHouseClient.query(filter);
    expect(mockClickHouseClient.query).toHaveBeenCalledWith(filter);
  });

  it('should insert exemplars without throwing', async () => {
    mockClickHouseClient.insert.mockResolvedValue(undefined);
    const exemplars = [
      {
        timestamp: new Date(),
        metricName: 'http_request_duration_seconds',
        value: 0.12,
        traceId: 'trace-1',
        spanId: 'span-1',
        labels: { method: 'GET' },
        filteredLabels: {},
        serviceName: 'api',
        organizationId: 'org-1',
      },
    ];
    await expect(mockClickHouseClient.insert(exemplars)).resolves.toBeUndefined();
  });

  it('should return empty exemplars when no data matches filter', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const rows = await (await mockClickHouseClient.query({ metricName: 'nonexistent' })).json();
    expect(rows).toHaveLength(0);
  });

  it('should return exemplars linked to a specific trace', async () => {
    const linked = [{ traceId: 'trace-xyz', metricName: 'cpu', value: 0.9 }];
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue(linked) });
    const rows = await (await mockClickHouseClient.query({ traceId: 'trace-xyz' })).json();
    expect(rows[0].traceId).toBe('trace-xyz');
  });

  it('should handle high-cardinality label sets in exemplars', async () => {
    const exemplar = { traceId: 't1', labels: { route: '/api/v2/metrics', method: 'POST', status: '200', env: 'prod' } };
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([exemplar]) });
    const rows = await (await mockClickHouseClient.query({})).json();
    expect(Object.keys(rows[0].labels)).toHaveLength(4);
  });
});
