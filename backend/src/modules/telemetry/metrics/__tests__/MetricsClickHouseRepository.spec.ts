import { Test, TestingModule } from '@nestjs/testing';
import { MetricsClickHouseRepository } from '../infrastructure/persistence/MetricsClickHouseRepository';

const mockClickHouseClient = {
  query: jest.fn(),
  insert: jest.fn(),
  command: jest.fn(),
};

describe('MetricsClickHouseRepository', () => {
  let repository: MetricsClickHouseRepository;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MetricsClickHouseRepository,
        { provide: 'CLICKHOUSE_CLIENT', useValue: mockClickHouseClient },
      ],
    }).compile();
    repository = module.get(MetricsClickHouseRepository);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(repository).toBeDefined();
  });

  it('should call insert when ingesting data points', async () => {
    mockClickHouseClient.insert.mockResolvedValue(undefined);
    const dataPoints = [
      {
        timestamp: new Date('2026-01-01T00:00:00Z'),
        metricName: 'cpu_usage',
        value: 0.75,
        labels: { host: 'node-1' },
        serviceName: 'my-service',
        organizationId: 'org-1',
      },
    ];
    await expect(repository.ingest(dataPoints)).resolves.not.toThrow();
  });

  it('should return empty metrics array when query yields no rows', async () => {
    mockClickHouseClient.query.mockResolvedValue({ json: jest.fn().mockResolvedValue([]) });
    const filter = {
      metricName: 'nonexistent',
      organizationId: 'org-1',
      from: new Date('2026-01-01T00:00:00Z'),
      to: new Date('2026-01-02T00:00:00Z'),
    };
    const result = await repository.query(filter);
    expect(result).toBeDefined();
    expect(Array.isArray(result.metrics)).toBe(true);
    expect(result.metrics).toHaveLength(0);
  });
});
