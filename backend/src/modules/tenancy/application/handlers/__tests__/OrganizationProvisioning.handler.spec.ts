import { OrganizationProvisioningHandler } from "../OrganizationProvisioning.handler";
import { OrganizationCreatedEvent } from "../../../domain/events/OrganizationCreated.event";

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeEvent(
  organizationId = "org-test-uuid",
  name = "Test Org",
  code = "test",
  regionId = "region-uuid",
): OrganizationCreatedEvent {
  return new OrganizationCreatedEvent(organizationId, name, code, regionId);
}

function makeRetentionRepo(existing: { dataType: string }[] = []) {
  return {
    find: jest.fn().mockResolvedValue(existing),
    create: jest.fn().mockImplementation((dto: Record<string, unknown>) => dto),
    save: jest.fn().mockResolvedValue(undefined),
  };
}

function makeReportRepo(existing: { name: string }[] = []) {
  return {
    find: jest.fn().mockResolvedValue(existing),
    create: jest.fn().mockImplementation((dto: Record<string, unknown>) => dto),
    save: jest.fn().mockResolvedValue(undefined),
  };
}

function makeHandler(
  retentionRepo = makeRetentionRepo(),
  reportRepo = makeReportRepo(),
): OrganizationProvisioningHandler {
  return new OrganizationProvisioningHandler(retentionRepo as any, reportRepo as any);
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("OrganizationProvisioningHandler", () => {
  describe("handle() — full provisioning (no pre-existing records)", () => {
    it("should provision all 14 default retention policies for a new organization", async () => {
      // Arrange
      const retentionRepo = makeRetentionRepo([]);
      const reportRepo = makeReportRepo([]);
      const handler = makeHandler(retentionRepo, reportRepo);

      // Act
      await handler.handle(makeEvent());

      // Assert
      expect(retentionRepo.save).toHaveBeenCalledTimes(1);
      const savedPolicies: unknown[] = retentionRepo.save.mock.calls[0][0];
      expect(savedPolicies).toHaveLength(14);
    });

    it("should provision all 3 default report definitions for a new organization", async () => {
      // Arrange
      const retentionRepo = makeRetentionRepo([]);
      const reportRepo = makeReportRepo([]);
      const handler = makeHandler(retentionRepo, reportRepo);

      // Act
      await handler.handle(makeEvent());

      // Assert
      expect(reportRepo.save).toHaveBeenCalledTimes(1);
      const savedReports: unknown[] = reportRepo.save.mock.calls[0][0];
      expect(savedReports).toHaveLength(3);
    });

    it("should tag every provisioned retention policy with the organization id", async () => {
      // Arrange
      const orgId = "org-specific-uuid";
      const retentionRepo = makeRetentionRepo([]);
      const handler = makeHandler(retentionRepo);

      // Act
      await handler.handle(makeEvent(orgId));

      // Assert — every create() call received organizationId
      const calls: Array<[Record<string, unknown>]> = retentionRepo.create.mock.calls;
      calls.forEach(([dto]) => {
        expect(dto.organizationId).toBe(orgId);
      });
    });

    it("should tag every provisioned report definition with the organization id", async () => {
      // Arrange
      const orgId = "org-specific-uuid";
      const reportRepo = makeReportRepo([]);
      const handler = makeHandler(makeRetentionRepo([]), reportRepo);

      // Act
      await handler.handle(makeEvent(orgId));

      // Assert
      const calls: Array<[Record<string, unknown>]> = reportRepo.create.mock.calls;
      calls.forEach(([dto]) => {
        expect(dto.organizationId).toBe(orgId);
      });
    });
  });

  describe("handle() — idempotency (records already exist)", () => {
    it("should skip creating retention policies that already exist by dataType", async () => {
      // Arrange — all 14 types already present
      const existingTypes = [
        "metrics", "logs", "traces", "exemplars", "alerts", "uptime",
        "audit_logs", "kubernetes_metrics", "llm_usage_raw",
        "network_map_connection_metrics", "network_map_traffic",
        "service_map_metrics", "signal_correlations", "vm_metrics",
      ].map((dataType) => ({ dataType }));
      const retentionRepo = makeRetentionRepo(existingTypes);
      const handler = makeHandler(retentionRepo);

      // Act
      await handler.handle(makeEvent());

      // Assert — save() should NOT be called when nothing new to create
      expect(retentionRepo.save).not.toHaveBeenCalled();
    });

    it("should skip creating report definitions that already exist by name", async () => {
      // Arrange — all 3 default reports already present
      const existingReports = [
        { name: "Daily Uptime Summary" },
        { name: "Weekly Observability Report" },
        { name: "Monthly Executive Report" },
      ];
      const reportRepo = makeReportRepo(existingReports);
      const handler = makeHandler(makeRetentionRepo([]), reportRepo);

      // Act
      await handler.handle(makeEvent());

      // Assert
      expect(reportRepo.save).not.toHaveBeenCalled();
    });

    it("should create only the missing retention policies when some already exist", async () => {
      // Arrange — only 'metrics' exists; 13 should be created
      const retentionRepo = makeRetentionRepo([{ dataType: "metrics" }]);
      const handler = makeHandler(retentionRepo);

      // Act
      await handler.handle(makeEvent());

      // Assert
      const savedPolicies: unknown[] = retentionRepo.save.mock.calls[0][0];
      expect(savedPolicies).toHaveLength(13);
    });
  });

  describe("handle() — error resilience", () => {
    it("should still provision reports when retention policy provisioning fails", async () => {
      // Arrange
      const retentionRepo = {
        find: jest.fn().mockRejectedValue(new Error("DB connection lost")),
        create: jest.fn(),
        save: jest.fn(),
      };
      const reportRepo = makeReportRepo([]);
      const handler = makeHandler(retentionRepo as any, reportRepo);

      // Act — should not throw even though retention fails
      await expect(handler.handle(makeEvent())).resolves.toBeUndefined();

      // Assert — reports were still provisioned via Promise.allSettled
      expect(reportRepo.save).toHaveBeenCalledTimes(1);
    });

    it("should still provision retention policies when report definition provisioning fails", async () => {
      // Arrange
      const retentionRepo = makeRetentionRepo([]);
      const reportRepo = {
        find: jest.fn().mockRejectedValue(new Error("Timeout")),
        create: jest.fn(),
        save: jest.fn(),
      };
      const handler = makeHandler(retentionRepo, reportRepo as any);

      // Act
      await expect(handler.handle(makeEvent())).resolves.toBeUndefined();

      // Assert
      expect(retentionRepo.save).toHaveBeenCalledTimes(1);
    });

    it("should not throw even when both sub-provisioning steps fail", async () => {
      // Arrange
      const retentionRepo = {
        find: jest.fn().mockRejectedValue(new Error("retention error")),
        create: jest.fn(),
        save: jest.fn(),
      };
      const reportRepo = {
        find: jest.fn().mockRejectedValue(new Error("report error")),
        create: jest.fn(),
        save: jest.fn(),
      };
      const handler = makeHandler(retentionRepo as any, reportRepo as any);

      // Act + Assert — Promise.allSettled keeps handler alive
      await expect(handler.handle(makeEvent())).resolves.toBeUndefined();
    });
  });
});
