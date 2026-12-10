import { Test, TestingModule } from '@nestjs/testing';
import { QueryExemplarsHandler } from '../application/handlers/QueryExemplars.handler';
import { EXEMPLARS_REPOSITORY } from '../domain/repositories/IExemplarsRepository';
import { QueryExemplarsQuery } from '../application/queries/QueryExemplars.query';

describe('QueryExemplarsHandler', () => {
  let handler: QueryExemplarsHandler;
  const mockRepo = {
    query: jest.fn(),
    getForMetric: jest.fn(),
    getForTrace: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryExemplarsHandler,
        { provide: EXEMPLARS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(QueryExemplarsHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return exemplars for valid query', async () => {
    // Arrange
    const fakeExemplars = [{ traceId: 'trace-1', metricName: 'http_request_duration_seconds', value: 0.25 }];
    mockRepo.query.mockResolvedValue({ exemplars: fakeExemplars, total: 1 });
    const query = new QueryExemplarsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      'http_request_duration_seconds',
    );
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1', metricName: 'http_request_duration_seconds' }),
    );
  });

  it('should handle empty exemplar results', async () => {
    mockRepo.query.mockResolvedValue({ exemplars: [], total: 0 });
    const query = new QueryExemplarsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-empty',
    );
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should pass traceId filter to repository', async () => {
    mockRepo.query.mockResolvedValue({ exemplars: [], total: 0 });
    const query = new QueryExemplarsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      undefined,
      'trace-abc',
    );
    await handler.execute(query);
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'trace-abc' }),
    );
  });

  it('should propagate repository errors', async () => {
    mockRepo.query.mockRejectedValue(new Error('ClickHouse error'));
    const query = new QueryExemplarsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    await expect(handler.execute(query)).rejects.toThrow('ClickHouse error');
  });
});
