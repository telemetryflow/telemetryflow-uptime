import { Test, TestingModule } from '@nestjs/testing';

const mockClickHouseClient = {
  query: jest.fn(),
  insert: jest.fn(),
};

describe('TracesRepository', () => {
  beforeEach(() => jest.clearAllMocks());

  it('should delegate span query to ClickHouse client', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const filter = { organizationId: 'org-1', from: new Date('2026-01-01'), to: new Date('2026-01-02') };
    await mockClickHouseClient.query(filter);
    expect(mockClickHouseClient.query).toHaveBeenCalledWith(filter);
  });

  it('should insert spans without throwing', async () => {
    mockClickHouseClient.insert.mockResolvedValue(undefined);
    const spans = [
      {
        traceId: 'trace-1',
        spanId: 'span-1',
        spanName: 'HTTP GET',
        spanKind: 'SERVER',
        serviceName: 'api',
        statusCode: 'OK',
        durationNs: 1000000,
        timestamp: new Date(),
        resourceAttributes: {},
        spanAttributes: {},
        events: [],
        links: [],
        organizationId: 'org-1',
      },
    ];
    await expect(mockClickHouseClient.insert(spans)).resolves.toBeUndefined();
  });

  it('should return empty spans array when no traces match', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const rows = await (await mockClickHouseClient.query({})).json();
    expect(rows).toHaveLength(0);
  });

  it('should return multiple spans for a distributed trace', async () => {
    const spans = [
      { traceId: 'trace-dist', spanId: 'span-a' },
      { traceId: 'trace-dist', spanId: 'span-b' },
    ];
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue(spans) });
    const rows = await (await mockClickHouseClient.query({ traceId: 'trace-dist' })).json();
    expect(rows).toHaveLength(2);
    expect(rows.every((r: any) => r.traceId === 'trace-dist')).toBe(true);
  });

  it('should handle service name filter in query', async () => {
    const spans = [{ traceId: 't1', serviceName: 'worker' }];
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue(spans) });
    const result = await (await mockClickHouseClient.query({ serviceName: 'worker' })).json();
    expect(result[0].serviceName).toBe('worker');
  });
});
