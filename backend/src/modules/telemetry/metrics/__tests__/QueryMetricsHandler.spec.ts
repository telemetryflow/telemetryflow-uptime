import { Test, TestingModule } from '@nestjs/testing';
import { QueryMetricsHandler } from '../application/handlers/QueryMetrics.handler';
import { METRICS_REPOSITORY } from '../domain/repositories/IMetricsRepository';
import { QueryMetricsQuery } from '../application/queries/QueryMetrics.query';

describe('QueryMetricsHandler', () => {
  let handler: QueryMetricsHandler;
  const mockRepo = {
    query: jest.fn(),
    findAll: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryMetricsHandler,
        { provide: METRICS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(QueryMetricsHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return metrics response for valid query', async () => {
    // Arrange
    const fakeMetrics = [{ name: 'cpu_usage', value: 0.75, timestamp: new Date() }];
    mockRepo.query.mockResolvedValue({ metrics: fakeMetrics, total: 1 });
    const query = new QueryMetricsQuery(
      'cpu_usage',
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      '60s',
      {},
    );
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: 'cpu_usage', organizationId: 'org-1' }),
    );
  });

  it('should handle empty results gracefully', async () => {
    mockRepo.query.mockResolvedValue({ metrics: [], total: 0 });
    const query = new QueryMetricsQuery(
      'nonexistent_metric',
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    const result = await handler.execute(query);
    expect(result).toBeDefined();
    expect(Array.isArray((result as any).metrics ?? result)).toBe(true);
  });

  it('should propagate repository errors', async () => {
    mockRepo.query.mockRejectedValue(new Error('ClickHouse connection failed'));
    const query = new QueryMetricsQuery(
      'cpu_usage',
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    await expect(handler.execute(query)).rejects.toThrow('ClickHouse connection failed');
  });
});
