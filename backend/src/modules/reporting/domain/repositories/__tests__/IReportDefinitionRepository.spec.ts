import {
  IReportDefinitionRepository,
  FindReportDefinitionsOptions,
} from '../IReportDefinitionRepository';
import { ReportDefinition } from '../../aggregates/ReportDefinition';
import { ReportType, ReportSchedule, ReportFormat } from '../../value-objects';

/**
 * Contract tests for IReportDefinitionRepository.
 *
 * These tests create an in-memory mock that satisfies the interface and verify
 * that the interface contract (method signatures, return shapes, null semantics)
 * is correct. They serve as living documentation for implementors.
 */

function makeDefinition(name = 'Test Report'): ReportDefinition {
  return ReportDefinition.create({
    organizationId: 'org-001',
    name,
    createdBy: 'user-001',
  });
}

function buildMockRepository(): IReportDefinitionRepository {
  const store = new Map<string, ReportDefinition>();

  return {
    async findById(id: string) {
      return store.get(id) ?? null;
    },
    async findByOrganization(organizationId: string, options?: FindReportDefinitionsOptions) {
      const results = [...store.values()].filter(
        (d) => d.getOrganizationId() === organizationId,
      );
      const page = options?.page ?? 1;
      const pageSize = options?.pageSize ?? 10;
      const start = (page - 1) * pageSize;
      const data = results.slice(start, start + pageSize);
      return { data, total: results.length };
    },
    async findEnabledBySchedule(schedule: string) {
      return [...store.values()].filter(
        (d) => d.isEnabled() && d.getSchedule() === schedule,
      );
    },
    async save(definition: ReportDefinition) {
      store.set(definition.getId(), definition);
    },
    async delete(id: string) {
      store.delete(id);
    },
    async existsByName(organizationId: string, name: string, excludeId?: string) {
      return [...store.values()].some(
        (d) =>
          d.getOrganizationId() === organizationId &&
          d.getName() === name &&
          d.getId() !== excludeId,
      );
    },
  };
}

describe('IReportDefinitionRepository contract', () => {
  let repo: IReportDefinitionRepository;

  beforeEach(() => {
    repo = buildMockRepository();
  });

  it('findById should return null when the id does not exist', async () => {
    const result = await repo.findById('nonexistent-id');
    expect(result).toBeNull();
  });

  it('findById should return the definition after save', async () => {
    const def = makeDefinition();
    await repo.save(def);
    const found = await repo.findById(def.getId());
    expect(found).not.toBeNull();
    expect(found!.getId()).toBe(def.getId());
  });

  it('findByOrganization should return paginated results with correct total', async () => {
    const def1 = makeDefinition('Report A');
    const def2 = makeDefinition('Report B');
    await repo.save(def1);
    await repo.save(def2);

    const { data, total } = await repo.findByOrganization('org-001', { page: 1, pageSize: 10 });
    expect(total).toBe(2);
    expect(data).toHaveLength(2);
  });

  it('findEnabledBySchedule should return only matching enabled definitions', async () => {
    const weekly = ReportDefinition.create({
      organizationId: 'org-001',
      name: 'Weekly',
      createdBy: 'u1',
      schedule: ReportSchedule.WEEKLY,
    });
    const daily = ReportDefinition.create({
      organizationId: 'org-001',
      name: 'Daily',
      createdBy: 'u1',
      schedule: ReportSchedule.DAILY,
    });
    await repo.save(weekly);
    await repo.save(daily);

    const results = await repo.findEnabledBySchedule(ReportSchedule.WEEKLY);
    expect(results).toHaveLength(1);
    expect(results[0].getName()).toBe('Weekly');
  });

  it('delete should remove the definition from the store', async () => {
    const def = makeDefinition();
    await repo.save(def);
    await repo.delete(def.getId());
    const found = await repo.findById(def.getId());
    expect(found).toBeNull();
  });

  it('existsByName should return true when name is taken in the same org', async () => {
    const def = makeDefinition('Existing Report');
    await repo.save(def);
    const exists = await repo.existsByName('org-001', 'Existing Report');
    expect(exists).toBe(true);
  });

  it('existsByName should return false when excludeId matches the only owner', async () => {
    const def = makeDefinition('Unique Name');
    await repo.save(def);
    const exists = await repo.existsByName('org-001', 'Unique Name', def.getId());
    expect(exists).toBe(false);
  });
});
