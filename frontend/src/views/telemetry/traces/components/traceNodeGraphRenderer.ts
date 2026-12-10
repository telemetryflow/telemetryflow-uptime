import { resolveNodeIcon, getNodeIconImage } from "@/platform/components/graphs/nodeIconResolver";
import type {
  TraceGraphNode,
  TraceGraphEdge,
  NodeGraphLayout,
} from "@/types";

// Node and edge dimensions
export const NODE_RADIUS = 50;
export const NODE_SPACING_X = 200;
export const NODE_SPACING_Y = 150;

export interface GraphColors {
  nodeBorder: string;
  nodeErrorBorder: string;
  nodeFill: string;
  text: string;
  textSecondary: string;
  edge: string;
  edgeArrow: string;
  background: string;
  selfTimeBar: string;
  totalTimeBar: string;
  iconDisc: string;
  barTrack: string;
}

export interface Point {
  x: number;
  y: number;
}

export type PositionMap = Map<string, Point>;

export interface GraphData {
  nodes: TraceGraphNode[];
  edges: TraceGraphEdge[];
}

// Build color palette from theme mode
export function buildColors(isDark: boolean): GraphColors {
  return {
    nodeBorder: isDark ? "#f59e0b" : "#f59e0b",
    nodeErrorBorder: "#ef4444",
    nodeFill: isDark ? "#1e293b" : "#ffffff",
    text: isDark ? "#e5e7eb" : "#374151",
    textSecondary: isDark ? "#9ca3af" : "#6b7280",
    edge: isDark ? "#64748b" : "#94a3b8",
    edgeArrow: isDark ? "#64748b" : "#94a3b8",
    background: isDark ? "#0f172a" : "#f8fafc", // must match .node-graph-container bg
    selfTimeBar: "#ef4444",
    totalTimeBar: "#f59e0b",
    iconDisc: isDark ? "#e2e8f0" : "#f1f5f9",
    barTrack: isDark ? "rgba(148,163,184,0.25)" : "rgba(148,163,184,0.3)",
  };
}

