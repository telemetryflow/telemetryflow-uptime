import {
  IReportExecutionRepository,
  ReportStats,
  FindReportExecutionsOptions,
} from '../IReportExecutionRepository';

/**
 * Contract tests for IReportExecutionRepository.
 *
 * An in-memory mock satisfies the interface and documents the expected
 * behaviour of any concrete implementation.
 */

function makeExecution(
  id: string,
  organizationId: string,
  definitionId: string,
  status = 'completed',
) {
  return {
    id,
    reportDefinitionId: definitionId,
    organizationId,
    status,
    periodStart: new Date('2025-07-01T00:00:00Z'),
    periodEnd: new Date('2025-07-02T00:00:00Z'),
    result: null,
    summary: null,
    error: null,
    executionTimeMs: 500,
    triggeredBy: 'manual',
    triggeredByUser: 'user-001',
    createdAt: new Date(),
  } as unknown as import('../../../infrastructure/entities').ReportExecutionEntity;
}

function buildMockRepository(): IReportExecutionRepository {
  const store = new Map<string, ReturnType<typeof makeExecution>>();

  return {
    async findById(id) {
      return (store.get(id) ?? null) as any;
    },
    async findByDefinition(definitionId, options?: FindReportExecutionsOptions) {
      const all = [...store.values()].filter(
        (e) => e.reportDefinitionId === definitionId,
      );
      return { data: all as any[], total: all.length };
    },
    async findByOrganization(organizationId, options?: FindReportExecutionsOptions) {
      const all = [...store.values()].filter(
        (e) => e.organizationId === organizationId,
      );
      return { data: all as any[], total: all.length };
    },
    async save(execution) {
      store.set((execution as any).id, execution as any);
    },
    async delete(id) {
      store.delete(id);
    },
    async getStats(organizationId): Promise<ReportStats> {
      const orgExecs = [...store.values()].filter(
        (e) => e.organizationId === organizationId,
      );
      const failed = orgExecs.filter((e) => e.status === 'failed');
      return {
        totalDefinitions: 5,
        activeSchedules: 3,
        last24hExecutions: orgExecs.length,
        failedRate: orgExecs.length > 0 ? failed.length / orgExecs.length : 0,
      };
    },
  };
}

describe('IReportExecutionRepository contract', () => {
  let repo: IReportExecutionRepository;

  beforeEach(() => {
    repo = buildMockRepository();
  });

  it('findById should return null for an unknown id', async () => {
    const result = await repo.findById('missing');
    expect(result).toBeNull();
  });

  it('findById should return the entity after save', async () => {
    const exec = makeExecution('exec-1', 'org-001', 'def-1');
    await repo.save(exec);
    const found = await repo.findById('exec-1');
    expect(found).not.toBeNull();
    expect((found as any).id).toBe('exec-1');
  });

  it('findByDefinition should return executions matching the definitionId', async () => {
    await repo.save(makeExecution('exec-1', 'org-001', 'def-A'));
    await repo.save(makeExecution('exec-2', 'org-001', 'def-B'));
    const { data, total } = await repo.findByDefinition('def-A');
    expect(total).toBe(1);
    expect((data[0] as any).id).toBe('exec-1');
  });

  it('findByOrganization should return all executions for the org', async () => {
    await repo.save(makeExecution('exec-1', 'org-001', 'def-1'));
    await repo.save(makeExecution('exec-2', 'org-002', 'def-2'));
    const { data, total } = await repo.findByOrganization('org-001');
    expect(total).toBe(1);
    expect(data).toHaveLength(1);
  });

  it('delete should remove the execution', async () => {
    const exec = makeExecution('exec-del', 'org-001', 'def-1');
    await repo.save(exec);
    await repo.delete('exec-del');
    expect(await repo.findById('exec-del')).toBeNull();
  });

  it('getStats should return a ReportStats-shaped object', async () => {
    const stats = await repo.getStats('org-001');
    expect(typeof stats.totalDefinitions).toBe('number');
    expect(typeof stats.activeSchedules).toBe('number');
    expect(typeof stats.last24hExecutions).toBe('number');
    expect(typeof stats.failedRate).toBe('number');
  });

  it('getStats failedRate should be 0 when there are no executions', async () => {
    const stats = await repo.getStats('org-empty');
    expect(stats.failedRate).toBe(0);
  });
});
