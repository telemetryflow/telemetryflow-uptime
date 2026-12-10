import { Test, TestingModule } from '@nestjs/testing';
import { QueryLogsHandler } from '../application/handlers/QueryLogs.handler';
import { LOGS_REPOSITORY } from '../domain/repositories/ILogsRepository';
import { QueryLogsQuery } from '../application/queries/QueryLogs.query';

describe('QueryLogsHandler', () => {
  let handler: QueryLogsHandler;
  const mockRepo = {
    query: jest.fn(),
    findAll: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QueryLogsHandler,
        { provide: LOGS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(QueryLogsHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return logs response for valid query', async () => {
    // Arrange
    const fakeLogs = [{ body: 'Error occurred', severityText: 'ERROR', timestamp: new Date() }];
    mockRepo.query.mockResolvedValue({ logs: fakeLogs, total: 1 });
    const query = new QueryLogsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      'ERROR',
    );
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.query).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-1', severityText: 'ERROR' }),
      undefined,
      undefined,
    );
  });

  it('should handle empty results gracefully', async () => {
    mockRepo.query.mockResolvedValue({ logs: [], total: 0 });
    const query = new QueryLogsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-empty',
    );
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should pass limit and offset to repository', async () => {
    mockRepo.query.mockResolvedValue({ logs: [], total: 0 });
    const query = new QueryLogsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
      undefined,
      undefined,
      50,
      100,
    );
    await handler.execute(query);
    expect(mockRepo.query).toHaveBeenCalledWith(expect.any(Object), 50, 100);
  });

  it('should propagate repository errors', async () => {
    mockRepo.query.mockRejectedValue(new Error('ClickHouse timeout'));
    const query = new QueryLogsQuery(
      '2026-01-01T00:00:00Z',
      '2026-01-02T00:00:00Z',
      'org-1',
    );
    await expect(handler.execute(query)).rejects.toThrow('ClickHouse timeout');
  });
});
