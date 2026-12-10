import { GetReportStatsHandler } from '../GetReportStats.handler';
import { GetReportStatsQuery } from '../../queries/GetReportStats.query';
import { IReportExecutionRepository, ReportStats } from '../../../domain/repositories/IReportExecutionRepository';

function buildMockRepo(stats: ReportStats): jest.Mocked<IReportExecutionRepository> {
  return {
    findById: jest.fn(),
    findByDefinition: jest.fn(),
    findByOrganization: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    getStats: jest.fn().mockResolvedValue(stats),
  };
}

describe('GetReportStatsHandler', () => {
  const STATS: ReportStats = {
    totalDefinitions: 10,
    activeSchedules: 4,
    last24hExecutions: 3,
    failedRate: 0.1,
  };

  it('should delegate to reportExecutionRepository.getStats with the correct organizationId', async () => {
    // Arrange
    const repo = buildMockRepo(STATS);
    const handler = new GetReportStatsHandler(repo);
    const query = new GetReportStatsQuery('org-001');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.getStats).toHaveBeenCalledWith('org-001');
  });

  it('should return the ReportStats object from the repository unchanged', async () => {
    // Arrange
    const repo = buildMockRepo(STATS);
    const handler = new GetReportStatsHandler(repo);
    const query = new GetReportStatsQuery('org-001');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result).toEqual(STATS);
  });

  it('should return stats with zero values when there is no activity', async () => {
    // Arrange
    const emptyStats: ReportStats = {
      totalDefinitions: 0,
      activeSchedules: 0,
      last24hExecutions: 0,
      failedRate: 0,
    };
    const repo = buildMockRepo(emptyStats);
    const handler = new GetReportStatsHandler(repo);

    // Act
    const result = await handler.execute(new GetReportStatsQuery('org-empty'));

    // Assert
    expect(result.failedRate).toBe(0);
    expect(result.last24hExecutions).toBe(0);
  });

  it('should propagate errors thrown by the repository', async () => {
    // Arrange
    const repo = buildMockRepo(STATS);
    repo.getStats.mockRejectedValue(new Error('DB unavailable'));
    const handler = new GetReportStatsHandler(repo);

    // Act & Assert
    await expect(handler.execute(new GetReportStatsQuery('org-001'))).rejects.toThrow('DB unavailable');
  });

  it('should call getStats exactly once per execute', async () => {
    // Arrange
    const repo = buildMockRepo(STATS);
    const handler = new GetReportStatsHandler(repo);

    // Act
    await handler.execute(new GetReportStatsQuery('org-001'));

    // Assert
    expect(repo.getStats).toHaveBeenCalledTimes(1);
  });
});
