<script setup lang="ts">
/**
 * TfoServiceNodeGraph — force-directed "service traffic" node graph. Each node is
 * a CIRCLE whose radius scales with traffic volume (networkIn + networkOut) and
 * whose coloured glow ring encodes health (healthy / degraded / down). Directed
 * edges are drawn grey with a width proportional to connection throughput. A rich
 * hover tooltip shows the node's traffic + health metrics, and three legends
 * (Status, Node Size, Edge Width) explain the encodings. Pan / zoom / drag +
 * fullscreen modal. Sibling of the classic card graph (TfoClassicNodeGraph); both
 * share the device-icon set from @/platform/charts/deviceIcons.
 *
 * @deprecated Legacy variant — superseded by the canonical `TfoGraphNode`
 * (APM-TRACES standard with Layered/Force/Grid tab rails). Kept per the TFO rule
 * that a Tfo* component is never deleted.
 */
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import { NButtonGroup, NButton, NTooltip, NModal } from 'naive-ui';
import type { NetworkNode, NetworkConnection } from '@/api/network-map';
import { useAppStore } from '@/store';
import TfoTooltip from '@/platform/components/overlays/TfoTooltip.vue';
import type { TfoTooltipRow } from '@/platform/components/overlays/TfoTooltip.vue';
import { getDeviceColor, loadDeviceIconImages } from '@/platform/charts/deviceIcons';
import { getNodeServiceIcon } from '@/platform/charts/serviceIcons';

interface SvcNode {
  id: string; name: string; type: string; status: string;
  ipAddress: string; hostname: string; region: string; zone: string; provider: string;
  cpuUsage: number; memoryUsage: number; latency: number; packetLoss: number;
  connections: number; uptime: number; networkIn: number; networkOut: number;
  volume: number; // networkIn + networkOut → node size
}
interface SvcEdge { id: string; source: string; target: string; status: string; throughput: number; latency: number; }

const props = defineProps<{ nodes: NetworkNode[]; connections: NetworkConnection[] }>();

const { t } = useI18n();
const appStore = useAppStore();

const canvasRef = ref<HTMLCanvasElement>();
const containerRef = ref<HTMLDivElement>();
const scale = ref(1);
const offset = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const hoveredNode = ref<SvcNode | null>(null);
const tooltipPos = ref({ x: 0, y: 0 });
const showTooltip = ref(false);
let draggedNodeId: string | null = null;
const customPositions = new Map<string, { x: number; y: number }>();

// Modal
const showZoomModal = ref(false);
const modalCanvasRef = ref<HTMLCanvasElement>();
const modalContainerRef = ref<HTMLDivElement>();
const modalScale = ref(0.9);
const modalOffset = ref({ x: 0, y: 0 });
const isModalDragging = ref(false);
const modalDragStart = ref({ x: 0, y: 0 });
const modalHoveredNode = ref<SvcNode | null>(null);
const modalTooltipPos = ref({ x: 0, y: 0 });
const showModalTooltip = ref(false);
let modalDraggedNodeId: string | null = null;
const modalCustomPositions = new Map<string, { x: number; y: number }>();

// Size bounds (px, at scale 1)
const R_MIN = 15;
const R_MAX = 46;
const EDGE_MIN = 1.5;
const EDGE_MAX = 8;

const colors = computed(() => ({
  background: appStore.isDarkMode ? '#0f172a' : '#ffffff',
  grid: appStore.isDarkMode ? 'rgba(51,65,85,0.18)' : 'rgba(226,232,240,0.5)',
  text: appStore.isDarkMode ? '#e5e7eb' : '#334155',
  nodeFill: appStore.isDarkMode ? '#1e293b' : '#ffffff',
  edge: appStore.isDarkMode ? 'rgba(148,163,184,0.42)' : 'rgba(148,163,184,0.55)',
  healthy: '#22c55e', degraded: '#f59e0b', down: '#ef4444',
  maintenance: '#8b5cf6', unknown: '#94a3b8',
}));

function statusColor(status: string): string {
  const m: Record<string, string> = {
    healthy: colors.value.healthy, degraded: colors.value.degraded,
    down: colors.value.down, maintenance: colors.value.maintenance, unknown: colors.value.unknown,
  };
  return m[status] || colors.value.unknown;
}

