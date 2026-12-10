/**
 * pg_dump cannot be filtered by organization: it contains every tenant. Only a
 * platform-level run may produce it.
 */
import { Readable } from "stream";
import { execFile } from "child_process";

import { RetentionEnforcementService } from "../RetentionEnforcement.service";
import { RetentionPolicy } from "../../../domain/aggregates/RetentionPolicy";

jest.mock("child_process", () => ({
  execFile: jest.fn((...args: unknown[]) => {
    const callback = args[args.length - 1] as (e: unknown, r: unknown) => void;
    callback(null, { stdout: "", stderr: "" });
  }),
}));

const run = execFile as unknown as jest.Mock;

const backupPolicy = (organizationId: string | undefined, destination: string) =>
  RetentionPolicy.reconstitute({
    id: "p1",
    name: "Daily backup",
    dataType: "logs",
    retentionDays: 30,
    archiveEnabled: true,
    archiveDestination: destination,
    filters: { policy_type: "backup_schedule", schedule_type: "daily" },
    isDefault: false,
    isActive: true,
    organizationId,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as any);

function serviceWith(policies: RetentionPolicy[]) {
  const repository = {
    findActivePolicies: jest.fn().mockResolvedValue(policies),
    save: jest.fn(),
  };
  const clickhouse = {
    getDatabase: () => "db",
    getClient: () => ({
      query: jest.fn().mockResolvedValue({ stream: () => Readable.from([]) }),
    }),
  };
  const config = { get: (_: string, fallback: string) => fallback };
  return new (RetentionEnforcementService as any)(
    repository,
    clickhouse,
    config,
    {},
  ) as RetentionEnforcementService;
}

const commands = (name: string) => run.mock.calls.filter(([cmd]) => cmd === name);

describe("retention backup scope", () => {
  beforeEach(() => {
    run.mockClear();
    process.env.RETENTION_ARCHIVE_ALLOWED_BUCKETS = "allowed-bucket";
    delete process.env.RETENTION_PLATFORM_BACKUP_DESTINATION;
  });

  it("never dumps PostgreSQL for a tenant's backup policy", async () => {
    await serviceWith([
      backupPolicy("org-a", "s3://allowed-bucket/org-a"),
    ]).executeBackup("daily");

    expect(commands("pg_dump")).toHaveLength(0);
    expect(commands("aws")).toHaveLength(1);
  });

  it("dumps PostgreSQL for a platform policy", async () => {
    await serviceWith([
      backupPolicy(undefined, "s3://allowed-bucket/platform"),
    ]).executeBackup("daily");

    expect(commands("pg_dump")).toHaveLength(1);
  });

  it("dumps PostgreSQL once to the operator's destination, never a tenant's", async () => {
    process.env.RETENTION_PLATFORM_BACKUP_DESTINATION =
      "s3://allowed-bucket/operator";

    await serviceWith([
      backupPolicy("org-a", "s3://allowed-bucket/org-a"),
      backupPolicy("org-b", "s3://allowed-bucket/org-b"),
    ]).executeBackup("daily");

    expect(commands("pg_dump")).toHaveLength(1);
    const uploadsOfDump = commands("aws").filter(([, args]) =>
      String(args[3]).startsWith("s3://allowed-bucket/operator/"),
    );
    expect(uploadsOfDump).toHaveLength(1);
  });
});
