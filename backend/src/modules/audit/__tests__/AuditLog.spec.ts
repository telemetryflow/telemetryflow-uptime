import { AuditLog } from "../domain/aggregates/AuditLog";

describe("AuditLog", () => {
  const ORG_ID = "org-123";
  const USER_ID = "user-456";
  const ACTION = "users:create";
  const RESOURCE = "users";
  const RESOURCE_ID = "user-789";

  describe("create", () => {
    it("generates a unique id", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      expect(log.id).toBeDefined();
      expect(log.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
      );
    });

    it("assigns provided fields correctly", () => {
      const metadata = { role: "admin" };
      const ip = "192.168.1.1";

      const log = AuditLog.create(
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        metadata,
        ip,
      );

      expect(log.organizationId).toBe(ORG_ID);
      expect(log.userId).toBe(USER_ID);
      expect(log.action).toBe(ACTION);
      expect(log.resource).toBe(RESOURCE);
      expect(log.resourceId).toBe(RESOURCE_ID);
      expect(log.metadata).toEqual(metadata);
      expect(log.ipAddress).toBe(ip);
    });

    it("sets timestamp close to now", () => {
      const before = Date.now();
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      const after = Date.now();

      expect(log.timestamp.getTime()).toBeGreaterThanOrEqual(before);
      expect(log.timestamp.getTime()).toBeLessThanOrEqual(after);
    });

    it("defaults metadata to empty object when not provided", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      expect(log.metadata).toEqual({});
    });

    it("defaults ipAddress to empty string when not provided", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      expect(log.ipAddress).toBe("");
    });

    it("creates two logs with distinct ids", () => {
      const a = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      const b = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      expect(a.id).not.toBe(b.id);
    });
  });

  describe("reconstitute", () => {
    it("restores all fields exactly without generating new id", () => {
      const id = "fixed-id-000";
      const timestamp = new Date("2026-01-01T00:00:00.000Z");
      const metadata = { key: "value" };

      const log = AuditLog.reconstitute(
        id,
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        metadata,
        "10.0.0.1",
        timestamp,
      );

      expect(log.id).toBe(id);
      expect(log.organizationId).toBe(ORG_ID);
      expect(log.userId).toBe(USER_ID);
      expect(log.action).toBe(ACTION);
      expect(log.resource).toBe(RESOURCE);
      expect(log.resourceId).toBe(RESOURCE_ID);
      expect(log.metadata).toEqual(metadata);
      expect(log.ipAddress).toBe("10.0.0.1");
      expect(log.timestamp).toEqual(timestamp);
    });

    it("does not publish domain events on reconstitute", () => {
      const log = AuditLog.reconstitute(
        "id-1",
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        {},
        "",
        new Date(),
      );
      expect(log.getUncommittedEvents()).toHaveLength(0);
    });
  });

  describe("getters", () => {
    it("returns metadata as a stable reference", () => {
      const metadata = { detail: "test" };
      const log = AuditLog.create(
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        metadata,
      );
      expect(log.metadata).toBe(metadata);
    });
  });
});
