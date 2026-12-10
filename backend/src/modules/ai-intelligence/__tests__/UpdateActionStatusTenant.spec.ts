import { NotFoundException } from "@nestjs/common";
import { UpdateActionStatusHandler } from "../corrective-maintenance/application/commands/UpdateActionStatus.handler";

describe("remediation action tenant scope", () => {
  const action = { planId: "plan-b", updateStatus: jest.fn() };
  const actions = { findById: jest.fn().mockResolvedValue(action), update: jest.fn() };

  it("refuses a plan outside the caller's organization", async () => {
    const plans = { findById: jest.fn().mockResolvedValue(null) };
    const handler = new UpdateActionStatusHandler(actions as never, plans as never);
    await expect(handler.execute({ planId: "plan-b", actionId: "x", organizationId: "a" } as never)).rejects.toThrow(NotFoundException);
    expect(plans.findById).toHaveBeenCalledWith("plan-b", "a");
    expect(actions.update).not.toHaveBeenCalled();
  });

  it("refuses an action that belongs to a different plan", async () => {
    const plans = { findById: jest.fn().mockResolvedValue({ id: "mine" }) };
    const handler = new UpdateActionStatusHandler(actions as never, plans as never);
    await expect(handler.execute({ planId: "mine", actionId: "x", organizationId: "a" } as never)).rejects.toThrow(NotFoundException);
    expect(actions.update).not.toHaveBeenCalled();
  });
});
