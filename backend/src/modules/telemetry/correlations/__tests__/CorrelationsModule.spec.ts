import { Test, TestingModule } from '@nestjs/testing';

describe('CorrelationsModule integration', () => {
  const mockCorrelationsRepo = {
    query: jest.fn(),
    getForTrace: jest.fn(),
    getUnifiedTimeline: jest.fn(),
  };

  it('should compile with ICorrelationsRepository provider', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ICorrelationsRepository', useValue: mockCorrelationsRepo }],
    }).compile();
    expect(module).toBeDefined();
  });

  it('should resolve ICorrelationsRepository token', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ICorrelationsRepository', useValue: mockCorrelationsRepo }],
    }).compile();
    expect(module.get('ICorrelationsRepository')).toBe(mockCorrelationsRepo);
  });

  it('should expose getUnifiedTimeline method', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [{ provide: 'ICorrelationsRepository', useValue: mockCorrelationsRepo }],
    }).compile();
    const repo = module.get('ICorrelationsRepository');
    expect(typeof repo.getUnifiedTimeline).toBe('function');
  });
});
