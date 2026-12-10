import { Repository } from 'typeorm';
import { OrganizationProvisioningHandler } from '../application/handlers/OrganizationProvisioning.handler';
import { OrganizationCreatedEvent } from '../domain/events/OrganizationCreated.event';
import { RetentionPolicyEntity } from '../../retention/infrastructure/persistence/entities/RetentionPolicy.entity';
import { ReportDefinitionEntity } from '../../reporting/infrastructure/entities/ReportDefinition.entity';

// ── helpers ───────────────────────────────────────────────────────────────────

function makeEvent(organizationId = 'org-123', name = 'Acme', code = 'ACM', regionId = 'region-1') {
  return new OrganizationCreatedEvent(organizationId, name, code, regionId);
}

type MockRepo<T> = {
  find: jest.Mock;
  create: jest.Mock;
  save: jest.Mock;
};

function makeRetentionRepo(): MockRepo<RetentionPolicyEntity> {
  return {
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockImplementation((dto: Partial<RetentionPolicyEntity>) => dto as RetentionPolicyEntity),
    save: jest.fn().mockResolvedValue(undefined),
  };
}

function makeReportRepo(): MockRepo<ReportDefinitionEntity> {
  return {
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockImplementation((dto: Partial<ReportDefinitionEntity>) => dto as ReportDefinitionEntity),
    save: jest.fn().mockResolvedValue(undefined),
  };
}

function makeHandler(
  retentionRepo: MockRepo<RetentionPolicyEntity>,
  reportRepo: MockRepo<ReportDefinitionEntity>,
): OrganizationProvisioningHandler {
  return new OrganizationProvisioningHandler(
    retentionRepo as unknown as Repository<RetentionPolicyEntity>,
    reportRepo as unknown as Repository<ReportDefinitionEntity>,
  );
}

// ── tests ─────────────────────────────────────────────────────────────────────

describe('OrganizationProvisioningHandler', () => {
  describe('handle()', () => {
    it('should create all 14 default retention policies when none exist', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      expect(retentionRepo.save).toHaveBeenCalledTimes(1);
      const savedPolicies: Partial<RetentionPolicyEntity>[] = retentionRepo.save.mock.calls[0][0];
      expect(savedPolicies).toHaveLength(14);
    });

    it('should create all 3 default report definitions when none exist', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      expect(reportRepo.save).toHaveBeenCalledTimes(1);
      const savedReports: Partial<ReportDefinitionEntity>[] = reportRepo.save.mock.calls[0][0];
      expect(savedReports).toHaveLength(3);
    });

    it('should assign the correct organizationId to each retention policy', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);
      const ORG_ID = 'org-uuid-abc';

      await handler.handle(makeEvent(ORG_ID));

      const savedPolicies: Partial<RetentionPolicyEntity>[] = retentionRepo.save.mock.calls[0][0];
      for (const policy of savedPolicies) {
        expect(policy.organizationId).toBe(ORG_ID);
      }
    });

    it('should assign the correct organizationId to each report definition', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);
      const ORG_ID = 'org-uuid-def';

      await handler.handle(makeEvent(ORG_ID));

      const savedReports: Partial<ReportDefinitionEntity>[] = reportRepo.save.mock.calls[0][0];
      for (const report of savedReports) {
        expect(report.organizationId).toBe(ORG_ID);
      }
    });

    it('should skip retention policies whose dataType already exists (idempotent)', async () => {
      const retentionRepo = makeRetentionRepo();
      retentionRepo.find.mockResolvedValue([
        { dataType: 'metrics' },
        { dataType: 'logs' },
        { dataType: 'traces' },
      ]);
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      const savedPolicies: Partial<RetentionPolicyEntity>[] = retentionRepo.save.mock.calls[0][0];
      expect(savedPolicies).toHaveLength(11); // 14 total - 3 existing
      const savedTypes = savedPolicies.map((p) => p.dataType);
      expect(savedTypes).not.toContain('metrics');
      expect(savedTypes).not.toContain('logs');
      expect(savedTypes).not.toContain('traces');
    });

    it('should skip report definitions whose name already exists (idempotent)', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      reportRepo.find.mockResolvedValue([{ name: 'Daily Uptime Summary' }]);
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      const savedReports: Partial<ReportDefinitionEntity>[] = reportRepo.save.mock.calls[0][0];
      expect(savedReports).toHaveLength(2); // 3 total - 1 existing
      const savedNames = savedReports.map((r) => r.name);
      expect(savedNames).not.toContain('Daily Uptime Summary');
    });

    it('should NOT call retentionRepo.save when all policies already exist', async () => {
      const retentionRepo = makeRetentionRepo();
      retentionRepo.find.mockResolvedValue(
        [
          'metrics', 'logs', 'traces', 'exemplars', 'alerts', 'uptime',
          'audit_logs', 'kubernetes_metrics', 'llm_usage_raw',
          'network_map_connection_metrics', 'network_map_traffic',
          'service_map_metrics', 'signal_correlations', 'vm_metrics',
        ].map((dataType) => ({ dataType })),
      );
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      expect(retentionRepo.save).not.toHaveBeenCalled();
    });

    it('should NOT call reportRepo.save when all report definitions already exist', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      reportRepo.find.mockResolvedValue([
        { name: 'Daily Uptime Summary' },
        { name: 'Weekly Observability Report' },
        { name: 'Monthly Executive Report' },
      ]);
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      expect(reportRepo.save).not.toHaveBeenCalled();
    });

    it('should complete without throwing when retentionPolicyRepo.save rejects', async () => {
      const retentionRepo = makeRetentionRepo();
      retentionRepo.save.mockRejectedValue(new Error('DB connection lost'));
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      // Promise.allSettled means rejection is absorbed — handler must not throw
      await expect(handler.handle(makeEvent())).resolves.toBeUndefined();
    });

    it('should complete without throwing when reportDefinitionRepo.save rejects', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      reportRepo.save.mockRejectedValue(new Error('Report table missing'));
      const handler = makeHandler(retentionRepo, reportRepo);

      await expect(handler.handle(makeEvent())).resolves.toBeUndefined();
    });

    it('should still provision report definitions even when retention provisioning fails', async () => {
      const retentionRepo = makeRetentionRepo();
      retentionRepo.save.mockRejectedValue(new Error('Retention error'));
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      expect(reportRepo.save).toHaveBeenCalledTimes(1);
    });

    it('should assign a non-empty id to each created retention policy', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      const savedPolicies: Partial<RetentionPolicyEntity>[] = retentionRepo.save.mock.calls[0][0];
      for (const policy of savedPolicies) {
        expect(policy.id).toBeTruthy();
      }
    });

    it('should set isDefault to true for each created retention policy', async () => {
      const retentionRepo = makeRetentionRepo();
      const reportRepo = makeReportRepo();
      const handler = makeHandler(retentionRepo, reportRepo);

      await handler.handle(makeEvent());

      const savedPolicies: Partial<RetentionPolicyEntity>[] = retentionRepo.save.mock.calls[0][0];
      for (const policy of savedPolicies) {
        expect(policy.isDefault).toBe(true);
      }
    });
  });
});
