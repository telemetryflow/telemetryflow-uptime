/**
 * Zero-trust regressions: cross-tenant access, tenant-controlled outbound
 * targets and read permissions guarding side-effecting routes.
 */
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";

import { PublicStatusPageController, StatusPageController } from "../status-page/presentation/controllers/StatusPage.controller";
import { SubscriberRepository } from "../status-page/infrastructure/persistence/SubscriberRepository";
import { VerifyCustomDomainHandler } from "../status-page/application/handlers/VerifyCustomDomain.handler";
import { RecordHeartbeatHandler } from "../agent/application/handlers/RecordHeartbeat.handler";
import { UpdateTsdbInstanceHandler } from "../database/db-timescaledb/application/handlers/UpdateTsdbInstance.handler";
import { SyncTsdbMetricsHandler } from "../database/db-timescaledb/application/handlers/SyncTsdbMetrics.handler";
import { UpdateMonitoringRuleHandler } from "../network/net-inventory/application/handlers/UpdateMonitoringRule.handler";
import { DeleteMonitoringRuleHandler } from "../network/net-inventory/application/handlers/DeleteMonitoringRule.handler";
import {
  TestReachabilityHandler,
  TestReachabilityAdHocHandler,
} from "../network/net-inventory/application/handlers/TestReachability.handler";
import { NetInventoryController } from "../network/net-inventory/presentation/controllers/NetInventory.controller";
import { normalizeAgentEndpoint } from "../kubernetes/application/utils/agentEndpoint";
import { KubernetesStateController } from "../kubernetes/presentation/controllers/KubernetesState.controller";
import { ConnectionTesterService } from "../database/db-inventory/application/services/ConnectionTester.service";
import { IngestAgentMetricsHandler } from "../database/db-aws-rds-mysql/application/handlers";
import { IngestAuroraMetricsHandler } from "../database/db-aws-rds-aurora/application/handlers/ingest-aurora-metrics.handler";
import { TriggerIntegrityCheckHandler } from "../database/db-sqlite3/application/handlers/TriggerIntegrityCheck.handler";
import { MonitorController } from "../uptime/presentation/controllers/Monitor.controller";
import { AwsRdsPostgresqlMonitoringController } from "../database/db-aws-rds-postgresql/presentation/controllers/AwsRdsPostgresqlMonitoring.controller";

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

describe("agent heartbeat", () => {
  it.each([ORG_A, undefined])("cannot update another organization's agent (caller org %p)", async (org) => {
    const agentRepo = {
      findById: jest.fn().mockResolvedValue({ getOrganizationId: () => ORG_B }),
      save: jest.fn(),
    };
    const health = { save: jest.fn() };
    const handler = new RecordHeartbeatHandler(agentRepo as any, health as any, { publish: jest.fn() } as any);
    await expect(
      handler.execute({ agentId: MONITOR, organizationId: org } as any),
    ).rejects.toThrow(NotFoundException);
    expect(agentRepo.save).not.toHaveBeenCalled();
  });
});

