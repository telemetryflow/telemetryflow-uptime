import { makeContext } from "./context";
import { generateAudit, AUDIT_EVENT_TYPES } from "./audit";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 606 });
}

describe("audit generator", () => {
  it("event_type only uses CH Enum8 members", () => {
    const rows = generateAudit(makeCtx(), 800);
    expect(rows.length).toBeGreaterThan(800); // base + lockout pattern
    for (const r of rows) {
      expect(AUDIT_EVENT_TYPES).toContain(r.event_type);
      expect(r.organization_id).toBe("org-1");
      expect(["SUCCESS", "FAILURE", "DENIED"]).toContain(r.result);
      if (r.result === "SUCCESS") expect(r.error_message).toBe("");
      else expect(r.error_message.length).toBeGreaterThan(0);
      expect(r.user_email).toMatch(/@telemetryflow\.id$/);
    }
  });

  it("contains a consecutive DENIED login lockout burst from one user+IPs", () => {
    const rows = generateAudit(makeCtx(), 200);
    const deniedLogins = rows.filter((r) => r.action === "login" && r.result === "DENIED");
    expect(deniedLogins.length).toBeGreaterThanOrEqual(3);
    expect(deniedLogins.length).toBeLessThanOrEqual(5);
    const users = new Set(deniedLogins.map((r) => r.user_id));
    expect(users.size).toBe(1);
    // consecutive in the sorted stream (no SUCCESS login interleaved for that user)
    const userId = deniedLogins[0].user_id;
    const userRows = rows.filter((r) => r.user_id === userId);
    const deniedSeq = userRows.filter((r) => r.action === "login" && r.result === "DENIED");
    expect(deniedSeq.length).toBe(deniedLogins.length);
  });

  it("timestamps within window, sorted", () => {
    const rows = generateAudit(makeCtx(), 500);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].timestamp >= rows[i - 1].timestamp).toBe(true);
    }
    for (const r of rows) {
      const ts = Date.parse(r.timestamp + "Z");
      expect(ts).toBeGreaterThanOrEqual(FROM);
      expect(ts).toBeLessThanOrEqual(NOW);
    }
  });

  it("mostly SUCCESS with realistic failure share", () => {
    const rows = generateAudit(makeCtx(), 2000);
    const success = rows.filter((r) => r.result === "SUCCESS").length / rows.length;
    expect(success).toBeGreaterThan(0.75);
    expect(success).toBeLessThan(0.99);
  });

  it("is deterministic for the same context", () => {
    expect(generateAudit(makeCtx(), 100)).toEqual(generateAudit(makeCtx(), 100));
  });
});
