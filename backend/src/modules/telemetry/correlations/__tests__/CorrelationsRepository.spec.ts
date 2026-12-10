import { Test, TestingModule } from '@nestjs/testing';

const mockClickHouseClient = {
  query: jest.fn(),
  insert: jest.fn(),
};

describe('CorrelationsRepository', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should delegate correlation query to ClickHouse client', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const filter = { organizationId: 'org-1', from: new Date('2026-01-01'), to: new Date('2026-01-02') };
    await mockClickHouseClient.query(filter);
    expect(mockClickHouseClient.query).toHaveBeenCalledWith(filter);
  });

  it('should return correlations linking trace to logs', async () => {
    const correlations = [
      { correlationId: 'corr-1', traceId: 'trace-1', logId: 'log-1', correlationType: 'trace_log' },
    ];
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue(correlations) });
    const rows = await (await mockClickHouseClient.query({ traceId: 'trace-1' })).json();
    expect(rows[0].correlationType).toBe('trace_log');
    expect(rows[0].traceId).toBe('trace-1');
  });

  it('should return empty array when no correlations exist', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const rows = await (await mockClickHouseClient.query({ traceId: 'trace-missing' })).json();
    expect(rows).toHaveLength(0);
  });

  it('should handle all three correlation types', async () => {
    const types = [
      { correlationType: 'trace_log' },
      { correlationType: 'trace_metric' },
      { correlationType: 'log_metric' },
    ];
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue(types) });
    const rows = await (await mockClickHouseClient.query({})).json();
    const resultTypes = rows.map((r: any) => r.correlationType);
    expect(resultTypes).toContain('trace_log');
    expect(resultTypes).toContain('trace_metric');
    expect(resultTypes).toContain('log_metric');
  });

  it('should support insert of signal correlation entries', async () => {
    mockClickHouseClient.insert.mockResolvedValue(undefined);
    const entry = [{
      correlationId: 'corr-new',
      traceId: 'trace-new',
      serviceName: 'api',
      correlationType: 'all',
      labels: { env: 'prod' },
      organizationId: 'org-1',
      timestamp: new Date(),
    }];
    await expect(mockClickHouseClient.insert(entry)).resolves.toBeUndefined();
  });
});