// Format duration
export function formatDuration(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
  if (ms < 1000) return `${ms.toFixed(2)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

// Calculate node positions based on layout and container
export function calculateNodePositions(
  graphData: GraphData,
  layout: NodeGraphLayout,
  container: HTMLDivElement | undefined,
): PositionMap {
  const positions: PositionMap = new Map();
  const { nodes, edges } = graphData;

  if (nodes.length === 0) return positions;

  if (layout === "layered") {
    // Build adjacency for topological sort
    const inDegree = new Map<string, number>();
    const children = new Map<string, string[]>();

    nodes.forEach((n) => {
      inDegree.set(n.id, 0);
      children.set(n.id, []);
    });

    edges.forEach((e) => {
      inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
      children.get(e.source)?.push(e.target);
    });

    // Assign layers using BFS
    const layers: string[][] = [];
    const assigned = new Set<string>();
    let currentLayer = nodes
      .filter((n) => (inDegree.get(n.id) || 0) === 0)
      .map((n) => n.id);

    while (currentLayer.length > 0) {
      layers.push(currentLayer);
      currentLayer.forEach((id) => assigned.add(id));

      const nextLayer: string[] = [];
      currentLayer.forEach((id) => {
        children.get(id)?.forEach((childId) => {
          if (!assigned.has(childId) && !nextLayer.includes(childId)) {
            // Check if all parents are assigned
            const allParentsAssigned = edges
              .filter((e) => e.target === childId)
              .every((e) => assigned.has(e.source));
            if (allParentsAssigned) {
              nextLayer.push(childId);
            }
          }
        });
      });

      // Handle remaining unassigned nodes
      if (nextLayer.length === 0) {
        const remaining = nodes
          .filter((n) => !assigned.has(n.id))
          .map((n) => n.id);
        if (remaining.length > 0) {
          nextLayer.push(remaining[0]);
        }
      }

      currentLayer = nextLayer;
    }

    // Position nodes
    const canvasWidth = container?.clientWidth || 800;
    layers.forEach((layer, layerIndex) => {
      const layerWidth = layer.length * NODE_SPACING_X;
      const startX = (canvasWidth - layerWidth) / 2 + NODE_SPACING_X / 2;

      layer.forEach((nodeId, nodeIndex) => {
        positions.set(nodeId, {
          x: startX + nodeIndex * NODE_SPACING_X,
          y: 100 + layerIndex * NODE_SPACING_Y,
        });
      });
    });
  } else if (layout === "force") {
    // Simple force-directed layout
    const canvasWidth = container?.clientWidth || 800;
    const canvasHeight = container?.clientHeight || 600;

    // Initialize random positions
    nodes.forEach((node, i) => {
      const angle = (2 * Math.PI * i) / nodes.length;
      const radius = Math.min(canvasWidth, canvasHeight) / 3;
      positions.set(node.id, {
        x: canvasWidth / 2 + radius * Math.cos(angle),
        y: canvasHeight / 2 + radius * Math.sin(angle),
      });
    });
  } else {
    // Grid layout
    const cols = Math.ceil(Math.sqrt(nodes.length));
    const canvasWidth = container?.clientWidth || 800;
    const startX = (canvasWidth - (cols - 1) * NODE_SPACING_X) / 2;

    nodes.forEach((node, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      positions.set(node.id, {
        x: startX + col * NODE_SPACING_X,
        y: 100 + row * NODE_SPACING_Y,
      });
    });
  }

  return positions;
}

export function mergePositions(
  base: PositionMap,
  overrides: PositionMap,
): PositionMap {
  if (overrides.size === 0) return base;
  const result: PositionMap = new Map(base);
  overrides.forEach((pos, id) => result.set(id, pos));
  return result;
}

// Find the node whose circle contains the given (graph-space) point
export function findNodeAtPoint(
  graphData: GraphData,
  positions: PositionMap,
  x: number,
  y: number,
): TraceGraphNode | null {
  let found: TraceGraphNode | null = null;
  graphData.nodes.forEach((node) => {
    const pos = positions.get(node.id);
    if (pos && Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2) <= NODE_RADIUS) {
      found = node;
    }
  });
  return found;
}

export interface DrawGraphOptions {
  canvas: HTMLCanvasElement | undefined;
  container: HTMLDivElement | undefined;
  graphData: GraphData;
  positions: PositionMap;
  colors: GraphColors;
  offset: Point;
  scale: number;
  hoveredNode: TraceGraphNode | null;
}

// Draw the graph (reusable for both main and modal views)
export function drawGraph(options: DrawGraphOptions): void {
  const {
    canvas,
    container,
    graphData,
    positions,
    colors,
    offset,
    scale,
    hoveredNode,
  } = options;

  if (!canvas || !container) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Set canvas size
  const dpr = window.devicePixelRatio || 1;
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.scale(dpr, dpr);

  // Clear canvas
  ctx.fillStyle = colors.background;
  ctx.fillRect(0, 0, rect.width, rect.height);

  // Apply transformations
  ctx.save();
  ctx.translate(offset.x, offset.y);
  ctx.scale(scale, scale);

  const { nodes, edges } = graphData;

  // Draw edges
  edges.forEach((edge) => {
    const sourcePos = positions.get(edge.source);
    const targetPos = positions.get(edge.target);
    if (!sourcePos || !targetPos) return;

    ctx.beginPath();
    ctx.strokeStyle = colors.edge;
    ctx.lineWidth = 2;

    // Draw line
    const dx = targetPos.x - sourcePos.x;
    const dy = targetPos.y - sourcePos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const nx = dx / dist;
    const ny = dy / dist;

    const startX = sourcePos.x + nx * NODE_RADIUS;
    const startY = sourcePos.y + ny * NODE_RADIUS;
    const endX = targetPos.x - nx * (NODE_RADIUS + 10);
    const endY = targetPos.y - ny * (NODE_RADIUS + 10);

    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Draw arrow
    const arrowSize = 10;
    const arrowAngle = Math.atan2(endY - startY, endX - startX);
    ctx.beginPath();
    ctx.fillStyle = colors.edgeArrow;
    ctx.moveTo(endX, endY);
    ctx.lineTo(
      endX - arrowSize * Math.cos(arrowAngle - Math.PI / 6),
      endY - arrowSize * Math.sin(arrowAngle - Math.PI / 6),
    );
    ctx.lineTo(
      endX - arrowSize * Math.cos(arrowAngle + Math.PI / 6),
      endY - arrowSize * Math.sin(arrowAngle + Math.PI / 6),
    );
    ctx.closePath();
    ctx.fill();
  });

  // Find max tracePercentage across all nodes for proportional scaling
  const maxTracePercentage = Math.max(
    ...nodes.map((n) => n.tracePercentage),
    0.01,
  );

  // Draw nodes
  nodes.forEach((node) => {
    const pos = positions.get(node.id);
    if (!pos) return;

    const isHovered = hoveredNode?.id === node.id;

    // Node circle
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, NODE_RADIUS, 0, 2 * Math.PI);
    ctx.fillStyle = colors.nodeFill;
    ctx.fill();
    ctx.strokeStyle = node.hasError
      ? colors.nodeErrorBorder
      : colors.nodeBorder;
    ctx.lineWidth = isHovered ? 4 : 3;
    ctx.stroke();

    // ── Contextual service-tech icon — SMALL badge at the TOP of the node, on
    // a light disc, kept clear of the metric text below it (no overlap). ─────
    const svcImg = getNodeIconImage(
      resolveNodeIcon({ kind: node.serviceName, label: `${node.serviceName ?? ""} ${node.operationName ?? ""}` }),
    );
    const iconY = pos.y - NODE_RADIUS * 0.58; // ≈ −29, upper third
    ctx.beginPath();
    ctx.fillStyle = colors.iconDisc;
    ctx.arc(pos.x, iconY, NODE_RADIUS * 0.3, 0, 2 * Math.PI);
    ctx.fill();
    if (svcImg) {
      const d = NODE_RADIUS * 0.44; // 22px — small, crisp badge
      ctx.drawImage(svcImg, pos.x - d / 2, iconY - d / 2, d, d);
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // ── Headline metric: total time + % of trace (directly below the icon) ──
    const totalTimeText = `${formatDuration(node.totalTime)} (${node.tracePercentage.toFixed(0)}%)`;
    const selfTimeText = `self ${formatDuration(node.selfTime)} (${node.selfPercentage.toFixed(0)}%)`;
    ctx.fillStyle = colors.text;
    ctx.font = "600 11px Inter, sans-serif";
    ctx.fillText(totalTimeText.slice(0, 15), pos.x, pos.y - NODE_RADIUS * 0.12); // ≈ −6

    // ── Dual time bars (total over self) with a faint track, centred ───────
    const maxBarWidth = NODE_RADIUS * 1.5; // 75px, fits within 100px diameter
    const barHeight = 4;
    const barY = pos.y + 3;
    const orangeWidth =
      maxBarWidth * (node.tracePercentage / maxTracePercentage);
    const redWidth = orangeWidth * (node.selfPercentage / 100);
    ctx.fillStyle = colors.barTrack;
    ctx.fillRect(pos.x - maxBarWidth / 2, barY, maxBarWidth, barHeight);
    ctx.fillStyle = colors.totalTimeBar;
    ctx.fillRect(pos.x - maxBarWidth / 2, barY, orangeWidth, barHeight);
    ctx.fillStyle = colors.selfTimeBar;
    ctx.fillRect(
      pos.x - maxBarWidth / 2,
      barY + barHeight + 2,
      redWidth,
      barHeight,
    );

    // ── Self-time caption (muted, inside node bottom) ──────────────────────
    ctx.fillStyle = colors.textSecondary;
    ctx.font = "9.5px Inter, sans-serif";
    ctx.fillText(selfTimeText.slice(0, 16), pos.x, pos.y + NODE_RADIUS * 0.46); // ≈ +23

    // ── Service name + operation BELOW the node ────────────────────────────
    ctx.fillStyle = colors.text;
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.fillText(node.serviceName ?? "unknown", pos.x, pos.y + NODE_RADIUS + 16);
    ctx.fillStyle = colors.textSecondary;
    ctx.font = "11px Inter, sans-serif";
    const rawOpName = node.operationName ?? "unknown";
    const opName =
      rawOpName.length > 22 ? rawOpName.slice(0, 19) + "..." : rawOpName;
    ctx.fillText(opName, pos.x, pos.y + NODE_RADIUS + 32);
  });

  ctx.restore();
}
