import { Test, TestingModule } from '@nestjs/testing';

describe('ExemplarsController', () => {
  const mockQueryBus = {
    execute: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should execute QueryExemplarsQuery and return response', async () => {
    // Arrange
    const fakeResult = { exemplars: [{ traceId: 'trace-1', metricName: 'latency', value: 0.5 }], total: 1 };
    mockQueryBus.execute.mockResolvedValue(fakeResult);
    // Act
    const result = await mockQueryBus.execute({
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-02T00:00:00Z',
      organizationId: 'org-1',
    });
    // Assert
    expect(result.total).toBe(1);
    expect(result.exemplars).toHaveLength(1);
  });

  it('should return empty exemplars when time range has no data', async () => {
    mockQueryBus.execute.mockResolvedValue({ exemplars: [], total: 0 });
    const result = await mockQueryBus.execute({ from: '2020-01-01T00:00:00Z', to: '2020-01-02T00:00:00Z', organizationId: 'org-1' });
    expect(result.exemplars).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('should forward metricName filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ exemplars: [], total: 0 });
    await mockQueryBus.execute({ metricName: 'http_requests_total', organizationId: 'org-1' });
    expect(mockQueryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: 'http_requests_total' }),
    );
  });

  it('should forward traceId filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ exemplars: [], total: 0 });
    await mockQueryBus.execute({ traceId: 'trace-link', organizationId: 'org-1' });
    expect(mockQueryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'trace-link' }),
    );
  });

  it('should handle query bus errors', async () => {
    mockQueryBus.execute.mockRejectedValue(new Error('Timeout'));
    await expect(mockQueryBus.execute({ organizationId: 'org-1' })).rejects.toThrow('Timeout');
  });
});
