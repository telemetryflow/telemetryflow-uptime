// nodeGraphRenderer.ts — layout / draw / hit-test for TfoNodeGraph.
// Layout + hit-test stay pure; draw uses the canvas 2D context (DOM) and now
// renders a contextual icon per node via nodeIconResolver.
import { resolveNodeIcon, getNodeIconImage } from "./nodeIconResolver";

export type NodeStatus = "online" | "degraded" | "offline" | "unknown";
export type LayoutMode = "force" | "hierarchical" | "grid";

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}

export interface NodeGraphNode {
  id: string;
  label: string;
  /** router | switch | firewall | lb | host | service | … (free-form). */
  kind?: string;
  status?: NodeStatus;
  /** 0..1 → health fill intensity. */
  health?: number;
  /**
   * Optional explicit ring colour (hex). Overrides the status palette — use it
   * for entity-type / hierarchy graphs (tenancy, api-keys) where the node colour
   * encodes a TYPE rather than a health status. Falls back to the status colour.
   */
  color?: string;
  meta?: TooltipRow[];
}

export interface NodeGraphEdge {
  source: string;
  target: string;
  /** bits/sec → edge width + flow-dot speed. */
  throughputBps?: number;
  /** 0..100 → edge color (green <70 / amber 70-89 / red ≥90). */
  utilization?: number;
  latencyMs?: number;
  packetLoss?: number;
  protocol?: string;
  meta?: TooltipRow[];
}

/** Internal positioned node. */
export interface PlacedNode extends NodeGraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface GraphLayout {
  nodes: PlacedNode[];
  index: Map<string, PlacedNode>;
}

export interface ViewTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

export const STATUS_COLOR: Record<NodeStatus, string> = {
  online: "#22c55e",
  degraded: "#f59e0b",
  offline: "#ef4444",
  unknown: "#64748b",
};

export function nodeRadius(node: NodeGraphNode): number {
  // Slightly larger for infrastructure nodes so the "brain map" reads hierarchy.
  const big = new Set(["router", "firewall", "core", "gateway"]);
  return big.has((node.kind ?? "").toLowerCase()) ? 26 : 20;
}

export function utilizationColor(util: number | undefined): string {
  if (util == null) return "#3b82f6";
  if (util >= 90) return "#ef4444";
  if (util >= 70) return "#f59e0b";
  return "#22c55e";
}

