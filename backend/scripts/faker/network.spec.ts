import { makeContext } from "./context";
import {
  generateNetwork,
  NODE_TYPES,
  NODE_STATUSES,
  CONNECTION_TYPES,
  CONNECTION_STATUSES,
} from "./network";

const FROM = Date.UTC(2026, 7, 17, 0, 0);
const NOW = FROM + 6 * 3600_000;

function makeCtx() {
  return makeContext({ orgId: "org-1", from: FROM, now: NOW, seed: 1313 });
}

describe("network generator", () => {
  it("nodes use only valid lowercase enum members", () => {
    const { nodes } = generateNetwork(makeCtx());
    expect(nodes).toHaveLength(15);
    for (const n of nodes) {
      expect(NODE_TYPES).toContain(n.type as (typeof NODE_TYPES)[number]);
      expect(NODE_STATUSES).toContain(n.status as (typeof NODE_STATUSES)[number]);
      expect(n.organization_id).toBe("org-1");
      expect(n.name.startsWith(`${n.type}-`)).toBe(true);
      expect(JSON.parse(n.tags).env).toBe("production");
      expect(JSON.parse(n.metadata).cloud_provider).toBeDefined();
    }
  });

  it("connections reference real nodes, no self-loops, valid enums", () => {
    const { nodes, connections } = generateNetwork(makeCtx());
    const ids = new Set(nodes.map((n) => n.id));
    for (const c of connections) {
      expect(ids.has(c.source_node_id)).toBe(true);
      expect(ids.has(c.target_node_id)).toBe(true);
      expect(c.source_node_id).not.toBe(c.target_node_id);
      expect(CONNECTION_TYPES).toContain(c.type as (typeof CONNECTION_TYPES)[number]);
      expect(CONNECTION_STATUSES).toContain(c.status as (typeof CONNECTION_STATUSES)[number]);
      expect(c.latency).toBeGreaterThan(0);
      expect(c.packet_loss).toBeLessThanOrEqual(2);
    }
  });

  it("flows reference real nodes and stay within the window", () => {
    const { nodes, flows } = generateNetwork(makeCtx());
    const ids = new Set(nodes.map((n) => n.id));
    for (const f of flows) {
      expect(ids.has(f.source_node_id)).toBe(true);
      expect(ids.has(f.target_node_id)).toBe(true);
      expect(f.bytes).toBeGreaterThan(0);
      expect(f.packets).toBeGreaterThan(0);
      const ts = Date.parse(f.timestamp + "Z");
      expect(ts).toBeGreaterThanOrEqual(FROM);
      expect(ts).toBeLessThan(NOW);
    }
  });

  it("same-region connections have lower latency than cross-continent ones", () => {
    const ctx = makeCtx();
    const { nodes, connections } = generateNetwork(ctx);
    const regionOf = new Map(nodes.map((n) => [n.id, JSON.parse(n.tags).country as string]));
    const same = connections.filter((c) => regionOf.get(c.source_node_id) === regionOf.get(c.target_node_id));
    const cross = connections.filter((c) => regionOf.get(c.source_node_id) !== regionOf.get(c.target_node_id));
    if (same.length > 0 && cross.length > 0) {
      const avg = (a: typeof connections) => a.reduce((s, c) => s + c.latency, 0) / a.length;
      expect(avg(same)).toBeLessThan(avg(cross));
    }
  });

  it("is deterministic", () => {
    expect(generateNetwork(makeCtx())).toEqual(generateNetwork(makeCtx()));
  });
});
