import { DataSource } from "typeorm";
import { v4 as uuidv4 } from "uuid";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { SEED_ORGANIZATIONS } from "@/database/shared/SeedTenancy";
import { mockFlareArchive } from "./mockFlareArchive";

/** Synthetic ingesting-key UUID for demo rows (no FK on `agent_key_id`). */
export const MOCK_AGENT_KEY_ID = "00000000-0000-4000-8000-00000000f1a2";

interface MockFlareSpec {
  hostname: string;
  incidentRef: string | null;
  status: string;
  ageMinutes: number;
}

/** Three demo flares per org — one incident-linked, one ad-hoc, one older. */
const MOCK_FLARES: MockFlareSpec[] = [
  {
    hostname: "web-01.tdid.internal",
    incidentRef: "INC-4821",
    status: "received",
    ageMinutes: 25,
  },
  {
    hostname: "db-primary.tdid.internal",
    incidentRef: null,
    status: "scanned",
    ageMinutes: 3 * 60,
  },
  {
    hostname: "collector-02.tdid.internal",
    incidentRef: "INC-4792",
    status: "received",
    ageMinutes: 2 * 24 * 60,
  },
];

/**
 * IRM Flare Seed 1 — Mock flares (demo/mock mode ONLY).
 *
 * Registered with `mockOnly: true` in the seed-runner, so it is skipped unless
 * `TELEMETRYFLOW_USE_MOCK=true` or `SEED_DEMO_DATA=true`. It inserts a handful of
 * realistic, self-consistent `irm_flares` rows per organization (valid ZIP bytes
 * + matching SHA-256) so the IRM flare list/detail/download API returns data on
 * a fresh demo install without a live agent upload.
 *
 * Idempotent: rows are keyed on the real `(organization_id, sha256)` unique
 * index, so re-running the seed inserts nothing new.
 */
export class MockFlaresSeed extends BaseSeed {
  name = "MockFlaresSeed";
  moduleName = "flare";
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    // Defense-in-depth: the runner already gates this module on the mock flag,
    // but guard directly too so a manual invocation never writes demo rows into
    // a real tenant.
    const useMock = (process.env.TELEMETRYFLOW_USE_MOCK || "").toLowerCase();
    const seedDemo = (process.env.SEED_DEMO_DATA || "").toLowerCase();
    if (useMock !== "true" && seedDemo !== "true") {
      this.log("mock/demo data disabled — skipping mock flares seed.");
      return;
    }

    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'irm_flares'
      )
    `);
    if (!tableCheck[0]?.exists) {
      this.logError("irm_flares table does not exist. Run migrations first.");
      return;
    }

    let inserted = 0;
    for (const orgDef of SEED_ORGANIZATIONS) {
      const org = await this.findRecord<{ organization_id: string }>(
        dataSource,
        "organizations",
        { code: orgDef.code },
      );
      if (!org) {
        this.logSkip(`Organization ${orgDef.code} not found — run IAM seeds first.`);
        continue;
      }
      const organizationId = org.organization_id;

      for (let i = 0; i < MOCK_FLARES.length; i++) {
        const spec = MOCK_FLARES[i];
        const createdAt = new Date(Date.now() - spec.ageMinutes * 60 * 1000);
        const stamp = createdAt.toISOString().replace(/[:.]/g, "-");
        const filename = `tfo-agent-flare-${spec.hostname.split(".")[0]}-${stamp}.zip`;

        // Unique content per (org, flare) → unique SHA-256 within the org.
        const manifest = JSON.stringify({
          org: orgDef.code,
          host: spec.hostname,
          incident: spec.incidentRef,
          index: i,
          generated_at: createdAt.toISOString(),
          note: "mock flare — synthetic diagnostic bundle",
        });
        const { buffer, sha256 } = mockFlareArchive("manifest.json", manifest);

        const wasInserted = await this.insertIfNotExists(
          dataSource,
          "irm_flares",
          {
            id: uuidv4(),
            organization_id: organizationId,
            incident_id: null,
            incident_ref: spec.incidentRef,
            filename,
            size_bytes: buffer.length,
            sha256,
            hostname: spec.hostname,
            agent_key_id: MOCK_AGENT_KEY_ID,
            storage_backend: "db",
            storage_key: null,
            archive: buffer,
            status: spec.status,
            created_at: createdAt,
          },
          ["organization_id", "sha256"],
        );

        if (wasInserted) {
          this.logSuccess(
            `Created mock flare: ${filename} [${spec.status}] org=${orgDef.code}`,
          );
          inserted++;
        } else {
          this.logSkip(`Mock flare exists: ${filename} org=${orgDef.code}`);
        }
      }
    }

    this.log(`Mock flares seeded: ${inserted} created.`);
  }
}
