import { GUARDS_METADATA } from "@nestjs/common/constants";
import { AuditController } from "../presentation/controllers/Audit.controller";
import { AuditService } from "../audit.service";
import { PermissionsGuard } from "../../auth/guards/permissions.guard";
import { PERMISSIONS_KEY } from "../../auth/decorators/permissions.decorator";

describe("audit access control", () => {
  const service = { query: jest.fn().mockResolvedValue([]), countFiltered: jest.fn().mockResolvedValue({ count: 0 }), export: jest.fn().mockResolvedValue([]) };
  const controller = new AuditController(service as never);
  const res = { setHeader: jest.fn(), send: jest.fn(), json: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  it("requires audit:read", () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, AuditController)).toContain(PermissionsGuard);
    expect(Reflect.getMetadata(PERMISSIONS_KEY, AuditController)).toEqual(["audit:read"]);
  });

  it("rejects a caller with no organization", async () => {
    await expect(controller.listLogs({ user: {} }, {} as never)).rejects.toThrow("no organization scope");
    expect(service.query).not.toHaveBeenCalled();
  });

  it("hides org-less rows from tenant roles and shows them to platform roles", async () => {
    await controller.listLogs({ user: { organizationId: "a", roles: ["Administrator"] } }, {} as never);
    expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ includeSystemRows: false }));
    await controller.listLogs({ user: { organizationId: "a", roles: ["Super Administrator"] } }, {} as never);
    expect(service.query).toHaveBeenLastCalledWith(expect.objectContaining({ includeSystemRows: true }));
  });

  it("excludes org-less rows from the SQL filter unless asked", () => {
    const s = new AuditService({} as never, {} as never) as unknown as { buildFilterClause(o: object): { where: string } };
    expect(s.buildFilterClause({ organizationId: "a" }).where).not.toContain("organization_id = ''");
    expect(s.buildFilterClause({ organizationId: "a", includeSystemRows: true }).where).toContain("organization_id = ''");
  });

  it("neutralises spreadsheet formulas in CSV export", async () => {
    service.export.mockResolvedValue([{ user_email: "=HYPERLINK(1)", action: "a\nb" }]);
    await controller.exportLogs({ user: { organizationId: "a" } }, { format: "csv" } as never, res as never);
    const csv = res.send.mock.calls[0][0] as string;
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(csv).toContain('"a\nb"');
  });
});
