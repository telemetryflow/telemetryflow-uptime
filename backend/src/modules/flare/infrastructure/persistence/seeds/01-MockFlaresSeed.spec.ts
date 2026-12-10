import { createHash } from "crypto";
import { DataSource } from "typeorm";
import { MockFlaresSeed, MOCK_AGENT_KEY_ID } from "./01-MockFlaresSeed";
import { SEED_ORGANIZATIONS } from "@/database/shared/SeedTenancy";

/**
 * A minimal fake DataSource that routes the raw SQL BaseSeed emits and records
 * every INSERT into irm_flares, reconstructing each row as { column: value }.
 */
function makeDataSource(opts: { exists?: boolean; orgFound?: boolean } = {}) {
  const inserts: Array<Record<string, unknown>> = [];
  const query = jest.fn(async (sql: string, params?: unknown[]) => {
    if (sql.includes("information_schema")) return [{ exists: true }];
    if (/FROM "organizations"/.test(sql)) {
      if (opts.orgFound === false) return [];
      return [{ organization_id: `org-${params?.[0]}` }];
    }
    if (sql.includes("SELECT EXISTS") && sql.includes('"irm_flares"')) {
      return [{ exists: opts.exists ?? false }];
    }
    if (/^INSERT INTO "irm_flares"/.test(sql.trim())) {
      const cols = [...sql.matchAll(/"([a-z0-9_]+)"/g)]
        .map((m) => m[1])
        .filter((c) => c !== "irm_flares");
      const row: Record<string, unknown> = {};
      cols.forEach((c, i) => {
        row[c] = (params as unknown[])[i];
      });
      inserts.push(row);
      return [];
    }
    return [];
  });
  return { dataSource: { query } as unknown as DataSource, inserts, query };
}

const ORIGINAL_ENV = { ...process.env };

function setMock(enabled: boolean) {
  delete process.env.SEED_DEMO_DATA;
  process.env.TELEMETRYFLOW_USE_MOCK = enabled ? "true" : "false";
}

describe("MockFlaresSeed", () => {
  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("seeds 3 self-consistent flares per organization when mock is enabled", async () => {
    setMock(true);
    const { dataSource, inserts } = makeDataSource();

    await new MockFlaresSeed().run(dataSource);

    expect(inserts).toHaveLength(SEED_ORGANIZATIONS.length * 3);

    for (const row of inserts) {
      const archive = row.archive as Buffer;
      expect(Buffer.isBuffer(archive)).toBe(true);
      // valid ZIP magic
      expect(archive.subarray(0, 4)).toEqual(
        Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      );
      // size + checksum are self-consistent with the stored bytes
      expect(row.size_bytes).toBe(archive.length);
      expect(createHash("sha256").update(archive).digest("hex")).toBe(
        row.sha256,
      );
      // internal/provenance invariants
      expect(row.agent_key_id).toBe(MOCK_AGENT_KEY_ID);
      expect(row.storage_backend).toBe("db");
      expect(row.storage_key).toBeNull();
      expect(row.incident_id).toBeNull();
      expect(String(row.organization_id)).toMatch(/^org-/);
    }

    // Every checksum is unique across the full demo set.
    const digests = new Set(inserts.map((r) => r.sha256));
    expect(digests.size).toBe(inserts.length);
  });

  it("writes nothing when mock/demo data is disabled", async () => {
    setMock(false);
    const { dataSource, inserts, query } = makeDataSource();

    await new MockFlaresSeed().run(dataSource);

    expect(inserts).toHaveLength(0);
    expect(query).not.toHaveBeenCalled();
  });

  it("still runs when only SEED_DEMO_DATA=true is set", async () => {
    delete process.env.TELEMETRYFLOW_USE_MOCK;
    process.env.SEED_DEMO_DATA = "true";
    const { dataSource, inserts } = makeDataSource();

    await new MockFlaresSeed().run(dataSource);

    expect(inserts.length).toBeGreaterThan(0);
  });

  it("is idempotent — inserts nothing when the rows already exist", async () => {
    setMock(true);
    const { dataSource, inserts } = makeDataSource({ exists: true });

    await new MockFlaresSeed().run(dataSource);

    expect(inserts).toHaveLength(0);
  });

  it("skips an organization that has not been seeded yet", async () => {
    setMock(true);
    const { dataSource, inserts } = makeDataSource({ orgFound: false });

    await new MockFlaresSeed().run(dataSource);

    expect(inserts).toHaveLength(0);
  });
});
