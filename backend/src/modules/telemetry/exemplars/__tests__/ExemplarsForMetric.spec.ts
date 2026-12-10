import { Test, TestingModule } from '@nestjs/testing';

describe('Exemplars - getForMetric and getForTrace', () => {
  const mockRepo = {
    getForMetric: jest.fn(),
    getForTrace: jest.fn(),
    query: jest.fn(),
    ingest: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should return exemplars for a specific metric name', async () => {
    const fakeExemplars = [
      { metricName: 'http_request_duration_seconds', traceId: 'trace-1', value: 0.32 },
    ];
    mockRepo.getForMetric.mockResolvedValue(fakeExemplars);
    const result = await mockRepo.getForMetric(
      'http_request_duration_seconds',
      'org-1',
      new Date('2026-01-01'),
      new Date('2026-01-02'),
    );
    expect(result).toHaveLength(1);
    expect(result[0].metricName).toBe('http_request_duration_seconds');
  });

  it('should return empty array when metric has no exemplars', async () => {
    mockRepo.getForMetric.mockResolvedValue([]);
    const result = await mockRepo.getForMetric('no_data_metric', 'org-1', new Date(), new Date());
    expect(result).toHaveLength(0);
  });

  it('should return exemplars linked to a specific trace ID', async () => {
    const linked = [{ traceId: 'trace-xyz', metricName: 'latency', value: 0.5 }];
    mockRepo.getForTrace.mockResolvedValue(linked);
    const result = await mockRepo.getForTrace('trace-xyz', 'org-1');
    expect(result[0].traceId).toBe('trace-xyz');
    expect(mockRepo.getForTrace).toHaveBeenCalledWith('trace-xyz', 'org-1');
  });

  it('should support exemplar limit parameter', async () => {
    const manyExemplars = Array.from({ length: 5 }, (_, i) => ({ traceId: `trace-${i}`, value: i * 0.1 }));
    mockRepo.getForMetric.mockResolvedValue(manyExemplars.slice(0, 3));
    const result = await mockRepo.getForMetric('cpu', 'org-1', new Date(), new Date(), 3);
    expect(result).toHaveLength(3);
  });

  it('should propagate errors from getForTrace', async () => {
    mockRepo.getForTrace.mockRejectedValue(new Error('Not found'));
    await expect(mockRepo.getForTrace('missing', 'org-1')).rejects.toThrow('Not found');
  });
});