function formatTraffic(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(0)} KB`;
  return `${Math.round(bytes)} B`;
}

function buildNodeRows(node: SvcNode): TfoTooltipRow[] {
  return [
    { label: t('monitoring.networkMap.tooltip.type'), value: node.type.replace('_', ' ') },
    { label: t('monitoring.networkMap.tooltip.status'), value: node.status, color: statusColor(node.status) },
    { label: t('monitoring.networkMap.legend.volumeSent'), value: formatTraffic(node.networkOut) },
    { label: t('monitoring.networkMap.legend.volumeReceived'), value: formatTraffic(node.networkIn) },
    { label: t('monitoring.networkMap.tooltip.latency'), value: `${node.latency.toFixed(1)}ms` },
    { label: t('monitoring.networkMap.tooltip.packetLoss'), value: `${node.packetLoss.toFixed(2)}%`, color: node.packetLoss > 0 ? '#ef4444' : undefined },
    { label: t('monitoring.networkMap.tooltip.connections'), value: node.connections.toLocaleString() },
    { label: t('monitoring.networkMap.tooltip.cpuMemory'), value: `${node.cpuUsage}% / ${node.memoryUsage}%` },
    { label: t('monitoring.networkMap.tooltip.ipAddress'), value: node.ipAddress },
  ];
}

// ── Icons (shared) ───────────────────────────────────────────────────────────
const deviceImages = new Map<string, HTMLImageElement>();
let iconsReady = false;
function loadIcons() {
  loadDeviceIconImages(getDeviceColor).then((imgs) => {
    imgs.forEach((img, type) => deviceImages.set(type, img));
    iconsReady = true;
    requestAnimationFrame(draw);
  });
}

// ── Graph data ────────────────────────────────────────────────────────────────
const graphData = computed(() => {
  const nodes: SvcNode[] = props.nodes.map((n) => {
    const inB = n.metrics?.networkIn ?? 0;
    const outB = n.metrics?.networkOut ?? 0;
    return {
      id: n.id, name: n.name, type: n.type, status: n.status,
      ipAddress: n.ipAddress, hostname: n.hostname, region: n.region, zone: n.zone, provider: n.provider,
      cpuUsage: n.metrics?.cpuUsage ?? 0, memoryUsage: n.metrics?.memoryUsage ?? 0,
      latency: n.metrics?.latency ?? 0, packetLoss: n.metrics?.packetLoss ?? 0,
      connections: n.metrics?.connections ?? 0, uptime: n.metrics?.uptime ?? 100,
      networkIn: inB, networkOut: outB, volume: inB + outB,
    };
  });
  const ids = new Set(nodes.map((n) => n.id));
  const edges: SvcEdge[] = props.connections
    .filter((c) => ids.has(c.sourceNodeId) && ids.has(c.targetNodeId))
    .map((c) => ({ id: c.id, source: c.sourceNodeId, target: c.targetNodeId, status: c.status, throughput: c.throughput, latency: c.latency }));
  return { nodes, edges };
});

const volBounds = computed(() => {
  const vs = graphData.value.nodes.map((n) => n.volume);
  return { min: Math.min(...vs, 0), max: Math.max(...vs, 1) };
});
const tpBounds = computed(() => {
  const ts = graphData.value.edges.map((e) => e.throughput);
  return { min: Math.min(...ts, 0), max: Math.max(...ts, 1) };
});

function radiusOf(node: SvcNode): number {
  const { min, max } = volBounds.value;
  if (max <= min) return (R_MIN + R_MAX) / 2;
  const t01 = Math.sqrt((node.volume - min) / (max - min)); // area-ish scaling
  return R_MIN + (R_MAX - R_MIN) * t01;
}
function edgeWidth(tp: number): number {
  const { min, max } = tpBounds.value;
  if (max <= min) return (EDGE_MIN + EDGE_MAX) / 2;
  return EDGE_MIN + (EDGE_MAX - EDGE_MIN) * ((tp - min) / (max - min));
}

// ── Force layout (computed once per data/size change, cached) ─────────────────
const sizeVersion = ref(0);
function computeLayout(container: HTMLDivElement | undefined): Map<string, { x: number; y: number }> {
  const { nodes, edges } = graphData.value;
  const positions = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return positions;
  const w = container?.clientWidth || 1200;
  const h = container?.clientHeight || 620;
  // Reserve a bottom band so nodes never settle under the bottom overlays — the
  // status legend (bottom-left) and the node-size/edge-width legend (bottom-right).
  // (.node-graph-canvas is a <canvas>, so CSS padding can't reserve this — the
  // layout must, by centring within the reduced height and pulling toward it.)
  const BOTTOM_RESERVE = 96;
  const effH = Math.max(220, h - BOTTOM_RESERVE);
  const cy = effH / 2;
  const n = nodes.length;
  const iters = n > 160 ? 90 : 220;

  interface P { x: number; y: number; vx: number; vy: number; }
  const p = new Map<string, P>();
  nodes.forEach((nd, i) => {
    const a = (2 * Math.PI * i) / n;
    const rad = Math.min(w, effH) * 0.32;
    p.set(nd.id, { x: w / 2 + Math.cos(a) * rad, y: cy + Math.sin(a) * rad, vx: 0, vy: 0 });
  });

  const kRep = 7200;
  const kSpring = 0.022;
  const springLen = 165;
  const centerPull = 0.012;
  for (let it = 0; it < iters; it++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = p.get(nodes[i].id)!; const b = p.get(nodes[j].id)!;
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy || 1; const d = Math.sqrt(d2);
        const minD = radiusOf(nodes[i]) + radiusOf(nodes[j]) + 28;
        let f = kRep / d2;
        if (d < minD) f += (minD - d) * 0.09;
        const fx = (dx / d) * f, fy = (dy / d) * f;
        a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
      }
    }
    for (const e of edges) {
      const a = p.get(e.source); const b = p.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1;
      const f = kSpring * (d - springLen);
      const fx = (dx / d) * f, fy = (dy / d) * f;
      a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
    }
    for (const nd of nodes) {
      const pt = p.get(nd.id)!;
      pt.vx += (w / 2 - pt.x) * centerPull;
      pt.vy += (cy - pt.y) * centerPull;
      pt.vx *= 0.85; pt.vy *= 0.85;
      pt.x += Math.max(-34, Math.min(34, pt.vx));
      pt.y += Math.max(-34, Math.min(34, pt.vy));
    }
  }
  p.forEach((pt, id) => positions.set(id, { x: pt.x, y: pt.y }));
  return positions;
}

const nodePositions = computed(() => { void sizeVersion.value; return computeLayout(containerRef.value); });
const modalNodePositions = computed(() => { void sizeVersion.value; void showZoomModal.value; return computeLayout(modalContainerRef.value); });

function mergePositions(base: Map<string, { x: number; y: number }>, overrides: Map<string, { x: number; y: number }>): Map<string, { x: number; y: number }> {
  if (overrides.size === 0) return base;
  const result = new Map(base);
  overrides.forEach((pos, id) => result.set(id, pos));
  return result;
}

function nodeAt(x: number, y: number, positions: Map<string, { x: number; y: number }>): SvcNode | null {
  let found: SvcNode | null = null;
  for (const nd of graphData.value.nodes) {
    const pos = positions.get(nd.id);
    if (!pos) continue;
    const r = radiusOf(nd);
    if ((x - pos.x) ** 2 + (y - pos.y) ** 2 <= r * r) found = nd;
  }
  return found;
}

// ── Drawing ───────────────────────────────────────────────────────────────────
function drawEdge(ctx: CanvasRenderingContext2D, edge: SvcEdge, sp: { x: number; y: number }, tp: { x: number; y: number }, sr: number, tr: number) {
  const dx = tp.x - sp.x, dy = tp.y - sp.y;
  const dist = Math.hypot(dx, dy); if (dist === 0) return;
  const nx = dx / dist, ny = dy / dist;
  const sx = sp.x + nx * (sr + 2), sy = sp.y + ny * (sr + 2);
  const ex = tp.x - nx * (tr + 8), ey = tp.y - ny * (tr + 8);
  const w = edgeWidth(edge.throughput);

  ctx.beginPath();
  ctx.strokeStyle = colors.value.edge;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  if (edge.status === 'down') ctx.setLineDash([7, 5]);
  ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.setLineDash([]);

  // Arrowhead
  const a = Math.atan2(ey - sy, ex - sx);
  const ah = Math.max(7, w + 4);
  ctx.beginPath();
  ctx.fillStyle = colors.value.edge;
  ctx.moveTo(ex, ey);
  ctx.lineTo(ex - ah * Math.cos(a - Math.PI / 6), ey - ah * Math.sin(a - Math.PI / 6));
  ctx.lineTo(ex - ah * Math.cos(a + Math.PI / 6), ey - ah * Math.sin(a + Math.PI / 6));
  ctx.closePath(); ctx.fill();
}

function drawNode(ctx: CanvasRenderingContext2D, node: SvcNode, pos: { x: number; y: number }, isHovered: boolean) {
  const r = radiusOf(node);
  const sc = statusColor(node.status);

  // Glow ring
  ctx.save();
  ctx.shadowColor = sc;
  ctx.shadowBlur = isHovered ? 22 : 13;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, 2 * Math.PI);
  ctx.lineWidth = isHovered ? 4 : 3;
  ctx.strokeStyle = sc;
  ctx.stroke();
  ctx.restore();

  // Fill
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, 2 * Math.PI);
  ctx.fillStyle = colors.value.nodeFill;
  ctx.fill();
  // crisp inner ring
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = sc;
  ctx.stroke();

  // Icon — prefer a real technology logo (cached, offline), resolved from the
  // node's type + name (language / datastore / k8s / cloud / cicd / devops …);
  // fall back to the generic device icon, then to the type initial.
  const ir = r * 1.05;
  const svcIcon = getNodeServiceIcon(node.type, node.name, repaint);
  const icon = svcIcon || (iconsReady ? deviceImages.get(node.type) : undefined);
  if (icon) {
    ctx.drawImage(icon, pos.x - ir / 2, pos.y - ir / 2, ir, ir);
  } else {
    ctx.fillStyle = sc;
    ctx.font = `bold ${Math.round(r * 0.8)}px Inter, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(node.type[0]?.toUpperCase() ?? '?', pos.x, pos.y);
  }

  // Label to the right of the node
  ctx.fillStyle = colors.value.text;
  ctx.font = '12px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const name = node.name.length > 26 ? node.name.slice(0, 24) + '…' : node.name;
  ctx.fillText(name, pos.x + r + 7, pos.y);
}

