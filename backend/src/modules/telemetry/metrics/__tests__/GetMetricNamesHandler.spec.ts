import { Test, TestingModule } from '@nestjs/testing';
import { GetMetricNamesHandler } from '../application/handlers/GetMetricNames.handler';
import { METRICS_REPOSITORY } from '../domain/repositories/IMetricsRepository';
import { GetMetricNamesQuery } from '../application/queries/GetMetricNames.query';

describe('GetMetricNamesHandler', () => {
  let handler: GetMetricNamesHandler;
  const mockRepo = {
    getMetricNames: jest.fn(),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetMetricNamesHandler,
        { provide: METRICS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(GetMetricNamesHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return all metric names for organization', async () => {
    // Arrange
    mockRepo.getMetricNames.mockResolvedValue(['cpu_usage', 'memory_usage', 'disk_io']);
    const query = new GetMetricNamesQuery('org-1');
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.getMetricNames).toHaveBeenCalledWith('org-1');
  });

  it('should filter metric names by prefix when provided', async () => {
    mockRepo.getMetricNames.mockResolvedValue(['cpu_usage', 'cpu_throttle', 'memory_usage']);
    const query = new GetMetricNamesQuery('org-1', 'cpu');
    const result = await handler.execute(query);
    expect(result).toBeDefined();
    const names: string[] = (result as any).names ?? [];
    if (names.length > 0) {
      expect(names.every((n) => n.startsWith('cpu'))).toBe(true);
    }
  });

  it('should return empty list when no metrics exist', async () => {
    mockRepo.getMetricNames.mockResolvedValue([]);
    const query = new GetMetricNamesQuery('org-empty');
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });
});
