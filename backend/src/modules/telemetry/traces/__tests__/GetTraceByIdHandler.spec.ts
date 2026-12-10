import { Test, TestingModule } from '@nestjs/testing';
import { GetTraceByIdHandler } from '../application/handlers/GetTraceById.handler';
import { TRACES_REPOSITORY } from '../domain/repositories/ITracesRepository';
import { GetTraceByIdQuery } from '../application/queries/GetTraceById.query';

describe('GetTraceByIdHandler', () => {
  let handler: GetTraceByIdHandler;
  const mockRepo = {
    getTrace: jest.fn(),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetTraceByIdHandler,
        { provide: TRACES_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(GetTraceByIdHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return spans for a valid trace ID', async () => {
    // Arrange
    const fakeSpans = [
      { traceId: 'trace-abc', spanId: 'span-1', spanName: 'POST /api/data', serviceName: 'ingest-svc', durationNs: 2000000 },
      { traceId: 'trace-abc', spanId: 'span-2', parentSpanId: 'span-1', spanName: 'INSERT ClickHouse', serviceName: 'db-svc', durationNs: 800000 },
    ];
    mockRepo.getTrace.mockResolvedValue(fakeSpans);
    const query = new GetTraceByIdQuery('trace-abc', 'org-1');
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.getTrace).toHaveBeenCalledWith('trace-abc', 'org-1');
  });

  it('should return empty result for unknown trace ID', async () => {
    mockRepo.getTrace.mockResolvedValue([]);
    const query = new GetTraceByIdQuery('trace-unknown', 'org-1');
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should propagate not-found error from repository', async () => {
    mockRepo.getTrace.mockRejectedValue(new Error('Trace not found'));
    const query = new GetTraceByIdQuery('trace-missing', 'org-1');
    await expect(handler.execute(query)).rejects.toThrow('Trace not found');
  });
});
