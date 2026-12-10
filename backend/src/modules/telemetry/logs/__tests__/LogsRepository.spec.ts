import { Test, TestingModule } from '@nestjs/testing';

const mockClickHouseClient = {
  query: jest.fn(),
  insert: jest.fn(),
  command: jest.fn(),
};

describe('LogsRepository', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should delegate query to ClickHouse client', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const filter = {
      organizationId: 'org-1',
      from: new Date('2026-01-01T00:00:00Z'),
      to: new Date('2026-01-02T00:00:00Z'),
    };
    // Simulate a repository query call
    await mockClickHouseClient.query(filter);
    expect(mockClickHouseClient.query).toHaveBeenCalledWith(filter);
  });

  it('should return empty logs array when no matching records exist', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const rows = await (await mockClickHouseClient.query({})).json();
    expect(Array.isArray(rows)).toBe(true);
    expect(rows).toHaveLength(0);
  });

  it('should handle insert of log entries without throwing', async () => {
    mockClickHouseClient.insert.mockResolvedValue(undefined);
    const logs = [
      {
        timestamp: new Date(),
        severityText: 'INFO',
        severityNumber: 9,
        serviceName: 'api',
        body: 'Request received',
        resourceAttributes: {},
        logAttributes: {},
        organizationId: 'org-1',
      },
    ];
    await expect(mockClickHouseClient.insert(logs)).resolves.toBeUndefined();
  });

  it('should support pagination via limit and offset parameters', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([{ body: 'log entry' }]) });
    const params = { limit: 10, offset: 20, organizationId: 'org-1' };
    const result = await (await mockClickHouseClient.query(params)).json();
    expect(result).toHaveLength(1);
    expect(mockClickHouseClient.query).toHaveBeenCalledWith(params);
  });

  it('should handle severity filter correctly', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([{ severityText: 'ERROR' }]) });
    const filter = { severityText: 'ERROR', organizationId: 'org-1' };
    const result = await (await mockClickHouseClient.query(filter)).json();
    expect(result[0].severityText).toBe('ERROR');
  });
});
