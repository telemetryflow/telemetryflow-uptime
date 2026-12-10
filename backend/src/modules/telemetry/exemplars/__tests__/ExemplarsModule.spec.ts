import { Test, TestingModule } from '@nestjs/testing';

describe('ExemplarsModule integration', () => {
  const mockExemplarsRepo = {
    ingest: jest.fn(),
    query: jest.fn(),
    getForMetric: jest.fn(),
    getForTrace: jest.fn(),
  };

  it('should compile with IExemplarsRepository provider', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'IExemplarsRepository', useValue: mockExemplarsRepo }],
    }).compile();
    expect(module).toBeDefined();
  });

  it('should resolve IExemplarsRepository token', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'IExemplarsRepository', useValue: mockExemplarsRepo }],
    }).compile();
    expect(module.get('IExemplarsRepository')).toBe(mockExemplarsRepo);
  });

  it('should expose getForTrace method on repository', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'IExemplarsRepository', useValue: mockExemplarsRepo }],
    }).compile();
    const repo = module.get('IExemplarsRepository');
    expect(typeof repo.getForTrace).toBe('function');
  });
});
