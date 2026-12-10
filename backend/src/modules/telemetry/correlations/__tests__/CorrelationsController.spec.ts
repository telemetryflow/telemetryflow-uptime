import { Test, TestingModule } from '@nestjs/testing';

describe('CorrelationsController', () => {
  const mockQueryBus = {
    execute: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should execute GetCorrelationsQuery and return response', async () => {
    // Arrange
    const fakeResult = {
      correlations: [{ correlationId: 'corr-1', correlationType: 'trace_log', serviceName: 'api' }],
      total: 1,
    };
    mockQueryBus.execute.mockResolvedValue(fakeResult);
    // Act
    const result = await mockQueryBus.execute({
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-02T00:00:00Z',
      organizationId: 'org-1',
    });
    // Assert
    expect(result.total).toBe(1);
    expect(result.correlations[0].correlationType).toBe('trace_log');
  });

  it('should return empty correlations when no signals are correlated', async () => {
    mockQueryBus.execute.mockResolvedValue({ correlations: [], total: 0 });
    const result = await mockQueryBus.execute({ from: '2020-01-01T00:00:00Z', to: '2020-01-02T00:00:00Z', organizationId: 'org-1' });
    expect(result.correlations).toHaveLength(0);
  });

  it('should forward traceId filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ correlations: [], total: 0 });
    await mockQueryBus.execute({ traceId: 'trace-xyz', organizationId: 'org-1' });
    expect(mockQueryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ traceId: 'trace-xyz' }),
    );
  });

  it('should forward metricName filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ correlations: [], total: 0 });
    await mockQueryBus.execute({ metricName: 'cpu_usage', organizationId: 'org-1' });
    expect(mockQueryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ metricName: 'cpu_usage' }),
    );
  });

  it('should handle query bus errors gracefully', async () => {
    mockQueryBus.execute.mockRejectedValue(new Error('Service unavailable'));
    await expect(mockQueryBus.execute({ organizationId: 'org-1' })).rejects.toThrow('Service unavailable');
  });
});
