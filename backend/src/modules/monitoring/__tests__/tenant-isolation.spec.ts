/**
 * Zero-trust regressions: cross-tenant access, tenant-controlled outbound
 * targets and read permissions guarding side-effecting routes.
 */
import { BadRequestException, NotFoundException } from "@nestjs/common";

import { PublicStatusPageController, StatusPageController } from "../status-page/presentation/controllers/StatusPage.controller";
import { SubscriberRepository } from "../status-page/infrastructure/persistence/SubscriberRepository";
import { VerifyCustomDomainHandler } from "../status-page/application/handlers/VerifyCustomDomain.handler";
import { MonitorController } from "../uptime/presentation/controllers/Monitor.controller";

jest.mock("dns/promises", () => ({
  lookup: jest.fn(async (host: string) => {
    const table: Record<string, string> = {
      "imds.evil.example": "169.254.169.254",
      "loop.evil.example": "127.0.0.1",
      "db.example.com": "203.0.113.10",
    };
    if (!table[host]) throw new Error("ENOTFOUND");
    return [{ address: table[host], family: 4 }];
  }),
  resolveSrv: jest.fn(async () => [{ name: "imds.evil.example", port: 27017 }]),
  resolveTxt: jest.fn(async (name: string) =>
    name === "_telemetryflow-verify.owned.example.com" ? [["tok-", "123"]] : [],
  ),
}));

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const MONITOR = "33333333-3333-4333-8333-333333333333";

const permissionsOf = (handler: unknown): string[] =>
  Reflect.getMetadata("permissions", handler as object) ?? [];

describe("public status page subscription tokens", () => {
  const repo = {
    findByConfirmationToken: jest.fn().mockResolvedValue({ id: "victim", confirm: jest.fn() }),
    findByUnsubscribeToken: jest.fn().mockResolvedValue({ id: "victim" }),
    save: jest.fn(),
    delete: jest.fn(),
  };
  const controller = new PublicStatusPageController({} as any, repo as any);

  beforeEach(() => jest.clearAllMocks());

  it.each([undefined, "", ["a", "b"]])("rejects token %p without touching the repository", async (token) => {
    await expect(controller.unsubscribe(token as any)).rejects.toThrow(BadRequestException);
    await expect(controller.confirmSubscription(token as any)).rejects.toThrow(BadRequestException);
    expect(repo.findByUnsubscribeToken).not.toHaveBeenCalled();
    expect(repo.findByConfirmationToken).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it("repository never queries with an empty token", async () => {
    const orm = { findOne: jest.fn().mockResolvedValue({ id: "victim" }) };
    const subscribers = new SubscriberRepository(orm as any);
    await expect(subscribers.findByUnsubscribeToken(undefined as any)).resolves.toBeNull();
    await expect(subscribers.findByConfirmationToken("")).resolves.toBeNull();
    expect(orm.findOne).not.toHaveBeenCalled();
  });

  it("registers the token routes before the :slug catch-all", () => {
    const order = Object.getOwnPropertyNames(PublicStatusPageController.prototype);
    const slug = order.indexOf("getPublicStatusPage");
    expect(order.indexOf("confirmSubscription")).toBeLessThan(slug);
    expect(order.indexOf("unsubscribe")).toBeLessThan(slug);
  });

  it("does not select share or domain-verification tokens for anonymous readers", async () => {
    const selected: string[] = [];
    const qb: any = {};
    for (const m of ["addSelect", "from", "where", "andWhere", "orderBy", "limit"]) qb[m] = () => qb;
    qb.select = (cols: string[]) => (selected.push(...cols), qb);
    qb.getRawOne = async () => ({ id: "p" });
    qb.getRawMany = async () => [];
    await new PublicStatusPageController({ createQueryBuilder: () => qb } as any, repo as any).getPublicStatusPage("s");
    expect(selected.join(",")).not.toMatch(/public_token|verification_token/);
  });
});

describe("status page monitor references", () => {
  const commandBus = { execute: jest.fn() };
  const dataSource = { query: jest.fn().mockResolvedValue([]) };
  const controller = new StatusPageController(commandBus as any, {} as any, {} as any, dataSource as any);
  const req = { user: { organizationId: ORG_A, sub: "u" } };

  beforeEach(() => jest.clearAllMocks());

  it("refuses monitors the caller's organization does not own", async () => {
    const monitors = [{ monitorId: MONITOR }];
    await expect(controller.createStatusPage(req, { monitors } as any)).rejects.toThrow(NotFoundException);
    await expect(controller.updateStatusPage(req, "p", { monitors } as any)).rejects.toThrow(NotFoundException);
    await expect(controller.addMonitor(req, "p", { monitor_id: MONITOR } as any)).rejects.toThrow(NotFoundException);
    await expect(controller.updateMonitor(req, "p", MONITOR, {})).rejects.toThrow(NotFoundException);
    await expect(
      controller.createIncident(req, "p", { affectedMonitorIds: [MONITOR] } as any),
    ).rejects.toThrow(NotFoundException);
    expect(commandBus.execute).not.toHaveBeenCalled();
    expect(dataSource.query).toHaveBeenCalledWith(expect.stringContaining("organization_id"), [ORG_A, [MONITOR]]);
  });
});

describe("custom domain verification", () => {
  const page = (domain: string) => ({
    organizationId: ORG_A,
    customDomain: { domain, verificationToken: "tok-123" },
    verifyCustomDomain: jest.fn(),
  });

  it("requires the DNS TXT record", async () => {
    const p = page("victim.example.com");
    const repo = { findById: jest.fn().mockResolvedValue(p), save: jest.fn() };
    await expect(
      new VerifyCustomDomainHandler(repo as any).execute({ statusPageId: "p", organizationId: ORG_A } as any),
    ).rejects.toThrow(BadRequestException);
    expect(p.verifyCustomDomain).not.toHaveBeenCalled();
  });

  it("verifies when the record carries the token", async () => {
    const p = page("owned.example.com");
    const repo = { findById: jest.fn().mockResolvedValue(p), save: jest.fn() };
    await new VerifyCustomDomainHandler(repo as any).execute({ statusPageId: "p", organizationId: ORG_A } as any);
    expect(p.verifyCustomDomain).toHaveBeenCalled();
  });
});

describe("permissions on side-effecting routes", () => {
  it("requires write to test an uptime monitor", () => {
    expect(permissionsOf(MonitorController.prototype.testMonitor)).toEqual(["monitoring:uptime:write"]);
  });
});
