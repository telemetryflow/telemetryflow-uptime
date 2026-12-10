import { RetentionEnforcementService } from "../application/services/RetentionEnforcement.service";

describe("manual retention enforcement", () => {
  it("applies a global policy to the caller's organization only", async () => {
    const policy = { organizationId: null, dataType: "logs", getCutoffDate: () => new Date(0), markEnforced: jest.fn() };
    const repo = { findActivePolicies: jest.fn().mockResolvedValue([policy]), save: jest.fn() };
    const command = jest.fn();
    const ch = { getClient: () => ({ command }), getDatabase: () => "db" };
    const service = new RetentionEnforcementService(repo as never, ch as never, {} as never, {} as never);
    await service.enforceRetention(undefined, "org-a");
    expect(command.mock.calls[0][0].query_params.orgId).toBe("org-a");
  });
});
