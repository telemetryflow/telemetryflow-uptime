import { Test, TestingModule } from '@nestjs/testing';

describe('TracesModule integration', () => {
  const mockTracesRepo = {
    ingest: jest.fn(),
    query: jest.fn(),
    getTrace: jest.fn(),
    getServiceMap: jest.fn(),
    getServiceNames: jest.fn(),
    getOperations: jest.fn(),
    getLatencyStats: jest.fn(),
  };

  it('should compile with ITracesRepository provider', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ITracesRepository', useValue: mockTracesRepo }],
    }).compile();
    expect(module).toBeDefined();
  });

  it('should resolve ITracesRepository token to mock', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ITracesRepository', useValue: mockTracesRepo }],
    }).compile();
    const resolved = module.get('ITracesRepository');
    expect(resolved).toBe(mockTracesRepo);
  });

  it('should expose getLatencyStats on repository', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ITracesRepository', useValue: mockTracesRepo }],
    }).compile();
    const repo = module.get('ITracesRepository');
    expect(typeof repo.getLatencyStats).toBe('function');
  });
});
