/**
 * Contract tests for IAlertInstanceRepository.
 */

import { IAlertInstanceRepository } from "../IAlertInstanceRepository";
import { AlertInstance, AlertInstanceStatus } from "../../aggregates/AlertInstance";
import { AlertSeverity } from "../../value-objects";

function buildMockRepo(): jest.Mocked<IAlertInstanceRepository> {
  return {
    findById: jest.fn(),
    findByFingerprint: jest.fn(),
    findSiblingsByFingerprint: jest.fn(),
    findActiveByAlertRule: jest.fn(),
    findByOrganization: jest.fn(),
    findActiveByOrganization: jest.fn(),
    findByOrganizationAndDateRange: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    countByStatus: jest.fn(),
    findSnapshotsOlderThan: jest.fn(),
  } as jest.Mocked<IAlertInstanceRepository>;
}

function makeInstance(): AlertInstance {
  return AlertInstance.create({
    alertRuleId: "rule-001",
    organizationId: "org-001",
    severity: AlertSeverity.CRITICAL,
    title: "High CPU",
    description: "CPU over threshold",
    currentValue: 95,
    threshold: 80,
    labels: { host: "web-01" },
  });
}

describe("IAlertInstanceRepository contract", () => {
  let repo: jest.Mocked<IAlertInstanceRepository>;

  beforeEach(() => {
    repo = buildMockRepo();
  });

  describe("findById()", () => {
    it("should return the alert instance when found", async () => {
      const instance = makeInstance();
      repo.findById.mockResolvedValue(instance);

      const result = await repo.findById(instance.getId());
      expect(result).toBe(instance);
    });

    it("should return null when instance does not exist", async () => {
      repo.findById.mockResolvedValue(null);
      const result = await repo.findById("unknown-id");
      expect(result).toBeNull();
    });
  });

  describe("findByFingerprint()", () => {
    it("should find an instance by its fingerprint", async () => {
      const instance = makeInstance();
      repo.findByFingerprint.mockResolvedValue(instance);

      const result = await repo.findByFingerprint(instance.getFingerprint());
      expect(result?.getFingerprint()).toBe(instance.getFingerprint());
    });
  });

  describe("findActiveByAlertRule()", () => {
    it("should return firing instances for a given rule", async () => {
      const instance = makeInstance();
      repo.findActiveByAlertRule.mockResolvedValue([instance]);

      const result = await repo.findActiveByAlertRule("rule-001");
      expect(result).toHaveLength(1);
      expect(result[0].isFiring()).toBe(true);
    });
  });

  describe("findByOrganization()", () => {
    it("should return paginated instances with total count", async () => {
      const instance = makeInstance();
      repo.findByOrganization.mockResolvedValue({ items: [instance], total: 1 });

      const result = await repo.findByOrganization("org-001", {
        page: 1,
        pageSize: 20,
      });
      expect(result.total).toBe(1);
      expect(result.items).toHaveLength(1);
    });
  });

  describe("save()", () => {
    it("should persist the alert instance", async () => {
      repo.save.mockResolvedValue(undefined);
      const instance = makeInstance();
      await repo.save(instance);
      expect(repo.save).toHaveBeenCalledWith(instance);
    });
  });

  describe("delete()", () => {
    it("should delete by ID", async () => {
      repo.delete.mockResolvedValue(undefined);
      await repo.delete("instance-001");
      expect(repo.delete).toHaveBeenCalledWith("instance-001");
    });
  });

  describe("countByStatus()", () => {
    it("should return counts keyed by status", async () => {
      const counts = {
        [AlertInstanceStatus.FIRING]: 3,
        [AlertInstanceStatus.ACKNOWLEDGED]: 1,
        [AlertInstanceStatus.RESOLVED]: 10,
        [AlertInstanceStatus.SILENCED]: 0,
      };
      repo.countByStatus.mockResolvedValue(counts);

      const result = await repo.countByStatus("org-001");
      expect(result[AlertInstanceStatus.FIRING]).toBe(3);
    });
  });

  describe("findSnapshotsOlderThan()", () => {
    it("should return instances with stale snapshot artifacts", async () => {
      const instance = makeInstance();
      repo.findSnapshotsOlderThan.mockResolvedValue([instance]);

      const cutoff = new Date("2026-01-01T00:00:00Z");
      const result = await repo.findSnapshotsOlderThan(cutoff);
      expect(result).toHaveLength(1);
      expect(repo.findSnapshotsOlderThan).toHaveBeenCalledWith(cutoff);
    });
  });
});