function drawGraph(
  canvas: HTMLCanvasElement | undefined, container: HTMLDivElement | undefined,
  positions: Map<string, { x: number; y: number }>,
  currentOffset: { x: number; y: number }, currentScale: number, currentHovered: SvcNode | null,
) {
  if (!canvas || !container) return;
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width * dpr; canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`; canvas.style.height = `${rect.height}px`;
  ctx.scale(dpr, dpr);

  ctx.fillStyle = colors.value.background;
  ctx.fillRect(0, 0, rect.width, rect.height);

  ctx.save();
  ctx.translate(currentOffset.x, currentOffset.y);
  ctx.scale(currentScale, currentScale);

  const { nodes, edges } = graphData.value;
  edges.forEach((e) => {
    const sp = positions.get(e.source); const tp = positions.get(e.target);
    if (!sp || !tp) return;
    const sn = nodes.find((n) => n.id === e.source); const tn = nodes.find((n) => n.id === e.target);
    if (!sn || !tn) return;
    drawEdge(ctx, e, sp, tp, radiusOf(sn), radiusOf(tn));
  });
  // nodes on top, hovered last
  nodes.forEach((node) => {
    const pos = positions.get(node.id); if (!pos) return;
    if (currentHovered?.id === node.id) return;
    drawNode(ctx, node, pos, false);
  });
  if (currentHovered) {
    const pos = positions.get(currentHovered.id);
    if (pos) drawNode(ctx, currentHovered, pos, true);
  }
  ctx.restore();
}

function draw() { drawGraph(canvasRef.value, containerRef.value, mergePositions(nodePositions.value, customPositions), offset.value, scale.value, hoveredNode.value); }
function drawModal() { drawGraph(modalCanvasRef.value, modalContainerRef.value, mergePositions(modalNodePositions.value, modalCustomPositions), modalOffset.value, modalScale.value, modalHoveredNode.value); }
// Repaint when an async-loaded service logo becomes available in the cache.
function repaint() { requestAnimationFrame(draw); if (showZoomModal.value) requestAnimationFrame(drawModal); }

// ── Mouse / zoom ──────────────────────────────────────────────────────────────
function handleMouseDown(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect(); if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;
  const positions = mergePositions(nodePositions.value, customPositions);
  const hit = nodeAt(x, y, positions);
  if (hit) { draggedNodeId = hit.id; const pos = positions.get(hit.id)!; dragStart.value = { x: x - pos.x, y: y - pos.y }; }
  else { isDragging.value = true; dragStart.value = { x: e.clientX - offset.value.x, y: e.clientY - offset.value.y }; }
}
function handleMouseMove(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect(); if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;
  if (draggedNodeId) { customPositions.set(draggedNodeId, { x: x - dragStart.value.x, y: y - dragStart.value.y }); showTooltip.value = false; draw(); return; }
  if (isDragging.value) { offset.value = { x: e.clientX - dragStart.value.x, y: e.clientY - dragStart.value.y }; showTooltip.value = false; draw(); return; }
  const found = nodeAt(x, y, mergePositions(nodePositions.value, customPositions));
  if (found !== hoveredNode.value) { hoveredNode.value = found; showTooltip.value = !!found; if (found) tooltipPos.value = { x: e.clientX, y: e.clientY }; draw(); }
  else if (found) tooltipPos.value = { x: e.clientX, y: e.clientY };
}
function handleMouseUp() { isDragging.value = false; draggedNodeId = null; }
function handleMouseLeave() { isDragging.value = false; draggedNodeId = null; showTooltip.value = false; }
function handleWheel(e: WheelEvent) { e.preventDefault(); scale.value = Math.max(0.2, Math.min(3, scale.value * (e.deltaY > 0 ? 0.9 : 1.1))); draw(); }
function zoomIn() { scale.value = Math.min(3, scale.value * 1.2); draw(); }
function zoomOut() { scale.value = Math.max(0.2, scale.value / 1.2); draw(); }

function handleModalMouseDown(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect(); if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;
  const positions = mergePositions(modalNodePositions.value, modalCustomPositions);
  const hit = nodeAt(x, y, positions);
  if (hit) { modalDraggedNodeId = hit.id; const pos = positions.get(hit.id)!; modalDragStart.value = { x: x - pos.x, y: y - pos.y }; }
  else { isModalDragging.value = true; modalDragStart.value = { x: e.clientX - modalOffset.value.x, y: e.clientY - modalOffset.value.y }; }
}
function handleModalMouseMove(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect(); if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;
  if (modalDraggedNodeId) { modalCustomPositions.set(modalDraggedNodeId, { x: x - modalDragStart.value.x, y: y - modalDragStart.value.y }); showModalTooltip.value = false; drawModal(); return; }
  if (isModalDragging.value) { modalOffset.value = { x: e.clientX - modalDragStart.value.x, y: e.clientY - modalDragStart.value.y }; showModalTooltip.value = false; drawModal(); return; }
  const found = nodeAt(x, y, mergePositions(modalNodePositions.value, modalCustomPositions));
  if (found !== modalHoveredNode.value) { modalHoveredNode.value = found; showModalTooltip.value = !!found; if (found) modalTooltipPos.value = { x: e.clientX, y: e.clientY }; drawModal(); }
  else if (found) modalTooltipPos.value = { x: e.clientX, y: e.clientY };
}
function handleModalMouseUp() { isModalDragging.value = false; modalDraggedNodeId = null; }
function handleModalMouseLeave() { isModalDragging.value = false; modalDraggedNodeId = null; showModalTooltip.value = false; }
function handleModalWheel(e: WheelEvent) { e.preventDefault(); modalScale.value = Math.max(0.2, Math.min(3, modalScale.value * (e.deltaY > 0 ? 0.9 : 1.1))); drawModal(); }
function modalZoomIn() { modalScale.value = Math.min(3, modalScale.value * 1.2); drawModal(); }
function modalZoomOut() { modalScale.value = Math.max(0.2, modalScale.value / 1.2); drawModal(); }

function openZoomModal() { showZoomModal.value = true; modalScale.value = 0.9; modalOffset.value = { x: 0, y: 0 }; modalCustomPositions.clear(); nextTick(() => setTimeout(drawModal, 100)); }
function closeZoomModal() { showZoomModal.value = false; }

// ── Lifecycle ─────────────────────────────────────────────────────────────────
watch([() => props.nodes, () => props.connections], () => { customPositions.clear(); modalCustomPositions.clear(); });
watch([() => props.nodes, () => props.connections, () => appStore.isDarkMode], () => { requestAnimationFrame(draw); if (showZoomModal.value) requestAnimationFrame(drawModal); });
watch(showZoomModal, (v) => { if (v) nextTick(() => setTimeout(drawModal, 100)); });

function onResize() { sizeVersion.value++; requestAnimationFrame(draw); }
onMounted(() => { loadIcons(); requestAnimationFrame(draw); window.addEventListener('resize', onResize); });
onUnmounted(() => { window.removeEventListener('resize', onResize); });

// Legend sample values
const sizeLegend = computed(() => ({ min: formatTraffic(volBounds.value.min), max: formatTraffic(volBounds.value.max) }));
</script>

<template>
  <div class="node-graph-wrapper tfo-service-node-graph">
    <div class="layout-toolbar">
      <NButtonGroup size="small">
        <NTooltip placement="bottom">
          <template #trigger>
            <NButton @click="openZoomModal">
              <template #icon>
                <TfoIcon
                  icon="carbon:fit-to-screen"
                  :width="14"
                  :height="14"
                />
              </template>
            </NButton>
          </template>
          {{ t('monitoring.networkMap.expandFullscreen') }}
        </NTooltip>
      </NButtonGroup>
    </div>

    <div
      ref="containerRef"
      class="node-graph-container"
    >
      <canvas
        ref="canvasRef"
        class="node-graph-canvas"
        @mousedown="handleMouseDown"
        @mousemove="handleMouseMove"
        @mouseup="handleMouseUp"
        @mouseleave="handleMouseLeave"
        @wheel="handleWheel"
      />

      <TfoTooltip
        :visible="showTooltip && !!hoveredNode"
        :x="tooltipPos.x - 1"
        :y="tooltipPos.y - 1"
        :offset="16"
        :title="hoveredNode?.name"
        :subtitle="hoveredNode ? hoveredNode.type.replace('_', ' ') : undefined"
        :accent-color="hoveredNode ? statusColor(hoveredNode.status) : undefined"
        :rows="hoveredNode ? buildNodeRows(hoveredNode) : []"
      />

      <!-- Status legend (bottom-left) -->
      <div
        class="legend legend-stacked svc-status-legend"
        :class="{ 'light-theme': appStore.isDarkMode }"
      >
        <div class="legend-section">
          <span class="legend-title">{{ t('monitoring.networkMap.legend.statusLabel') }}</span>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #22c55e"
            /><span>{{ t('monitoring.networkMap.status.healthy') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #f59e0b"
            /><span>{{ t('monitoring.networkMap.status.degraded') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #ef4444"
            /><span>{{ t('monitoring.networkMap.status.down') }}</span>
          </div>
        </div>
      </div>

      <!-- Node-size + edge-width legend (bottom-right) -->
      <div
        class="svc-encoding-legend"
        :class="{ 'light-theme': appStore.isDarkMode }"
      >
        <div class="svc-enc-row">
          <span class="svc-enc-label">{{ t('monitoring.networkMap.legend.nodeSize') }}</span>
          <span class="svc-enc-dots">
            <span class="svc-dot svc-dot--sm" />
            <span class="svc-dot svc-dot--lg" />
          </span>
          <span class="svc-enc-minmax">{{ sizeLegend.min }} – {{ sizeLegend.max }}</span>
        </div>
        <div class="svc-enc-row">
          <span class="svc-enc-label">{{ t('monitoring.networkMap.legend.edgeWidth') }}</span>
          <span class="svc-enc-bars">
            <span class="svc-bar svc-bar--sm" />
            <span class="svc-bar svc-bar--lg" />
          </span>
        </div>
      </div>

      <div
        class="graph-zoom-controls"
        :class="{ 'light-theme': appStore.isDarkMode }"
      >
        <NTooltip>
          <template #trigger>
            <NButton
              quaternary
              size="small"
              @click="zoomIn"
            >
              <template #icon>
                <TfoIcon icon="carbon:zoom-in" />
              </template>
            </NButton>
          </template>{{ t('monitoring.networkMap.zoomIn') }}
        </NTooltip>
        <NTooltip>
          <template #trigger>
            <NButton
              quaternary
              size="small"
              @click="zoomOut"
            >
              <template #icon>
                <TfoIcon icon="carbon:zoom-out" />
              </template>
            </NButton>
          </template>{{ t('monitoring.networkMap.zoomOut') }}
        </NTooltip>
      </div>
    </div>

    <NModal
      v-model:show="showZoomModal"
      preset="card"
      class="node-graph-zoom-modal"
      :style="{ width: '95vw', height: '90vh', maxWidth: '1800px' }"
      :bordered="false"
      :closable="false"
      size="huge"
    >
      <template #header>
        <div class="modal-header">
          <div class="modal-title-section">
            <TfoIcon
              icon="carbon:network-4"
              class="modal-title-icon"
            />
            <span class="modal-title">{{ t('monitoring.networkMap.topologyMapTitle') }}</span>
            <span class="modal-subtitle">{{ t('monitoring.networkMap.devicesConnections', { d: graphData.nodes.length, c: graphData.edges.length }) }}</span>
          </div>
          <div class="modal-actions">
            <NButton
              text
              class="close-btn"
              @click="closeZoomModal"
            >
              <template #icon>
                <TfoIcon
                  icon="carbon:close"
                  :width="20"
                  :height="20"
                />
              </template>
            </NButton>
          </div>
        </div>
      </template>
      <div class="modal-content">
        <div
          ref="modalContainerRef"
          class="modal-graph-container"
        >
          <canvas
            ref="modalCanvasRef"
            class="modal-graph-canvas"
            @mousedown="handleModalMouseDown"
            @mousemove="handleModalMouseMove"
            @mouseup="handleModalMouseUp"
            @mouseleave="handleModalMouseLeave"
            @wheel="handleModalWheel"
          />
          <TfoTooltip
            :visible="showModalTooltip && !!modalHoveredNode"
            :x="modalTooltipPos.x - 1"
            :y="modalTooltipPos.y - 1"
            :offset="16"
            :title="modalHoveredNode?.name"
            :subtitle="modalHoveredNode ? modalHoveredNode.type.replace('_', ' ') : undefined"
            :accent-color="modalHoveredNode ? statusColor(modalHoveredNode.status) : undefined"
            :rows="modalHoveredNode ? buildNodeRows(modalHoveredNode) : []"
          />
          <div
            class="svc-encoding-legend modal-legend"
            :class="{ 'light-theme': appStore.isDarkMode }"
          >
            <div class="svc-enc-row">
              <span class="svc-enc-label">{{ t('monitoring.networkMap.legend.nodeSize') }}</span>
              <span class="svc-enc-dots">
                <span class="svc-dot svc-dot--sm" />
                <span class="svc-dot svc-dot--lg" />
              </span>
              <span class="svc-enc-minmax">{{ sizeLegend.min }} – {{ sizeLegend.max }}</span>
            </div>
            <div class="svc-enc-row">
              <span class="svc-enc-label">{{ t('monitoring.networkMap.legend.edgeWidth') }}</span>
              <span class="svc-enc-bars">
                <span class="svc-bar svc-bar--sm" />
                <span class="svc-bar svc-bar--lg" />
              </span>
            </div>
          </div>
          <div
            class="graph-zoom-controls modal-zoom-controls"
            :class="{ 'light-theme': appStore.isDarkMode }"
          >
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  size="small"
                  @click="modalZoomIn"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:zoom-in" />
                  </template>
                </NButton>
              </template>{{ t('monitoring.networkMap.zoomIn') }}
            </NTooltip>
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  size="small"
                  @click="modalZoomOut"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:zoom-out" />
                  </template>
                </NButton>
              </template>{{ t('monitoring.networkMap.zoomOut') }}
            </NTooltip>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-service-node-graph.scss"></style>
