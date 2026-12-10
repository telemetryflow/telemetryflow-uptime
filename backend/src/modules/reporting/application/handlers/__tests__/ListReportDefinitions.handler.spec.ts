import { ListReportDefinitionsHandler } from '../ListReportDefinitions.handler';
import { ListReportDefinitionsQuery } from '../../queries/ListReportDefinitions.query';
import { ReportDefinition } from '../../../domain/aggregates/ReportDefinition';
import { IReportDefinitionRepository } from '../../../domain/repositories/IReportDefinitionRepository';

function makeDefinition(name: string, orgId = 'org-001'): ReportDefinition {
  return ReportDefinition.create({
    organizationId: orgId,
    name,
    createdBy: 'user-001',
  });
}

function buildMockRepo(
  data: ReportDefinition[],
  total: number,
): jest.Mocked<IReportDefinitionRepository> {
  return {
    findById: jest.fn(),
    findByOrganization: jest.fn().mockResolvedValue({ data, total }),
    findEnabledBySchedule: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    existsByName: jest.fn(),
  };
}

describe('ListReportDefinitionsHandler', () => {
  it('should call findByOrganization with the correct organizationId', async () => {
    // Arrange
    const repo = buildMockRepo([], 0);
    const handler = new ListReportDefinitionsHandler(repo);
    const query = new ListReportDefinitionsQuery('org-001');

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findByOrganization).toHaveBeenCalledWith('org-001', expect.any(Object));
  });

  it('should forward pagination options to the repository', async () => {
    // Arrange
    const repo = buildMockRepo([], 0);
    const handler = new ListReportDefinitionsHandler(repo);
    const query = new ListReportDefinitionsQuery(
      'org-001',
      2,        // page
      25,       // pageSize
      'uptime', // type
      'daily',  // schedule
      true,     // enabled
      'prod',   // search
    );

    // Act
    await handler.execute(query);

    // Assert
    expect(repo.findByOrganization).toHaveBeenCalledWith('org-001', {
      page: 2,
      pageSize: 25,
      type: 'uptime',
      schedule: 'daily',
      enabled: true,
      search: 'prod',
    });
  });

  it('should return DTOs mapped from the domain definitions', async () => {
    // Arrange
    const defs = [makeDefinition('Report A'), makeDefinition('Report B')];
    const repo = buildMockRepo(defs, 2);
    const handler = new ListReportDefinitionsHandler(repo);
    const query = new ListReportDefinitionsQuery('org-001');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.data).toHaveLength(2);
    expect(result.data.map((d) => d.name)).toEqual(
      expect.arrayContaining(['Report A', 'Report B']),
    );
  });

  it('should return the total count from the repository', async () => {
    // Arrange
    const repo = buildMockRepo([makeDefinition('Only One')], 42);
    const handler = new ListReportDefinitionsHandler(repo);

    // Act
    const result = await handler.execute(new ListReportDefinitionsQuery('org-001'));

    // Assert
    expect(result.total).toBe(42);
  });

  it('should return an empty data array and total=0 when there are no definitions', async () => {
    // Arrange
    const repo = buildMockRepo([], 0);
    const handler = new ListReportDefinitionsHandler(repo);

    // Act
    const result = await handler.execute(new ListReportDefinitionsQuery('org-empty'));

    // Assert
    expect(result.data).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('each DTO should have an id and organizationId set', async () => {
    // Arrange
    const def = makeDefinition('Mapped Report');
    const repo = buildMockRepo([def], 1);
    const handler = new ListReportDefinitionsHandler(repo);

    // Act
    const result = await handler.execute(new ListReportDefinitionsQuery('org-001'));

    // Assert
    expect(result.data[0].id).toBeDefined();
    expect(result.data[0].organizationId).toBe('org-001');
  });
});
