import { AlertInstance, AlertInstanceStatus } from "../AlertInstance";
import {
  AlertSeverity,
  AlertPriority,
  AlertPriorityLevel,
  AlertTag,
  AlertTagCategory,
} from "../../value-objects";

const baseParams = {
  alertRuleId: "rule-001",
  organizationId: "org-123",
  severity: AlertSeverity.CRITICAL,
  title: "High CPU",
  description: "CPU usage exceeded threshold",
  currentValue: 95,
  threshold: 80,
  labels: { host: "web-01" },
};

describe("AlertInstance", () => {
  describe("create()", () => {
    it("should create a FIRING instance with a unique ID", () => {
      const instance = AlertInstance.create(baseParams);
      expect(instance.getId()).toBeTruthy();
      expect(instance.getStatus()).toBe(AlertInstanceStatus.FIRING);
      expect(instance.isFiring()).toBe(true);
    });

    it("should generate a deterministic fingerprint from rule ID and labels", () => {
      const i1 = AlertInstance.create(baseParams);
      const i2 = AlertInstance.create(baseParams);
      expect(i1.getFingerprint()).toBe(i2.getFingerprint());
    });

    it("should generate different fingerprints for different labels", () => {
      const i1 = AlertInstance.create({ ...baseParams, labels: { host: "web-01" } });
      const i2 = AlertInstance.create({ ...baseParams, labels: { host: "web-02" } });
      expect(i1.getFingerprint()).not.toBe(i2.getFingerprint());
    });

    it("should set default empty annotations when not provided", () => {
      const instance = AlertInstance.create({ ...baseParams, annotations: undefined });
      expect(instance.getAnnotations()).toEqual({});
    });
  });

  describe("acknowledge()", () => {
    it("should transition from FIRING to ACKNOWLEDGED", () => {
      const instance = AlertInstance.create(baseParams);
      instance.acknowledge("user-abc", "Looking into it");

      expect(instance.getStatus()).toBe(AlertInstanceStatus.ACKNOWLEDGED);
      expect(instance.getAcknowledgedBy()).toBe("user-abc");
      expect(instance.getAcknowledgeComment()).toBe("Looking into it");
      expect(instance.domainEvents).toHaveLength(1);
    });

    it("should not acknowledge when already ACKNOWLEDGED", () => {
      const instance = AlertInstance.create(baseParams);
      instance.acknowledge("user-abc");
      instance.acknowledge("user-xyz"); // second call should be no-op
      expect(instance.getAcknowledgedBy()).toBe("user-abc");
    });
  });

  describe("resolve()", () => {
    it("should resolve a FIRING instance with auto resolution", () => {
      const instance = AlertInstance.create(baseParams);
      instance.resolve("auto");

      expect(instance.isResolved()).toBe(true);
      expect(instance.getResolvedBy()).toBe("system");
      expect(instance.getEndsAt()).toBeDefined();
      expect(instance.domainEvents).toHaveLength(1);
    });

    it("should resolve a FIRING instance with manual resolution", () => {
      const instance = AlertInstance.create(baseParams);
      instance.resolve("manual", "user-abc", "Fixed manually");

      expect(instance.isResolved()).toBe(true);
      expect(instance.getResolvedBy()).toBe("user-abc");
      expect(instance.getResolution()).toBe("Fixed manually");
    });

    it("should be idempotent when already resolved", () => {
      const instance = AlertInstance.create(baseParams);
      instance.resolve("auto");
      const resolvedAt = instance.getResolvedAt();
      instance.resolve("auto"); // second call should be no-op
      expect(instance.getResolvedAt()).toBe(resolvedAt);
    });
  });

  describe("silence() / unsilence()", () => {
    it("should silence an instance until a future date", () => {
      const instance = AlertInstance.create(baseParams);
      const until = new Date(Date.now() + 3_600_000);
      instance.silence(until);

      expect(instance.getStatus()).toBe(AlertInstanceStatus.SILENCED);
      expect(instance.isSilenced()).toBe(true);
      expect(instance.getSilencedUntil()).toBe(until);
    });

    it("should unsilence a silenced instance back to FIRING", () => {
      const instance = AlertInstance.create(baseParams);
      instance.silence(new Date(Date.now() + 3_600_000));
      instance.unsilence();

      expect(instance.getStatus()).toBe(AlertInstanceStatus.FIRING);
      expect(instance.getSilencedUntil()).toBeUndefined();
    });
  });

  describe("escalate()", () => {
    it("should record escalation level in annotations", () => {
      const instance = AlertInstance.create(baseParams);
      instance.escalate(2);
      expect(instance.getAnnotations()["escalation_level"]).toBe("2");
      expect(instance.getAnnotations()["escalated_at"]).toBeDefined();
    });
  });

  describe("updateValue()", () => {
    it("should update the current value", () => {
      const instance = AlertInstance.create(baseParams);
      instance.updateValue(99);
      expect(instance.getCurrentValue()).toBe(99);
    });
  });

  describe("value history", () => {
    it("should seed a single history sample on create()", () => {
      const instance = AlertInstance.create(baseParams);
      const history = instance.getValueHistory();
      expect(history).toHaveLength(1);
      expect(history[0].value).toBe(baseParams.currentValue);
      expect(typeof history[0].ts).toBe("string");
    });

    it("should append on updateValue() and cap at 60 samples", () => {
      const instance = AlertInstance.create(baseParams);
      instance.updateValue(10);
      instance.updateValue(20);
      const afterThree = instance.getValueHistory();
      expect(afterThree).toHaveLength(3);
      expect(afterThree[afterThree.length - 1].value).toBe(20);

      // Push well past the cap; history must never exceed 60 and keep the newest.
      for (let i = 0; i < 100; i++) {
        instance.updateValue(i);
      }
      const capped = instance.getValueHistory();
      expect(capped).toHaveLength(60);
      expect(capped[capped.length - 1].value).toBe(99);
    });
  });

  describe("recordNotificationSent()", () => {
    it("should record a channel ID only once", () => {
      const instance = AlertInstance.create(baseParams);
      instance.recordNotificationSent("ch-001");
      instance.recordNotificationSent("ch-001"); // duplicate
      expect(instance.getNotificationsSent()).toHaveLength(1);
      expect(instance.getNotificationsSent()).toContain("ch-001");
    });
  });

  describe("getDuration()", () => {
    it("should return elapsed ms since start when not resolved", () => {
      const instance = AlertInstance.create(baseParams);
      const duration = instance.getDuration();
      expect(duration).toBeGreaterThanOrEqual(0);
    });
  });

  describe("clearEvents()", () => {
    it("should clear domain events", () => {
      const instance = AlertInstance.create(baseParams);
      instance.acknowledge("user-abc");
      expect(instance.domainEvents).toHaveLength(1);
      instance.clearEvents();
      expect(instance.domainEvents).toHaveLength(0);
    });
  });

  describe("comprehensive metadata + snapshot", () => {
    it("should default priority/policy/impactedResources/tags/query/snapshot when not provided", () => {
      const instance = AlertInstance.create(baseParams);
      expect(instance.getPriority().toString()).toBe("P1");
      expect(instance.getPolicy()).toBeUndefined();
      expect(instance.getImpactedResources()).toEqual([]);
      expect(instance.getTags()).toEqual([]);
      expect(instance.getQuery()).toBeUndefined();
      expect(instance.getSnapshotStatus()).toBeUndefined();
      expect(instance.getSnapshotUrl()).toBeUndefined();
    });

    it("should accept priority/policy/impactedResources/tags/query/caption at creation", () => {
      const instance = AlertInstance.create({
        ...baseParams,
        priority: AlertPriorityLevel.P1,
        caption: "CPU on fire",
        policy: { name: "Page SRE", runbookUrl: "https://rb.example.com" },
        impactedResources: ["web-01", "web-02"],
        tags: [
          { key: "provider", value: "prometheus", category: AlertTagCategory.PROVIDER },
          { key: "env", value: "prod", category: AlertTagCategory.ENVIRONMENT },
        ],
        query: 'avg(cpu_usage) > 80',
        queryLanguage: "promql",
      });
      expect(instance.getPriority().toString()).toBe("P1");
      expect(instance.getCaption()).toBe("CPU on fire");
      expect(instance.getPolicy()?.getName()).toBe("Page SRE");
      expect(instance.getImpactedResources()).toEqual(["web-01", "web-02"]);
      expect(instance.getTags()).toHaveLength(2);
      expect(instance.getQuery()).toBe("avg(cpu_usage) > 80");
      expect(instance.getQueryLanguage()).toBe("promql");
    });

    it("should reject an invalid policy at creation", () => {
      expect(() =>
        AlertInstance.create({
          ...baseParams,
          policy: { name: "", runbookUrl: "bad" },
        }),
      ).toThrow();
    });

    describe("snapshot lifecycle", () => {
    it("should record a generated snapshot via recordSnapshot()", () => {
      const instance = AlertInstance.create(baseParams);
      const generatedAt = new Date();
      instance.recordSnapshot("https://cdn.example.com/snap/x.svg", generatedAt);
      expect(instance.getSnapshotUrl()).toBe("https://cdn.example.com/snap/x.svg");
      expect(instance.getSnapshotStatus()).toBe("present");
      expect(instance.getSnapshotGeneratedAt()).toEqual(generatedAt);
    });

    it("should mark a snapshot as cleaned via markSnapshotCleaned()", () => {
      const instance = AlertInstance.create(baseParams);
      instance.recordSnapshot("https://cdn.example.com/snap/x.svg");
      instance.markSnapshotCleaned();
      expect(instance.getSnapshotStatus()).toBe("cleaned");
      expect(instance.getSnapshotUrl()).toBe("https://cdn.example.com/snap/x.svg");
    });

    it("should mark a snapshot as failed via markSnapshotFailed()", () => {
      const instance = AlertInstance.create(baseParams);
      instance.markSnapshotFailed();
      expect(instance.getSnapshotStatus()).toBe("failed");
    });

    it("should persist the renderer input as snapshotMetadata via recordSnapshot()", () => {
      const instance = AlertInstance.create(baseParams);
      const meta = {
        title: "High CPU",
        severity: "critical",
        currentValue: 95,
        threshold: 80,
        series: [40, 70, 95],
        firedAt: "2026-08-08T00:00:00.000Z",
      };
      instance.recordSnapshot("https://cdn.example.com/snap/x.svg", new Date(), meta);
      expect(instance.getSnapshotMetadata()).toEqual(meta);
    });

    it("should SURVIVE cleanup with metadata intact so the image can be reproduced", () => {
      const instance = AlertInstance.create(baseParams);
      const meta = { title: "High CPU", severity: "critical", series: [1, 2, 3] };
      instance.recordSnapshot("https://cdn.example.com/snap/x.svg", new Date(), meta);
      // Retention sweeper runs:
      instance.markSnapshotCleaned();
      // File is gone (status cleaned) but the metadata to reproduce it survives.
      expect(instance.getSnapshotStatus()).toBe("cleaned");
      expect(instance.getSnapshotMetadata()).toEqual(meta);
    });

    it("should return a deep clone from getSnapshotMetadata() so callers cannot mutate stored state", () => {
      const instance = AlertInstance.create(baseParams);
      const meta = { title: "X", series: [1, 2] } as Record<string, unknown>;
      instance.recordSnapshot("u", new Date(), meta);
      const retrieved = instance.getSnapshotMetadata()!;
      (retrieved as { series: number[] }).series.push(99);
      expect((instance.getSnapshotMetadata() as { series: number[] }).series).toEqual([1, 2]);
    });
    });

    it("should serialize comprehensive metadata via getComprehensiveMetadata()", () => {
      const instance = AlertInstance.create({
        ...baseParams,
        priority: AlertPriorityLevel.P2,
        caption: "cap",
        policy: { name: "Pol" },
        impactedResources: ["h1"],
        tags: [{ key: "env", value: "prod", category: AlertTagCategory.ENVIRONMENT }],
        query: "q",
        queryLanguage: "tfql",
      });
      const meta = instance.getComprehensiveMetadata();
      expect(meta.priority).toBe("P2");
      expect(meta.severity).toBe(AlertSeverity.CRITICAL);
      expect(meta.caption).toBe("cap");
      expect(meta.policy?.name).toBe("Pol");
      expect(meta.impactedResources).toEqual(["h1"]);
      expect(meta.tags).toHaveLength(1);
      expect(meta.query).toBe("q");
    });
  });
});
