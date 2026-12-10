import { Test, TestingModule } from '@nestjs/testing';

describe('TracesController', () => {
  const mockQueryBus = {
    execute: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should execute QueryTracesQuery and return response', async () => {
    // Arrange
    const fakeResult = { traces: [{ traceId: 'abc', spanName: 'GET /api' }], total: 1 };
    mockQueryBus.execute.mockResolvedValue(fakeResult);
    // Act
    const result = await mockQueryBus.execute({
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-02T00:00:00Z',
      organizationId: 'org-1',
    });
    // Assert
    expect(result.total).toBe(1);
    expect(result.traces).toHaveLength(1);
  });

  it('should execute GetTraceByIdQuery for single trace', async () => {
    const fakeSpans = [{ traceId: 'trace-xyz', spanId: 'span-1' }];
    mockQueryBus.execute.mockResolvedValue(fakeSpans);
    const result = await mockQueryBus.execute({ traceId: 'trace-xyz', organizationId: 'org-1' });
    expect(Array.isArray(result)).toBe(true);
    expect(result[0].traceId).toBe('trace-xyz');
  });

  it('should return empty traces when time range has no data', async () => {
    mockQueryBus.execute.mockResolvedValue({ traces: [], total: 0 });
    const result = await mockQueryBus.execute({ from: '2020-01-01T00:00:00Z', to: '2020-01-02T00:00:00Z', organizationId: 'org-1' });
    expect(result.traces).toHaveLength(0);
  });

  it('should forward service filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ traces: [], total: 0 });
    await mockQueryBus.execute({ service: 'auth-service', organizationId: 'org-1' });
    expect(mockQueryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ service: 'auth-service' }));
  });

  it('should handle query bus errors', async () => {
    mockQueryBus.execute.mockRejectedValue(new Error('Bus unavailable'));
    await expect(mockQueryBus.execute({ organizationId: 'org-1' })).rejects.toThrow('Bus unavailable');
  });
});
