import { Test, TestingModule } from '@nestjs/testing';

describe('MetricsModule integration', () => {
  it('should compile without errors given valid providers', async () => {
    const mockRepo = {
      query: jest.fn(),
      ingest: jest.fn(),
      getMetricNames: jest.fn(),
      getLabels: jest.fn(),
      getServiceNames: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        { provide: 'IMetricsRepository', useValue: mockRepo },
      ],
    }).compile();

    expect(module).toBeDefined();
  });

  it('should resolve IMetricsRepository token', async () => {
    const mockRepo = { query: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'IMetricsRepository', useValue: mockRepo }],
    }).compile();
    const resolved = module.get('IMetricsRepository');
    expect(resolved).toBe(mockRepo);
  });

  it('should isolate mock repository between tests', async () => {
    const repoA = { query: jest.fn().mockResolvedValue({ metrics: [], total: 0 }) };
    const repoB = { query: jest.fn().mockResolvedValue({ metrics: [{}], total: 1 }) };

    const modA = await Test.createTestingModule({
      providers: [{ provide: 'IMetricsRepository', useValue: repoA }],
    }).compile();
    const modB = await Test.createTestingModule({
      providers: [{ provide: 'IMetricsRepository', useValue: repoB }],
    }).compile();

    const resolvedA = modA.get('IMetricsRepository');
    const resolvedB = modB.get('IMetricsRepository');

    expect(resolvedA).not.toBe(resolvedB);
  });
});
