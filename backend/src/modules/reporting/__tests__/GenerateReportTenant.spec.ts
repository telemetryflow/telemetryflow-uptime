import { NotFoundException } from "@nestjs/common";
import { GenerateReportHandler } from "../application/handlers/GenerateReport.handler";

describe("report generation tenant scope", () => {
  it("refuses another organization's definition", async () => {
    const definitions = { findById: jest.fn().mockResolvedValue({ getOrganizationId: () => "org-b" }) };
    const executions = { save: jest.fn() };
    const engine = { generateReport: jest.fn() };
    const handler = new GenerateReportHandler(definitions as never, executions as never, engine as never, {} as never);
    await expect(handler.execute({ reportDefinitionId: "d", organizationId: "org-a" } as never)).rejects.toThrow(NotFoundException);
    expect(executions.save).not.toHaveBeenCalled();
    expect(engine.generateReport).not.toHaveBeenCalled();
  });
});