describe("instance ownership", () => {
  const foreign = () => ({ findById: jest.fn().mockResolvedValue(null), update: jest.fn(), updateLastSeen: jest.fn() });

  it("TimescaleDB update", async () => {
    const repo = foreign();
    await expect(
      new UpdateTsdbInstanceHandler(repo as any).execute({ id: "i", organizationId: ORG_A, host: "x" } as any),
    ).rejects.toThrow(NotFoundException);
    expect(repo.findById).toHaveBeenCalledWith("i", ORG_A);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("TimescaleDB metric sync", async () => {
    const repo = foreign();
    const metrics = { insertMetrics: jest.fn() };
    await expect(
      new SyncTsdbMetricsHandler(metrics as any, repo as any).execute({ instanceId: "i", organizationId: ORG_A, metrics: [] } as any),
    ).rejects.toThrow(NotFoundException);
    expect(metrics.insertMetrics).not.toHaveBeenCalled();
    expect(repo.updateLastSeen).not.toHaveBeenCalled();
  });

  it("RDS MySQL agent ingest", async () => {
    const repo = foreign();
    const ch = { insertMetrics: jest.fn(), insertQueryDigests: jest.fn() };
    await expect(
      new (IngestAgentMetricsHandler as any)(ch, repo).execute({
        instanceId: "i",
        organizationId: ORG_A,
        payload: { globalStatus: { a: 1 } },
      }),
    ).rejects.toThrow(NotFoundException);
    expect(ch.insertMetrics).not.toHaveBeenCalled();
  });

  it("Aurora agent ingest", async () => {
    const clusters = { findByOrgAndIdentifier: jest.fn().mockResolvedValue(null) };
    const ch = { insertMetrics: jest.fn(), insertEvents: jest.fn() };
    await expect(
      new (IngestAuroraMetricsHandler as any)(ch, clusters).execute({
        organizationId: ORG_A,
        workspaceId: "",
        metrics: [{ clusterIdentifier: "other", metricName: "cpu" }],
      }),
    ).rejects.toThrow(NotFoundException);
    expect(clusters.findByOrgAndIdentifier).toHaveBeenCalledWith(ORG_A, "other");
    expect(ch.insertMetrics).not.toHaveBeenCalled();
  });

  it("SQLite integrity check", async () => {
    const ch = { insertIntegrityChecks: jest.fn() };
    const repo = { findById: jest.fn().mockResolvedValue({ organizationId: ORG_B, name: "theirs" }) };
    const result = await new TriggerIntegrityCheckHandler(ch as any, repo as any).execute({
      databaseId: "d",
      organizationId: ORG_A,
      checkType: "quick",
    } as any);
    expect(result).toEqual({ status: "error", message: "Database not found" });
    expect(ch.insertIntegrityChecks).not.toHaveBeenCalled();
  });

  it.each([
    ["update", UpdateMonitoringRuleHandler],
    ["delete", DeleteMonitoringRuleHandler],
  ])("monitoring rule %s", async (_name, Handler) => {
    const rules = {
      findById: jest.fn().mockResolvedValue({ id: "r", deviceId: "d" }),
      save: jest.fn(),
      delete: jest.fn(),
    };
    const devices = { findById: jest.fn().mockResolvedValue(null) };
    await expect(
      new (Handler as any)(rules, devices).execute({ ruleId: "r", organizationId: ORG_A }),
    ).rejects.toThrow(NotFoundException);
    expect(devices.findById).toHaveBeenCalledWith("d", ORG_A);
    expect(rules.save).not.toHaveBeenCalled();
    expect(rules.delete).not.toHaveBeenCalled();
  });
});

describe("tenant-controlled outbound targets", () => {
  it.each(["127.0.0.1", "169.254.169.254", "imds.evil.example"])("reachability probes refuse %s", async (host) => {
    const probe = { probe: jest.fn() };
    await expect(
      new TestReachabilityAdHocHandler(probe as any).execute({ ipAddress: host, connectionProtocol: "tcp" } as any),
    ).rejects.toThrow(BadRequestException);
    const devices = { findById: jest.fn().mockResolvedValue({ ipAddress: host, connectionProtocol: "tcp" }) };
    await expect(
      new TestReachabilityHandler(devices as any, probe as any).execute({ id: "d", organizationId: ORG_A } as any),
    ).rejects.toThrow(BadRequestException);
    expect(probe.probe).not.toHaveBeenCalled();
  });

  it.each([
    "http://agent.example:8080/",
    "https://10.1.2.3:8443",
    "http://tfo-agent.monitoring.svc.cluster.local:13133",
  ])("keeps the agent endpoint %s", (url) => {
    expect(normalizeAgentEndpoint(url)).toBe(new URL(url).origin);
  });

  it.each([
    "ftp://10.0.0.1",
    "http://10.0.0.1/admin",
    "http://10.0.0.1?x=",
    "http://10.0.0.1#",
    "http://user:pw@10.0.0.1",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
    "http://169.254.169.254",
    "http://localhost:3000",
    "not a url",
  ])("rejects the agent endpoint %s", (url) => {
    expect(() => normalizeAgentEndpoint(url)).toThrow();
  });

  describe("database connection test", () => {
    const original = { ...process.env };
    let service: ConnectionTesterService;
    let connect: jest.SpyInstance;

    beforeEach(() => {
      process.env.DB_MONITORING_ALLOW_INTERNAL_HOSTS = "true";
      delete process.env.DB_MONITORING_ALLOWED_INTERNAL_HOSTS;
      process.env.CLICKHOUSE_HOST = "platform-clickhouse";
      service = new ConnectionTesterService({} as any);
      connect = jest.spyOn(service as any, "testByType").mockResolvedValue({ success: true });
    });
    afterAll(() => {
      process.env = original;
    });

    it.each([
      ["postgresql", { host: "imds.evil.example" }],
      ["postgresql", { host: "169.254.169.254" }],
      ["postgresql", { host: "/var/run/postgresql" }],
      ["postgresql", {}],
      ["mssql", { host: "imds.evil.example\\SQLEXPRESS" }],
      ["clickhouse", { host: "platform-clickhouse" }],
      ["clickhouse", { host: "10.0.0.5/?query=1" }],
      ["mongodb", { host: "db.example.com", connectionString: "mongodb://u:p@imds.evil.example:27017/admin" }],
      ["mongodb", { connectionString: "mongodb://db.example.com:27017,169.254.169.254:80/" }],
      ["mongodb", { connectionString: "mongodb+srv://cluster.evil.example/" }],
    ])("refuses %s %p", async (type, config) => {
      const result = await service.test(type, config as any);
      expect(result.success).toBe(false);
      expect(connect).not.toHaveBeenCalled();
    });

    it.each([
      ["postgresql", { host: "db.example.com" }],
      ["mysql", { host: "10.20.30.40" }],
      ["mongodb", { connectionString: "mongodb://u:p%40ss@db.example.com:27017/admin?authSource=admin" }],
      ["sqlite3", { filePath: "/data/app.db" }],
    ])("still connects %s %p", async (type, config) => {
      await expect(service.test(type, config as any)).resolves.toMatchObject({ success: true });
    });

    it("lets an operator allowlist a platform database for self-monitoring", async () => {
      process.env.DB_MONITORING_ALLOWED_INTERNAL_HOSTS = "platform-clickhouse";
      await expect(service.test("clickhouse", { host: "platform-clickhouse" } as any)).resolves.toMatchObject({
        success: true,
      });
    });
  });
});

describe("permissions on side-effecting routes", () => {
  it.each([
    [NetInventoryController.prototype.testReachabilityAdHoc, "monitoring:net-inventory:write"],
    [MonitorController.prototype.testMonitor, "monitoring:uptime:write"],
    [AwsRdsPostgresqlMonitoringController.prototype.discoverInstances, "monitoring:db-aws-rds-postgresql:write"],
    [AwsRdsPostgresqlMonitoringController.prototype.runAiAnalysis, "monitoring:db-aws-rds-postgresql:write"],
  ])("requires write (%#)", (handler, permission) => {
    expect(permissionsOf(handler)).toEqual([permission]);
  });

  it("Kubernetes state never takes the organization from the request", async () => {
    const service = { listHelmReleases: jest.fn() };
    const controller = new KubernetesStateController(service as any);
    await expect((controller.helmReleases as any)({}, "c", ORG_B)).rejects.toThrow(ForbiddenException);
    expect(service.listHelmReleases).not.toHaveBeenCalled();
  });
});
