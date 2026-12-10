import { makeContext } from "./context";
import { generateVms } from "./vms";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 707 });
}

describe("vms generator", () => {
  it("one row per fleet host — names match the shared fleet", () => {
    const ctx = makeCtx();
    const rows = generateVms(ctx);
    expect(rows).toHaveLength(ctx.hosts.length);
    expect(rows.map((r) => r.name)).toEqual(ctx.hosts);
    for (const r of rows) {
      expect(r.organization_id).toBe("org-1");
      expect(r.os_type).toMatch(/^(linux|windows)$/);
      expect(r.ip_addresses).toMatch(/^\[.*\]$/); // JSON array
      expect(JSON.parse(r.ip_addresses).length).toBeGreaterThan(0);
      expect(Number.isInteger(r.cpu_cores)).toBe(true);
      expect(r.memory_gb).toBeGreaterThan(0);
      expect(r.disk_gb).toBeGreaterThan(0);
    }
  });

  it("provider → region coherence (proxmox only on-prem, aws only aws regions)", () => {
    const rows = generateVms(makeCtx());
    for (const r of rows) {
      if (r.provider === "aws") expect(r.region).toMatch(/^(ap-southeast-1|us-east-1|eu-west-1)$/);
      if (r.provider === "gcp") expect(r.region).toMatch(/^(asia-southeast1|us-central1|europe-west1)$/);
      if (r.provider === "proxmox") expect(r.region).toBe("id-jkt1");
      if (r.provider === "bare-metal") expect(r.region).toMatch(/^(id-jkt1|sg-sin1)$/);
    }
  });

  it("instance type determines coherent size", () => {
    const rows = generateVms(makeCtx());
    const sizes: Record<string, [number, number]> = {
      "t3.large": [2, 8],
      "n2-standard-8": [8, 32],
      r740: [32, 256],
    };
    for (const r of rows) {
      const expectSize = sizes[r.instance_type];
      if (expectSize) {
        expect(r.cpu_cores).toBe(expectSize[0]);
        expect(r.memory_gb).toBe(expectSize[1]);
      }
    }
  });

  it("statuses are realistic (mostly running)", () => {
    const rows = generateVms(makeCtx());
    const running = rows.filter((r) => r.status === "running").length;
    expect(running / rows.length).toBeGreaterThan(0.5);
    for (const r of rows) expect(["running", "degraded"]).toContain(r.status);
  });

  it("is deterministic", () => {
    expect(generateVms(makeCtx())).toEqual(generateVms(makeCtx()));
  });
});
