/**
 * The application connects with POSTGRES_USERNAME. The platform pg_dump must
 * use the same account, with POSTGRES_USER kept only as a fallback.
 */
import { Readable } from "stream";
import { execFile } from "child_process";

import { RetentionEnforcementService } from "../RetentionEnforcement.service";

jest.mock("child_process", () => ({
  execFile: jest.fn((...args: unknown[]) => {
    const callback = args[args.length - 1] as (e: unknown, r: unknown) => void;
    callback(null, { stdout: "", stderr: "" });
  }),
}));

const run = execFile as unknown as jest.Mock;

function serviceWith(env: Record<string, string>) {
  const repository = {
    findActivePolicies: jest.fn().mockResolvedValue([]),
    save: jest.fn(),
  };
  const clickhouse = {
    getDatabase: () => "db",
    getClient: () => ({
      query: jest.fn().mockResolvedValue({ stream: () => Readable.from([]) }),
    }),
  };
  const config = { get: (key: string, fallback?: string) => env[key] ?? fallback };
  return new (RetentionEnforcementService as any)(
    repository,
    clickhouse,
    config,
    {},
  ) as RetentionEnforcementService;
}

async function dumpUser(env: Record<string, string>): Promise<string> {
  run.mockClear();
  process.env.RETENTION_ARCHIVE_ALLOWED_BUCKETS = "allowed-bucket";
  process.env.RETENTION_PLATFORM_BACKUP_DESTINATION = "s3://allowed-bucket/platform";

  await serviceWith(env).executeBackup("daily");

  const dump = run.mock.calls.find(([cmd]) => cmd === "pg_dump");
  const args = dump?.[1] as string[];
  return args[args.indexOf("-U") + 1];
}

describe("platform pg_dump account", () => {
  afterAll(() => {
    delete process.env.RETENTION_PLATFORM_BACKUP_DESTINATION;
  });

  it("uses POSTGRES_USERNAME, the account the application connects with", async () => {
    expect(await dumpUser({ POSTGRES_USERNAME: "app_user" })).toBe("app_user");
  });

  it("prefers POSTGRES_USERNAME over the legacy POSTGRES_USER", async () => {
    expect(
      await dumpUser({ POSTGRES_USERNAME: "app_user", POSTGRES_USER: "legacy" }),
    ).toBe("app_user");
  });

  it("falls back to POSTGRES_USER, then to postgres", async () => {
    expect(await dumpUser({ POSTGRES_USER: "legacy" })).toBe("legacy");
    expect(await dumpUser({})).toBe("postgres");
  });
});
