import { AuditLog } from "../AuditLog";

const ORG_ID = "org-abc-123";
const USER_ID = "user-xyz-456";
const ACTION = "users:create";
const RESOURCE = "users";
const RESOURCE_ID = "res-789";
const METADATA = { before: null, after: { name: "Alice" } };
const IP = "192.168.1.10";
const FIXED_DATE = new Date("2026-06-01T12:00:00.000Z");
const FIXED_ID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

describe("AuditLog", () => {
  describe("create()", () => {
    it("should generate a UUID id and set timestamp to approximately now", () => {
      const before = Date.now();
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      const after = Date.now();

      expect(log.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
      );
      expect(log.timestamp.getTime()).toBeGreaterThanOrEqual(before);
      expect(log.timestamp.getTime()).toBeLessThanOrEqual(after);
    });

    it("should store all provided fields", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID, METADATA, IP);

      expect(log.organizationId).toBe(ORG_ID);
      expect(log.userId).toBe(USER_ID);
      expect(log.action).toBe(ACTION);
      expect(log.resource).toBe(RESOURCE);
      expect(log.resourceId).toBe(RESOURCE_ID);
      expect(log.metadata).toEqual(METADATA);
      expect(log.ipAddress).toBe(IP);
    });

    it("should default metadata to empty object when not provided", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);

      expect(log.metadata).toEqual({});
    });

    it("should default ipAddress to empty string when not provided", () => {
      const log = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);

      expect(log.ipAddress).toBe("");
    });

    it("should produce unique ids across separate calls", () => {
      const log1 = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);
      const log2 = AuditLog.create(ORG_ID, USER_ID, ACTION, RESOURCE, RESOURCE_ID);

      expect(log1.id).not.toBe(log2.id);
    });
  });

  describe("reconstitute()", () => {
    it("should restore all fields exactly as provided, including id and timestamp", () => {
      const log = AuditLog.reconstitute(
        FIXED_ID,
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        METADATA,
        IP,
        FIXED_DATE,
      );

      expect(log.id).toBe(FIXED_ID);
      expect(log.organizationId).toBe(ORG_ID);
      expect(log.userId).toBe(USER_ID);
      expect(log.action).toBe(ACTION);
      expect(log.resource).toBe(RESOURCE);
      expect(log.resourceId).toBe(RESOURCE_ID);
      expect(log.metadata).toEqual(METADATA);
      expect(log.ipAddress).toBe(IP);
      expect(log.timestamp).toBe(FIXED_DATE);
    });

    it("should accept empty metadata and empty ipAddress", () => {
      const log = AuditLog.reconstitute(
        FIXED_ID,
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        {},
        "",
        FIXED_DATE,
      );

      expect(log.metadata).toEqual({});
      expect(log.ipAddress).toBe("");
    });

    it("should not generate a new id (unlike create)", () => {
      const log = AuditLog.reconstitute(
        FIXED_ID,
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        {},
        "",
        FIXED_DATE,
      );

      expect(log.id).toBe(FIXED_ID);
    });
  });

  describe("getters", () => {
    it("should expose all fields via getters and be immutable (no setters)", () => {
      const log = AuditLog.reconstitute(
        FIXED_ID,
        ORG_ID,
        USER_ID,
        ACTION,
        RESOURCE,
        RESOURCE_ID,
        METADATA,
        IP,
        FIXED_DATE,
      );

      expect(log.id).toBe(FIXED_ID);
      expect(log.organizationId).toBe(ORG_ID);
      expect(log.userId).toBe(USER_ID);
      expect(log.action).toBe(ACTION);
      expect(log.resource).toBe(RESOURCE);
      expect(log.resourceId).toBe(RESOURCE_ID);
      expect(log.metadata).toEqual(METADATA);
      expect(log.ipAddress).toBe(IP);
      expect(log.timestamp).toBe(FIXED_DATE);

      // Setters must not exist on the instance
      expect(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(log), "id")?.set).toBeUndefined();
      expect(Object.getOwnPropertyDescriptor(Object.getPrototypeOf(log), "action")?.set).toBeUndefined();
    });
  });
});
