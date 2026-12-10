import { Test, TestingModule } from '@nestjs/testing';
import { GetLogFieldsHandler } from '../application/handlers/GetLogFields.handler';
import { LOGS_REPOSITORY } from '../domain/repositories/ILogsRepository';
import { GetLogFieldsQuery } from '../application/queries/GetLogFields.query';

describe('GetLogFieldsHandler', () => {
  let handler: GetLogFieldsHandler;
  const mockRepo = {
    getServiceNames: jest.fn(),
    query: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetLogFieldsHandler,
        { provide: LOGS_REPOSITORY, useValue: mockRepo },
      ],
    }).compile();
    handler = module.get(GetLogFieldsHandler);
  });

  afterEach(() => jest.clearAllMocks());

  it('should return service names for organization', async () => {
    // Arrange
    mockRepo.getServiceNames.mockResolvedValue(['api-gateway', 'auth-service', 'metrics-collector']);
    const query = new GetLogFieldsQuery('org-1');
    // Act
    const result = await handler.execute(query);
    // Assert
    expect(result).toBeDefined();
    expect(mockRepo.getServiceNames).toHaveBeenCalledWith('org-1');
  });

  it('should return empty service list for organization with no logs', async () => {
    mockRepo.getServiceNames.mockResolvedValue([]);
    const query = new GetLogFieldsQuery('org-empty');
    const result = await handler.execute(query);
    expect(result).toBeDefined();
  });

  it('should propagate errors from repository', async () => {
    mockRepo.getServiceNames.mockRejectedValue(new Error('Connection refused'));
    const query = new GetLogFieldsQuery('org-1');
    await expect(handler.execute(query)).rejects.toThrow('Connection refused');
  });
});
