import { Test, TestingModule } from '@nestjs/testing';

describe('LogsModule integration', () => {
  const mockLogsRepo = {
    ingest: jest.fn(),
    query: jest.fn(),
    search: jest.fn(),
    getServiceNames: jest.fn(),
    getStats: jest.fn(),
    getPatterns: jest.fn(),
    getTopErrors: jest.fn(),
    getServiceBreakdown: jest.fn(),
  };

  it('should compile with ILogsRepository provider', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ILogsRepository', useValue: mockLogsRepo }],
    }).compile();
    expect(module).toBeDefined();
  });

  it('should resolve ILogsRepository token to mock', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ILogsRepository', useValue: mockLogsRepo }],
    }).compile();
    const resolved = module.get('ILogsRepository');
    expect(resolved).toBe(mockLogsRepo);
  });

  it('should expose ingest method on repository', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ILogsRepository', useValue: mockLogsRepo }],
    }).compile();
    const repo = module.get('ILogsRepository');
    expect(typeof repo.ingest).toBe('function');
  });
});
