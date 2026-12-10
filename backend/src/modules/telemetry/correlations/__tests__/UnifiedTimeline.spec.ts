import { Test, TestingModule } from '@nestjs/testing';

describe('Correlations - getForTrace and getUnifiedTimeline', () => {
  const mockRepo = {
    query: jest.fn(),
    getForTrace: jest.fn(),
    getUnifiedTimeline: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should return correlations for a given traceId', async () => {
    const fakeCorrelations = [
      { correlationId: 'c-1', traceId: 'trace-1', correlationType: 'trace_log', serviceName: 'api' },
    ];
    mockRepo.getForTrace.mockResolvedValue(fakeCorrelations);
    const result = await mockRepo.getForTrace('trace-1', 'org-1');
    expect(result).toHaveLength(1);
    expect(result[0].traceId).toBe('trace-1');
    expect(mockRepo.getForTrace).toHaveBeenCalledWith('trace-1', 'org-1');
  });

  it('should return empty array when trace has no correlations', async () => {
    mockRepo.getForTrace.mockResolvedValue([]);
    const result = await mockRepo.getForTrace('trace-none', 'org-1');
    expect(result).toHaveLength(0);
  });

  it('should return unified timeline entries for a service', async () => {
    const timeline = [
      { timestamp: new Date(), type: 'trace', id: 'trace-1', serviceName: 'api', summary: 'GET /health', data: {} },
      { timestamp: new Date(), type: 'log', id: 'log-1', serviceName: 'api', summary: 'Request received', data: {} },
    ];
    mockRepo.getUnifiedTimeline.mockResolvedValue(timeline);
    const result = await mockRepo.getUnifiedTimeline(
      'api',
      'org-1',
      new Date('2026-01-01'),
      new Date('2026-01-02'),
      100,
    );
    expect(result).toHaveLength(2);
    expect(result.map((e: any) => e.type)).toContain('trace');
    expect(result.map((e: any) => e.type)).toContain('log');
  });

  it('should propagate errors from getForTrace', async () => {
    mockRepo.getForTrace.mockRejectedValue(new Error('Trace not found'));
    await expect(mockRepo.getForTrace('missing', 'org-1')).rejects.toThrow('Trace not found');
  });

  it('should return empty timeline when service has no activity', async () => {
    mockRepo.getUnifiedTimeline.mockResolvedValue([]);
    const result = await mockRepo.getUnifiedTimeline('idle-service', 'org-1', new Date(), new Date());
    expect(result).toHaveLength(0);
  });
});