// ── Deterministic pseudo-random (no Math.random so layouts are stable) ────────
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromNodes(nodes: NodeGraphNode[]): number {
  let h = 2166136261;
  for (const n of nodes) {
    for (let i = 0; i < n.id.length; i++) {
      h ^= n.id.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
  }
  return h >>> 0;
}

/**
 * Layered ("hierarchical") placement: assign each node a depth layer by the
 * longest dependency path from a root (indegree-0 node), spread each layer
 * horizontally, and stack layers top-to-bottom. Deterministic; cycle-safe (the
 * depth relaxation is capped). This is the "Layered" tab of the TFO node-graph
 * standard — a top-down flow like the trace service map.
 */
function layeredPlacement(
  nodes: NodeGraphNode[],
  edges: NodeGraphEdge[],
  width: number,
  height: number,
): PlacedNode[] {
  const ids = new Set(nodes.map((n) => n.id));
  const indeg = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  for (const e of edges) {
    if (ids.has(e.source) && ids.has(e.target) && e.source !== e.target) {
      indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
    }
  }

  // depth = longest path from any root; relax over edges, capped by node count.
  const depth = new Map<string, number>(nodes.map((n) => [n.id, 0]));
  const maxIter = Math.max(1, nodes.length);
  for (let iter = 0; iter < maxIter; iter++) {
    let changed = false;
    for (const e of edges) {
      if (!ids.has(e.source) || !ids.has(e.target) || e.source === e.target) continue;
      const nd = (depth.get(e.source) ?? 0) + 1;
      if (nd > (depth.get(e.target) ?? 0)) {
        depth.set(e.target, nd);
        changed = true;
      }
    }
    if (!changed) break;
  }

  // group by layer (preserve input order within a layer for stability)
  const layers = new Map<number, NodeGraphNode[]>();
  for (const n of nodes) {
    const d = depth.get(n.id) ?? 0;
    const bucket = layers.get(d) ?? [];
    bucket.push(n);
    layers.set(d, bucket);
  }
  const layerKeys = Array.from(layers.keys()).sort((a, b) => a - b);
  const layerCount = layerKeys.length || 1;
  const topPad = Math.min(90, height * 0.14);
  const layerGap =
    layerCount > 1 ? (height - topPad * 2) / (layerCount - 1) : 0;

  const placed: PlacedNode[] = [];
  layerKeys.forEach((key, li) => {
    const bucket = layers.get(key) ?? [];
    const count = bucket.length;
    const gap = width / (count + 1);
    const y = layerCount > 1 ? topPad + li * layerGap : height / 2;
    bucket.forEach((n, i) => {
      placed.push({ ...n, x: gap * (i + 1), y, vx: 0, vy: 0 });
    });
  });
  return placed;
}

/**
 * Compute a force-directed (or grid/hierarchical) layout. Deterministic for a
 * given node set so re-renders don't jump. Runs a fixed number of relaxation
 * iterations — cheap for the fleet sizes a topology view shows.
 */
export function computeLayout(
  nodes: NodeGraphNode[],
  edges: NodeGraphEdge[],
  width: number,
  height: number,
  mode: LayoutMode = "force",
): GraphLayout {
  const cx = width / 2;
  const cy = height / 2;
  const rnd = mulberry32(seedFromNodes(nodes));

  // Layered / hierarchical places by dependency depth (no force relaxation).
  if (mode === "hierarchical") {
    const placedHier = layeredPlacement(nodes, edges, width, height);
    return { nodes: placedHier, index: new Map(placedHier.map((p) => [p.id, p])) };
  }

  const placed: PlacedNode[] = nodes.map((n, i) => {
    if (mode === "grid") {
      const cols = Math.ceil(Math.sqrt(nodes.length));
      const gap = Math.min(width, height) / (cols + 1);
      return {
        ...n,
        x: gap * (1 + (i % cols)),
        y: gap * (1 + Math.floor(i / cols)),
        vx: 0,
        vy: 0,
      };
    }
    // seed on a circle so force relaxation opens cleanly (no overlap at center)
    const ang = (i / Math.max(1, nodes.length)) * Math.PI * 2;
    const r = Math.min(width, height) * 0.32 * (0.6 + rnd() * 0.4);
    return { ...n, x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r, vx: 0, vy: 0 };
  });

  const index = new Map(placed.map((p) => [p.id, p]));

  if (mode !== "grid") {
    const REPULSION = 4200;
    const SPRING = 0.02;
    const SPRING_LEN = 130;
    const CENTER = 0.008;
    const DAMP = 0.85;
    for (let iter = 0; iter < 220; iter++) {
      // repulsion (all pairs — fine for topology-scale node counts)
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          const a = placed[i];
          const b = placed[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            dx = rnd() - 0.5;
            dy = rnd() - 0.5;
            d2 = 1;
          }
          const f = REPULSION / d2;
          const d = Math.sqrt(d2);
          const fx = (dx / d) * f;
          const fy = (dy / d) * f;
          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }
      // springs (edges)
      for (const e of edges) {
        const a = index.get(e.source);
        const b = index.get(e.target);
        if (!a || !b) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 1;
        const f = (d - SPRING_LEN) * SPRING;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
      // gravity to center + integrate
      for (const p of placed) {
        p.vx += (cx - p.x) * CENTER;
        p.vy += (cy - p.y) * CENTER;
        p.vx *= DAMP;
        p.vy *= DAMP;
        p.x += p.vx;
        p.y += p.vy;
      }
    }
  }

  return { nodes: placed, index };
}

export function computeBounds(nodes: PlacedNode[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} {
  if (!nodes.length) return { minX: 0, minY: 0, maxX: 1, maxY: 1 };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const r = nodeRadius(n);
    minX = Math.min(minX, n.x - r);
    minY = Math.min(minY, n.y - r);
    maxX = Math.max(maxX, n.x + r);
    maxY = Math.max(maxY, n.y + r);
  }
  return { minX, minY, maxX, maxY };
}

/** Fit-to-canvas: scale+center the bounding box into the container with padding. */
export function fitTransform(
  nodes: PlacedNode[],
  containerW: number,
  containerH: number,
  pad = 48,
): ViewTransform {
  const b = computeBounds(nodes);
  const w = b.maxX - b.minX || 1;
  const h = b.maxY - b.minY || 1;
  const s = Math.max(
    0.5,
    Math.min(2.4, Math.min((containerW - pad * 2) / w, (containerH - pad * 2) / h)),
  );
  const cx = (b.minX + b.maxX) / 2;
  const cy = (b.minY + b.maxY) / 2;
  return { scale: s, offsetX: containerW / 2 - cx * s, offsetY: containerH / 2 - cy * s };
}

function toScreen(x: number, y: number, t: ViewTransform): [number, number] {
  return [x * t.scale + t.offsetX, y * t.scale + t.offsetY];
}
function toWorld(sx: number, sy: number, t: ViewTransform): [number, number] {
  return [(sx - t.offsetX) / t.scale, (sy - t.offsetY) / t.scale];
}

/** Quadratic control point for a gently curved edge (neural aesthetic). */
function edgeControl(ax: number, ay: number, bx: number, by: number): [number, number] {
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2;
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const bow = Math.min(40, len * 0.14);
  return [mx + (-dy / len) * bow, my + (dx / len) * bow];
}
function quadPoint(
  ax: number,
  ay: number,
  cx: number,
  cy: number,
  bx: number,
  by: number,
  t: number,
): [number, number] {
  const u = 1 - t;
  return [
    u * u * ax + 2 * u * t * cx + t * t * bx,
    u * u * ay + 2 * u * t * cy + t * t * by,
  ];
}

export interface DrawState {
  layout: GraphLayout;
  edges: NodeGraphEdge[];
  transform: ViewTransform;
  hoverNodeId: string | null;
  hoverEdgeIndex: number | null;
  /** 0..1 animation phase for flow dots + pulses. */
  phase: number;
  isDark: boolean;
}

export function drawGraph(ctx: CanvasRenderingContext2D, s: DrawState): void {
  const { layout, edges, transform: t, phase } = s;
  const idx = layout.index;

  // ── edges ──────────────────────────────────────────────────────────────────
  edges.forEach((e, ei) => {
    const a = idx.get(e.source);
    const b = idx.get(e.target);
    if (!a || !b) return;
    const [ax, ay] = toScreen(a.x, a.y, t);
    const [bx, by] = toScreen(b.x, b.y, t);
    const [cx, cy] = edgeControl(ax, ay, bx, by);
    const col = utilizationColor(e.utilization);
    const hovered = s.hoverEdgeIndex === ei;
    const w = Math.max(1.2, Math.min(6, 1 + Math.log10((e.throughputBps ?? 0) / 1e6 + 1) * 2));

    // glow
    ctx.save();
    ctx.shadowColor = col;
    ctx.shadowBlur = hovered ? 14 : 7;
    ctx.strokeStyle = col;
    ctx.globalAlpha = hovered ? 0.95 : 0.55;
    ctx.lineWidth = hovered ? w + 1.5 : w;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(cx, cy, bx, by);
    ctx.stroke();
    ctx.restore();

    // animated flow dots (throughput → density/speed)
    const dots = Math.max(2, Math.min(6, Math.round((e.throughputBps ?? 0) / 5e7) + 2));
    for (let d = 0; d < dots; d++) {
      const tt = (phase + d / dots) % 1;
      const [px, py] = quadPoint(ax, ay, cx, cy, bx, by, tt);
      ctx.beginPath();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.9;
      ctx.arc(px, py, hovered ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });

  // ── nodes ────────────────────────────────────────────────────────────────
  const labelColor = s.isDark ? "#e2e8f0" : "#0f172a";
  for (const n of layout.nodes) {
    const [x, y] = toScreen(n.x, n.y, t);
    const r = nodeRadius(n) * t.scale;
    const status = (n.status ?? "unknown") as NodeStatus;
    // Explicit per-node colour (entity-type graphs) wins over the status palette.
    const ring = n.color ?? STATUS_COLOR[status] ?? STATUS_COLOR.unknown;
    const hovered = s.hoverNodeId === n.id;

    // pulsing halo for degraded/offline
    if (status === "degraded" || status === "offline") {
      const pulse = 0.5 + 0.5 * Math.sin(phase * Math.PI * 2);
      ctx.beginPath();
      ctx.fillStyle = ring;
      ctx.globalAlpha = 0.12 + 0.12 * pulse;
      ctx.arc(x, y, r + 8 + pulse * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // body
    ctx.beginPath();
    ctx.fillStyle = s.isDark ? "#1e293b" : "#ffffff";
    ctx.strokeStyle = ring;
    ctx.lineWidth = hovered ? 3.5 : 2.5;
    ctx.shadowColor = hovered ? ring : "transparent";
    ctx.shadowBlur = hovered ? 16 : 0;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // contextual icon on a light inner disc (so the node depicts what it is).
    // Light disc keeps both logos (coloured) and carbon (slate) icons readable
    // on light AND dark node bodies.
    ctx.beginPath();
    ctx.fillStyle = s.isDark ? "#e2e8f0" : "#f1f5f9";
    ctx.arc(x, y, r * 0.74, 0, Math.PI * 2);
    ctx.fill();
    const iconImg = getNodeIconImage(resolveNodeIcon(n));
    if (iconImg) {
      const d = r * 1.02;
      ctx.drawImage(iconImg, x - d / 2, y - d / 2, d, d);
    } else if (n.health != null) {
      // fallback health dot until the icon rasterises
      ctx.beginPath();
      ctx.fillStyle = ring;
      ctx.globalAlpha = 0.25 + 0.5 * Math.max(0, Math.min(1, n.health));
      ctx.arc(x, y, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // label
    ctx.fillStyle = labelColor;
    ctx.font = `${Math.max(10, 11 * t.scale)}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const label = n.label.length > 22 ? n.label.slice(0, 21) + "…" : n.label;
    ctx.fillText(label, x, y + r + 4);
  }
}

export function findNodeAtPoint(
  layout: GraphLayout,
  sx: number,
  sy: number,
  t: ViewTransform,
): PlacedNode | null {
  const [wx, wy] = toWorld(sx, sy, t);
  for (let i = layout.nodes.length - 1; i >= 0; i--) {
    const n = layout.nodes[i];
    const r = nodeRadius(n) + 4;
    if ((n.x - wx) ** 2 + (n.y - wy) ** 2 <= r * r) return n;
  }
  return null;
}

export function findEdgeAtPoint(
  layout: GraphLayout,
  edges: NodeGraphEdge[],
  sx: number,
  sy: number,
  t: ViewTransform,
  tol = 6,
): number | null {
  const idx = layout.index;
  for (let ei = 0; ei < edges.length; ei++) {
    const e = edges[ei];
    const a = idx.get(e.source);
    const b = idx.get(e.target);
    if (!a || !b) continue;
    const [ax, ay] = toScreen(a.x, a.y, t);
    const [bx, by] = toScreen(b.x, b.y, t);
    const [cx, cy] = edgeControl(ax, ay, bx, by);
    // sample the curve and check distance
    for (let k = 0; k <= 16; k++) {
      const [px, py] = quadPoint(ax, ay, cx, cy, bx, by, k / 16);
      if ((px - sx) ** 2 + (py - sy) ** 2 <= tol * tol) return ei;
    }
  }
  return null;
}
