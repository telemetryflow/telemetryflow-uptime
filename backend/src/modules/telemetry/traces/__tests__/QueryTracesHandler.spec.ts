import { Test, TestingModule } from '@nestjs/testing';
import { QueryTracesHandler } from '../application/handlers/QueryTraces.handler';
import { TRACES_REPOSITORY } from '../domain/repositories/ITracesRepository';
import { QueryTracesQuery } from '../application/queries/QueryTraces.query';

describe('QueryTracesHandler', () => {
  let handler: QueryTracesHandler;
  const mockRepo = {
    query: jest.fn(),
    getTrace: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryTracesHandler,
        { provide: TRACES_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(QueryTracesHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return traces for valid query', async () => {
    // Arrange
    const fakeSpans = [{ traceId: 'abc123', spanId: 'span1', spanName: 'GET /health', serviceName: 'api', durationNs: 5000000 }];
    mockRepo.query.mockResolvedValue({ traces: fakeSpans, total: 1 });
    const query = new QueryTracesQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      'api',
    );
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1', serviceName: 'api' }),
    );
  });

  it('should handle empty results gracefully', async () => {
    mockRepo.query.mockResolvedValue({ traces: [], total: 0 });
    const query = new QueryTracesQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-empty',
    );
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should filter by traceId when provided', async () => {
    mockRepo.query.mockResolvedValue({ traces: [{ traceId: 'trace-xyz' }], total: 1 });
    const query = new QueryTracesQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      undefined,
      undefined,
      'trace-xyz',
    );
    await handler.execute(query);
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'trace-xyz' }),
    );
  });

  it('should propagate repository errors', async () => {
    mockRepo.query.mockRejectedValue(new Error('Query failed'));
    const query = new QueryTracesQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    await expect(handler.execute(query)).rejects.toThrow('Query failed');
  });
});
