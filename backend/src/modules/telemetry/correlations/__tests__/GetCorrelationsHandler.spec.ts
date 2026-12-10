import { Test, TestingModule } from '@nestjs/testing';
import { GetCorrelationsHandler } from '../application/handlers/GetCorrelations.handler';
import { CORRELATIONS_REPOSITORY } from '../domain/repositories/ICorrelationsRepository';
import { GetCorrelationsQuery } from '../application/queries/GetCorrelations.query';

describe('GetCorrelationsHandler', () => {
  let handler: GetCorrelationsHandler;
  const mockRepo = {
    query: jest.fn(),
    getForTrace: jest.fn(),
    getUnifiedTimeline: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetCorrelationsHandler,
        { provide: CORRELATIONS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(GetCorrelationsHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return correlations for valid query', async () => {
    // Arrange
    const fakeCorrelations = [{
      correlationId: 'corr-1',
      traceId: 'trace-1',
      serviceName: 'api',
      correlationType: 'trace_log',
      timestamp: new Date(),
    }];
    mockRepo.query.mockResolvedValue({ correlations: fakeCorrelations, total: 1 });
    const query = new GetCorrelationsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1' }),
    );
  });

  it('should pass traceId filter to repository', async () => {
    mockRepo.query.mockResolvedValue({ correlations: [], total: 0 });
    const query = new GetCorrelationsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      'trace-filter',
    );
    await handler.execute(query);
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'trace-filter' }),
    );
  });

  it('should handle empty correlation results', async () => {
    mockRepo.query.mockResolvedValue({ correlations: [], total: 0 });
    const query = new GetCorrelationsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-empty',
    );
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should propagate repository errors', async () => {
    mockRepo.query.mockRejectedValue(new Error('Repository unavailable'));
    const query = new GetCorrelationsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    await expect(handler.execute(query)).rejects.toThrow('Repository unavailable');
  });
});
