<script setup lang="ts">
/**
 * TfoClassicNodeGraph — legacy "classic card" network node graph.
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

interface GraphNode {
  id: string;
  name: string;
  type: string;
  status: string;
  ipAddress: string;
  hostname: string;
  region: string;
  zone: string;
  provider: string;
  cpuUsage: number;
  memoryUsage: number;
  latency: number;
  packetLoss: number;
  connections: number;
  uptime: number;
  networkIn: number;
  networkOut: number;
  // K8S fields
  kubernetesResourceType?: string;
  kubernetesNamespace?: string;
  kubernetesClusterName?: string;
  podIP?: string;
  serviceClusterIP?: string;
  parentId?: string;
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  status: string;
  protocol: string;
  port: number;
  latency: number;
  bandwidth: number;
  throughput: number;
  packetLoss: number;
  encrypted: boolean;
}

type NodeGraphLayout = 'hierarchical' | 'force' | 'grid';

const props = defineProps<{
  nodes: NetworkNode[];
  connections: NetworkConnection[];
}>();

const { t } = useI18n();
const appStore = useAppStore();
const canvasRef = ref<HTMLCanvasElement>();
const containerRef = ref<HTMLDivElement>();
const layout = ref<NodeGraphLayout>('hierarchical');

const scale = ref(1);
const offset = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const hoveredNode = ref<GraphNode | null>(null);
const tooltipPos = ref({ x: 0, y: 0 });
const showTooltip = ref(false);
let draggedNodeId: string | null = null;
const customPositions = new Map<string, { x: number; y: number }>();

// Modal state
const showZoomModal = ref(false);
const modalCanvasRef = ref<HTMLCanvasElement>();
const modalContainerRef = ref<HTMLDivElement>();
const modalScale = ref(0.8);
const modalOffset = ref({ x: 0, y: 0 });
const isModalDragging = ref(false);
const modalDragStart = ref({ x: 0, y: 0 });
const modalHoveredNode = ref<GraphNode | null>(null);
const modalTooltipPos = ref({ x: 0, y: 0 });
const showModalTooltip = ref(false);
let modalDraggedNodeId: string | null = null;
const modalCustomPositions = new Map<string, { x: number; y: number }>();

// Standardized node tooltip rows (rendered via the shared TfoTooltip surface).
function buildNodeRows(node: GraphNode): TfoTooltipRow[] {
  return [
    { label: t('monitoring.networkMap.tooltip.type'), value: node.type.replace('_', ' ') },
    { label: t('monitoring.networkMap.tooltip.status'), value: node.status, color: getStatusColor(node.status) },
    { label: t('monitoring.networkMap.tooltip.ipAddress'), value: node.ipAddress },
    { label: t('monitoring.networkMap.tooltip.hostname'), value: node.hostname },
    { label: t('monitoring.networkMap.tooltip.regionZone'), value: `${node.region} / ${node.zone}` },
    { label: t('monitoring.networkMap.tooltip.provider'), value: node.provider },
    { label: t('monitoring.networkMap.tooltip.cpuMemory'), value: `${node.cpuUsage}% / ${node.memoryUsage}%` },
    { label: t('monitoring.networkMap.tooltip.latency'), value: `${node.latency.toFixed(1)}ms` },
    { label: t('monitoring.networkMap.tooltip.packetLoss'), value: `${node.packetLoss.toFixed(2)}%`, color: node.packetLoss > 0 ? '#ef4444' : undefined },
    { label: t('monitoring.networkMap.tooltip.networkIo'), value: `${formatTraffic(node.networkIn)} / ${formatTraffic(node.networkOut)}` },
    { label: t('monitoring.networkMap.tooltip.connections'), value: node.connections.toLocaleString() },
    { label: t('monitoring.networkMap.tooltip.uptime'), value: `${node.uptime.toFixed(3)}%` },
  ];
}

// Device card dimensions
const NODE_WIDTH = 130;
const NODE_HEIGHT = 100;
const NODE_SPACING_X = 200;
const NODE_SPACING_Y = 170;
const ICON_SIZE = 36;

// Hierarchical tier ordering (top to bottom)
// K8S topology: external → ingress → service → pod → node
const DEVICE_ORDER: Record<string, number> = {
  external: 0, cdn: 0, dns: 0,
  firewall: 1, ingress: 1,
  load_balancer: 2,
  gateway: 3, router: 3, service: 3,
  switch: 4, server: 4, deployment: 4,
  pod: 5, container: 5, vm: 5,
  cache: 6, database: 6, queue: 6,
  namespace: 7,
};

// Device accent colours + icons now come from the shared `@/platform/charts/
// deviceIcons` module (single source of truth across the node-graph family).

const colors = computed(() => ({
  background: appStore.isDarkMode ? '#0f172a' : '#f8fafc',
  text: appStore.isDarkMode ? '#e5e7eb' : '#374151',
  textSecondary: appStore.isDarkMode ? '#9ca3af' : '#6b7280',
  textLight: appStore.isDarkMode ? '#64748b' : '#94a3b8',
  cardFill: appStore.isDarkMode ? '#1e293b' : '#ffffff',
  cardBorder: appStore.isDarkMode ? '#334155' : '#d1d5db',
  cardShadow: appStore.isDarkMode ? 'rgba(0,0,0,0.3)' : 'rgba(0,0,0,0.08)',
  healthy: '#22c55e',
  degraded: '#f59e0b',
  down: '#ef4444',
  maintenance: '#8b5cf6',
  unknown: '#6b7280',
  active: '#22c55e',
  connDegraded: '#f59e0b',
  connDown: '#ef4444',
  idle: '#6b7280',
}));

function getStatusColor(status: string): string {
  const map: Record<string, string> = {
    healthy: colors.value.healthy, degraded: colors.value.degraded,
    down: colors.value.down, maintenance: colors.value.maintenance,
    unknown: colors.value.unknown,
  };
  return map[status] || colors.value.unknown;
}

function getConnectionColor(status: string): string {
  const map: Record<string, string> = {
    active: colors.value.active, degraded: colors.value.connDegraded,
    down: colors.value.connDown, idle: colors.value.idle,
  };
  return map[status] || colors.value.idle;
}

function formatTraffic(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB/s`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(0)} MB/s`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(0)} KB/s`;
  return `${bytes} B/s`;
}

// ==================== Device icons (shared util) ====================

const deviceImages = new Map<string, HTMLImageElement>();
let iconsReady = false;

function loadDeviceIcons() {
  loadDeviceIconImages(getDeviceColor).then((imgs) => {
    imgs.forEach((img, type) => deviceImages.set(type, img));
    iconsReady = true;
    requestAnimationFrame(draw);
  });
}

// ==================== Graph Data ====================

const graphData = computed(() => {
  const gNodes: GraphNode[] = props.nodes.map(n => ({
    id: n.id, name: n.name, type: n.type, status: n.status,
    ipAddress: n.ipAddress, hostname: n.hostname, region: n.region,
    zone: n.zone, provider: n.provider,
    cpuUsage: n.metrics?.cpuUsage ?? 0, memoryUsage: n.metrics?.memoryUsage ?? 0,
    latency: n.metrics?.latency ?? 0, packetLoss: n.metrics?.packetLoss ?? 0,
    connections: n.metrics?.connections ?? 0, uptime: n.metrics?.uptime ?? 100,
    networkIn: n.metrics?.networkIn ?? 0, networkOut: n.metrics?.networkOut ?? 0,
  }));

  // Only include edges where both source AND target are visible
  const nodeIds = new Set(gNodes.map(n => n.id));
  const gEdges: GraphEdge[] = props.connections
    .filter(c => nodeIds.has(c.sourceNodeId) && nodeIds.has(c.targetNodeId))
    .map(c => ({
      id: c.id, source: c.sourceNodeId, target: c.targetNodeId,
      status: c.status, protocol: c.protocol, port: c.port,
      latency: c.latency, bandwidth: c.bandwidth,
      throughput: c.throughput, packetLoss: c.packetLoss,
      encrypted: c.encrypted,
    }));

  return { nodes: gNodes, edges: gEdges };
});

// Hit test for card bounding box
function isPointInNode(x: number, y: number, pos: { x: number; y: number }): boolean {
  const hw = NODE_WIDTH / 2;
  const hh = NODE_HEIGHT / 2;
  return x >= pos.x - hw && x <= pos.x + hw && y >= pos.y - hh && y <= pos.y + hh;
}

// ==================== Layout ====================

function calculatePositions(container: HTMLDivElement | undefined): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  const { nodes } = graphData.value;
  if (nodes.length === 0) return positions;

  const canvasWidth = container?.clientWidth || 1200;
  const canvasHeight = container?.clientHeight || 600;

  if (layout.value === 'hierarchical') {
    const tiers = new Map<number, GraphNode[]>();
    nodes.forEach(node => {
      const tier = DEVICE_ORDER[node.type] ?? 4;
      const group = tiers.get(tier) || [];
      group.push(node);
      tiers.set(tier, group);
    });

    const sortedTiers = [...tiers.entries()].sort((a, b) => a[0] - b[0]);
    let tierY = 100;
    sortedTiers.forEach(([, group]) => {
      const totalWidth = group.length * NODE_SPACING_X;
      let startX = (canvasWidth - totalWidth) / 2 + NODE_SPACING_X / 2;
      group.forEach(node => {
        positions.set(node.id, { x: startX, y: tierY });
        startX += NODE_SPACING_X;
      });
      tierY += NODE_SPACING_Y;
    });
  } else if (layout.value === 'force') {
    const centerX = canvasWidth / 2;
    const centerY = canvasHeight / 2;
    const radius = Math.min(canvasWidth, canvasHeight) * 0.35;
    const angleStep = (2 * Math.PI) / nodes.length;
    nodes.forEach((node, i) => {
      const angle = angleStep * i - Math.PI / 2;
      positions.set(node.id, { x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius });
    });
  } else {
    const cols = Math.ceil(Math.sqrt(nodes.length));
    const startX = Math.max(120, (canvasWidth - (cols - 1) * NODE_SPACING_X) / 2);
    nodes.forEach((node, i) => {
      positions.set(node.id, { x: startX + (i % cols) * NODE_SPACING_X, y: 100 + Math.floor(i / cols) * NODE_SPACING_Y });
    });
  }

  return positions;
}

const nodePositions = computed(() => calculatePositions(containerRef.value));
const modalNodePositions = computed(() => calculatePositions(modalContainerRef.value));

function mergePositions(base: Map<string, { x: number; y: number }>, overrides: Map<string, { x: number; y: number }>): Map<string, { x: number; y: number }> {
  if (overrides.size === 0) return base;
  const result = new Map(base);
  overrides.forEach((pos, id) => result.set(id, pos));
  return result;
}

// ==================== Drawing ====================

function drawDeviceCard(ctx: CanvasRenderingContext2D, node: GraphNode, pos: { x: number; y: number }, isHovered: boolean) {
  const x = pos.x;
  const y = pos.y;
  const hw = NODE_WIDTH / 2;
  const hh = NODE_HEIGHT / 2;
  const accentColor = getDeviceColor(node.type);
  const statusColor = getStatusColor(node.status);

  ctx.save();

  // Card shadow
  ctx.shadowColor = colors.value.cardShadow;
  ctx.shadowBlur = isHovered ? 12 : 4;
  ctx.shadowOffsetY = isHovered ? 4 : 2;

  // Card background
  ctx.beginPath();
  ctx.roundRect(x - hw, y - hh, NODE_WIDTH, NODE_HEIGHT, 8);
  ctx.fillStyle = colors.value.cardFill;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Card border
  ctx.strokeStyle = isHovered ? accentColor : colors.value.cardBorder;
  ctx.lineWidth = isHovered ? 2 : 1;
  ctx.stroke();

  // Top accent bar (3px)
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x - hw, y - hh, NODE_WIDTH, 4, [8, 8, 0, 0]);
  ctx.clip();
  ctx.fillStyle = accentColor;
  ctx.fillRect(x - hw, y - hh, NODE_WIDTH, 4);
  ctx.restore();

  // Status LED (top-right corner)
  const ledX = x + hw - 12;
  const ledY = y - hh + 14;
  ctx.beginPath();
  ctx.arc(ledX, ledY, 4, 0, 2 * Math.PI);
  ctx.fillStyle = statusColor;
  ctx.fill();
  // LED border
  ctx.strokeStyle = colors.value.cardFill;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pulsing ring for degraded/down
  if (node.status === 'degraded' || node.status === 'down') {
    ctx.beginPath();
    ctx.arc(ledX, ledY, 6.5, 0, 2 * Math.PI);
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.4;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Icon (centered, upper area of card) — prefer a real technology logo (cached,
  // offline) resolved from the node type + name, else the generic device icon.
  const iconY = y - hh + 10;
  const svcIcon = getNodeServiceIcon(node.type, node.name, repaint);
  const icon = svcIcon || (iconsReady ? deviceImages.get(node.type) : undefined);
  if (icon) {
    ctx.drawImage(icon, x - ICON_SIZE / 2, iconY, ICON_SIZE, ICON_SIZE);
  } else {
    // Fallback: device type initial letter
    ctx.fillStyle = accentColor;
    ctx.font = 'bold 20px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(node.type[0].toUpperCase(), x, iconY + ICON_SIZE / 2);
  }

  // Device name
  ctx.fillStyle = colors.value.text;
  ctx.font = 'bold 10px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const name = node.name.length > 16 ? node.name.slice(0, 13) + '...' : node.name;
  ctx.fillText(name, x, y + 12);

  // IP address
  ctx.fillStyle = colors.value.textSecondary;
  ctx.font = '8.5px "SF Mono", Monaco, Consolas, monospace';
  ctx.fillText(node.ipAddress, x, y + 24);

  // CPU / MEM mini bars (bottom of card)
  const barW = 35;
  const barH = 3;
  const barY = y + hh - 10;

  // CPU
  ctx.fillStyle = appStore.isDarkMode ? 'rgba(100,116,139,0.25)' : 'rgba(203,213,225,0.5)';
  ctx.fillRect(x - hw + 10, barY, barW, barH);
  const cpuColor = node.cpuUsage > 80 ? '#ef4444' : node.cpuUsage > 60 ? '#f59e0b' : '#22c55e';
  ctx.fillStyle = cpuColor;
  ctx.fillRect(x - hw + 10, barY, barW * (node.cpuUsage / 100), barH);

  // MEM
  ctx.fillStyle = appStore.isDarkMode ? 'rgba(100,116,139,0.25)' : 'rgba(203,213,225,0.5)';
  ctx.fillRect(x + hw - 10 - barW, barY, barW, barH);
  const memColor = node.memoryUsage > 80 ? '#ef4444' : node.memoryUsage > 60 ? '#f59e0b' : '#3b82f6';
  ctx.fillStyle = memColor;
  ctx.fillRect(x + hw - 10 - barW, barY, barW * (node.memoryUsage / 100), barH);

  // Bar labels (positioned above bars with more spacing)
  ctx.fillStyle = colors.value.textLight;
  ctx.font = '7px Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`CPU ${node.cpuUsage}%`, x - hw + 10, barY - 5);
  ctx.textAlign = 'right';
  ctx.fillText(`MEM ${node.memoryUsage}%`, x + hw - 10, barY - 5);

  // Type label below card
  ctx.fillStyle = accentColor;
  ctx.font = 'bold 8px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(node.type.replace('_', ' ').toUpperCase(), x, y + hh + 6);

  ctx.restore();
}

function drawConnection(ctx: CanvasRenderingContext2D, edge: GraphEdge, sourcePos: { x: number; y: number }, targetPos: { x: number; y: number }) {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist === 0) return;
  const nx = dx / dist;
  const ny = dy / dist;

  // Edge start/end from card boundaries
  const startX = sourcePos.x + nx * (NODE_WIDTH * 0.5 + 4);
  const startY = sourcePos.y + ny * (NODE_HEIGHT * 0.5 + 4);
  const endX = targetPos.x - nx * (NODE_WIDTH * 0.5 + 4);
  const endY = targetPos.y - ny * (NODE_HEIGHT * 0.5 + 4);

  const connColor = getConnectionColor(edge.status);
  const thickness = Math.max(1, Math.min(3.5, edge.throughput / 1500));

  // Draw line
  ctx.beginPath();
  ctx.strokeStyle = connColor;
  ctx.lineWidth = thickness;
  if (edge.status === 'down') ctx.setLineDash([6, 4]);
  else if (edge.status === 'idle') ctx.setLineDash([3, 3]);
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrow
  const arrowSize = 7;
  const angle = Math.atan2(endY - startY, endX - startX);
  ctx.beginPath();
  ctx.fillStyle = connColor;
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - arrowSize * Math.cos(angle - Math.PI / 6), endY - arrowSize * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(endX - arrowSize * Math.cos(angle + Math.PI / 6), endY - arrowSize * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  // Label pill
  const midX = (startX + endX) / 2;
  const midY = (startY + endY) / 2;
  const encPrefix = edge.encrypted ? 'TLS ' : '';
  const label = `${encPrefix}${edge.protocol.toUpperCase()}:${edge.port}  ${edge.latency.toFixed(1)}ms`;

  ctx.save();
  ctx.font = '8px Inter, system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 10;
  const pillH = 16;

  // Pill background
  ctx.fillStyle = appStore.isDarkMode ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.roundRect(midX - tw / 2, midY - pillH / 2, tw, pillH, 4);
  ctx.fill();
  ctx.strokeStyle = connColor;
  ctx.lineWidth = 0.6;
  ctx.stroke();

  // Label text
  ctx.fillStyle = connColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, midX, midY);
  ctx.restore();
}

function drawGraph(
  canvas: HTMLCanvasElement | undefined, container: HTMLDivElement | undefined,
  positions: Map<string, { x: number; y: number }>,
  currentOffset: { x: number; y: number }, currentScale: number,
  currentHoveredNode: GraphNode | null
) {
  if (!canvas || !container) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = colors.value.background;
  ctx.fillRect(0, 0, rect.width, rect.height);

  // Subtle grid pattern
  ctx.save();
  ctx.strokeStyle = appStore.isDarkMode ? 'rgba(51,65,85,0.2)' : 'rgba(226,232,240,0.4)';
  ctx.lineWidth = 0.5;
  const gridSize = 40;
  for (let gx = 0; gx < rect.width; gx += gridSize) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, rect.height); ctx.stroke();
  }
  for (let gy = 0; gy < rect.height; gy += gridSize) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(rect.width, gy); ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.translate(currentOffset.x, currentOffset.y);
  ctx.scale(currentScale, currentScale);

  const { nodes, edges } = graphData.value;

  // Region grouping boxes
  if (layout.value === 'hierarchical') {
    const regionNodes = new Map<string, { x: number; y: number }[]>();
    nodes.forEach(node => {
      const pos = positions.get(node.id);
      if (!pos) return;
      const list = regionNodes.get(node.region) || [];
      list.push(pos);
      regionNodes.set(node.region, list);
    });

    regionNodes.forEach((posList, region) => {
      if (posList.length < 2) return;
      const pad = NODE_WIDTH * 0.7;
      const padY = NODE_HEIGHT * 0.75;
      const minX = Math.min(...posList.map(p => p.x)) - pad;
      const maxX = Math.max(...posList.map(p => p.x)) + pad;
      const minY = Math.min(...posList.map(p => p.y)) - padY;
      const maxY = Math.max(...posList.map(p => p.y)) + padY + 20;

      ctx.fillStyle = appStore.isDarkMode ? 'rgba(30,41,59,0.2)' : 'rgba(241,245,249,0.4)';
      ctx.strokeStyle = appStore.isDarkMode ? 'rgba(71,85,105,0.3)' : 'rgba(203,213,225,0.5)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.roundRect(minX, minY, maxX - minX, maxY - minY, 10);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);

      // Region label
      ctx.fillStyle = colors.value.textLight;
      ctx.font = 'bold 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(region, minX + 10, minY + 8);
    });
  }

  // Draw connections
  edges.forEach(edge => {
    const sp = positions.get(edge.source);
    const tp = positions.get(edge.target);
    if (sp && tp) drawConnection(ctx, edge, sp, tp);
  });

  // Draw device cards
  nodes.forEach(node => {
    const pos = positions.get(node.id);
    if (!pos) return;
    drawDeviceCard(ctx, node, pos, currentHoveredNode?.id === node.id);
  });

  ctx.restore();
}

function draw() { drawGraph(canvasRef.value, containerRef.value, mergePositions(nodePositions.value, customPositions), offset.value, scale.value, hoveredNode.value); }
function drawModal() { drawGraph(modalCanvasRef.value, modalContainerRef.value, mergePositions(modalNodePositions.value, modalCustomPositions), modalOffset.value, modalScale.value, modalHoveredNode.value); }
// Repaint when an async-loaded service logo becomes available in the cache.
function repaint() { requestAnimationFrame(draw); if (showZoomModal.value) requestAnimationFrame(drawModal); }

// ==================== Mouse Handlers ====================

// Mouse handlers - supports both node dragging and canvas panning
function handleMouseDown(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;
  const positions = mergePositions(nodePositions.value, customPositions);

  let foundId: string | null = null;
  graphData.value.nodes.forEach(node => {
    const pos = positions.get(node.id);
    if (pos && isPointInNode(x, y, pos)) foundId = node.id;
  });

  if (foundId) {
    draggedNodeId = foundId;
    const pos = positions.get(foundId)!;
    dragStart.value = { x: x - pos.x, y: y - pos.y };
  } else {
    isDragging.value = true;
    dragStart.value = { x: e.clientX - offset.value.x, y: e.clientY - offset.value.y };
  }
}
function handleMouseMove(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;

  if (draggedNodeId) {
    customPositions.set(draggedNodeId, { x: x - dragStart.value.x, y: y - dragStart.value.y });
    showTooltip.value = false;
    draw();
    return;
  }

  if (isDragging.value) { offset.value = { x: e.clientX - dragStart.value.x, y: e.clientY - dragStart.value.y }; showTooltip.value = false; draw(); return; }

  const positions = mergePositions(nodePositions.value, customPositions);
  let found: GraphNode | null = null;
  graphData.value.nodes.forEach(node => {
    const pos = positions.get(node.id);
    if (pos && isPointInNode(x, y, pos)) found = node;
  });
  if (found !== hoveredNode.value) { hoveredNode.value = found; showTooltip.value = !!found; if (found) tooltipPos.value = { x: e.clientX, y: e.clientY }; draw(); }
  else if (found) tooltipPos.value = { x: e.clientX, y: e.clientY };
}
function handleMouseUp() { isDragging.value = false; draggedNodeId = null; }
function handleMouseLeave() { isDragging.value = false; draggedNodeId = null; showTooltip.value = false; }
function handleWheel(e: WheelEvent) { e.preventDefault(); scale.value = Math.max(0.2, Math.min(3, scale.value * (e.deltaY > 0 ? 0.9 : 1.1))); draw(); }
function zoomIn() { scale.value = Math.min(3, scale.value * 1.2); draw(); }
function zoomOut() { scale.value = Math.max(0.2, scale.value / 1.2); draw(); }

// Modal handlers - supports both node dragging and canvas panning
function handleModalMouseDown(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;
  const positions = mergePositions(modalNodePositions.value, modalCustomPositions);

  let foundId: string | null = null;
  graphData.value.nodes.forEach(node => {
    const pos = positions.get(node.id);
    if (pos && isPointInNode(x, y, pos)) foundId = node.id;
  });

  if (foundId) {
    modalDraggedNodeId = foundId;
    const pos = positions.get(foundId)!;
    modalDragStart.value = { x: x - pos.x, y: y - pos.y };
  } else {
    isModalDragging.value = true;
    modalDragStart.value = { x: e.clientX - modalOffset.value.x, y: e.clientY - modalOffset.value.y };
  }
}
function handleModalMouseMove(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;

  if (modalDraggedNodeId) {
    modalCustomPositions.set(modalDraggedNodeId, { x: x - modalDragStart.value.x, y: y - modalDragStart.value.y });
    showModalTooltip.value = false;
    drawModal();
    return;
  }

  if (isModalDragging.value) { modalOffset.value = { x: e.clientX - modalDragStart.value.x, y: e.clientY - modalDragStart.value.y }; showModalTooltip.value = false; drawModal(); return; }

  const positions = mergePositions(modalNodePositions.value, modalCustomPositions);
  let found: GraphNode | null = null;
  graphData.value.nodes.forEach(node => {
    const pos = positions.get(node.id);
    if (pos && isPointInNode(x, y, pos)) found = node;
  });
  if (found !== modalHoveredNode.value) { modalHoveredNode.value = found; showModalTooltip.value = !!found; if (found) modalTooltipPos.value = { x: e.clientX, y: e.clientY }; drawModal(); }
  else if (found) modalTooltipPos.value = { x: e.clientX, y: e.clientY };
}
function handleModalMouseUp() { isModalDragging.value = false; modalDraggedNodeId = null; }
function handleModalMouseLeave() { isModalDragging.value = false; modalDraggedNodeId = null; showModalTooltip.value = false; }
function handleModalWheel(e: WheelEvent) { e.preventDefault(); modalScale.value = Math.max(0.2, Math.min(3, modalScale.value * (e.deltaY > 0 ? 0.9 : 1.1))); drawModal(); }
function modalZoomIn() { modalScale.value = Math.min(3, modalScale.value * 1.2); drawModal(); }
function modalZoomOut() { modalScale.value = Math.max(0.2, modalScale.value / 1.2); drawModal(); }

function openZoomModal() { showZoomModal.value = true; modalScale.value = 0.8; modalOffset.value = { x: 0, y: 0 }; modalCustomPositions.clear(); nextTick(() => setTimeout(drawModal, 100)); }
function closeZoomModal() { showZoomModal.value = false; }

// ==================== Watchers & Lifecycle ====================

watch([() => props.nodes, () => props.connections, layout], () => { customPositions.clear(); modalCustomPositions.clear(); });
watch([() => props.nodes, () => props.connections, layout, () => appStore.isDarkMode], () => { requestAnimationFrame(draw); if (showZoomModal.value) requestAnimationFrame(drawModal); });
watch(showZoomModal, (v) => { if (v) nextTick(() => setTimeout(drawModal, 100)); });

onMounted(() => {
  loadDeviceIcons();
  requestAnimationFrame(draw);
  window.addEventListener('resize', draw);
});
onUnmounted(() => { window.removeEventListener('resize', draw); });
</script>

<template>
  <div class="node-graph-wrapper">
    <div class="layout-toolbar">
      <NButtonGroup
        size="small"
        class="layout-buttons"
      >
        <NButton
          :type="layout === 'hierarchical' ? 'primary' : 'default'"
          @click="layout = 'hierarchical'"
        >
          {{ t('monitoring.networkMap.layout.hierarchical') }}
        </NButton>
        <NButton
          :type="layout === 'force' ? 'primary' : 'default'"
          @click="layout = 'force'"
        >
          {{ t('monitoring.networkMap.layout.radial') }}
        </NButton>
        <NButton
          :type="layout === 'grid' ? 'primary' : 'default'"
          @click="layout = 'grid'"
        >
          {{ t('common.grid') }}
        </NButton>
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

      <!-- Tooltip -->
      <TfoTooltip
        :visible="showTooltip && !!hoveredNode"
        :x="tooltipPos.x - 1"
        :y="tooltipPos.y - 1"
        :offset="16"
        :title="hoveredNode?.name"
        :subtitle="hoveredNode ? hoveredNode.type.replace('_', ' ') : undefined"
        :accent-color="hoveredNode ? getStatusColor(hoveredNode.status) : undefined"
        :rows="hoveredNode ? buildNodeRows(hoveredNode) : []"
      />

      <!-- Legend -->
      <div
        class="legend legend-stacked"
        :class="{ 'light-theme': appStore.isDarkMode }"
      >
        <div class="legend-section">
          <span class="legend-title">{{ t('monitoring.networkMap.legend.statusLabel') }}</span>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: var(--tfo-status-healthy, #22c55e)"
            /><span>{{ t('monitoring.networkMap.status.healthy') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: var(--tfo-status-degraded, #f59e0b)"
            /><span>{{ t('monitoring.networkMap.status.degraded') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: var(--tfo-status-down, #ef4444)"
            /><span>{{ t('monitoring.networkMap.status.down') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: var(--tfo-status-maintenance, #8b5cf6)"
            /><span>{{ t('monitoring.networkMap.legend.maint') }}</span>
          </div>
        </div>
        <div class="legend-section">
          <span class="legend-title">{{ t('monitoring.networkMap.legend.linkLabel') }}</span>
          <div class="legend-item">
            <span
              class="legend-edge"
              style="background: var(--tfo-link-active, #22c55e)"
            /><span>{{ t('monitoring.networkMap.legend.active') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-edge"
              style="background: var(--tfo-link-degraded, #f59e0b)"
            /><span>{{ t('monitoring.networkMap.status.degraded') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-edge dashed"
              style="background: var(--tfo-link-down, #ef4444)"
            /><span>{{ t('monitoring.networkMap.status.down') }}</span>
          </div>
        </div>
        <div class="legend-section">
          <span class="legend-title">{{ t('monitoring.networkMap.legend.k8sLabel') }}</span>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #10b981"
            /><span>{{ t('monitoring.networkMap.type.pod') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #6366f1"
            /><span>{{ t('monitoring.networkMap.view.service') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #f59e0b"
            /><span>{{ t('monitoring.networkMap.legend.ingress') }}</span>
          </div>
          <div class="legend-item">
            <span
              class="legend-color"
              style="background: #3b82f6"
            /><span>{{ t('monitoring.networkMap.legend.node') }}</span>
          </div>
        </div>
      </div>

      <!-- Zoom Controls -->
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

    <!-- Fullscreen Modal -->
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
            <NButtonGroup
              size="small"
              class="modal-layout-buttons"
            >
              <NButton
                :type="layout === 'hierarchical' ? 'primary' : 'default'"
                @click="layout = 'hierarchical'"
              >
                Hierarchical
              </NButton>
              <NButton
                :type="layout === 'force' ? 'primary' : 'default'"
                @click="layout = 'force'"
              >
                Radial
              </NButton>
              <NButton
                :type="layout === 'grid' ? 'primary' : 'default'"
                @click="layout = 'grid'"
              >
                Grid
              </NButton>
            </NButtonGroup>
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
            :accent-color="modalHoveredNode ? getStatusColor(modalHoveredNode.status) : undefined"
            :rows="modalHoveredNode ? buildNodeRows(modalHoveredNode) : []"
          />
          <div
            class="graph-legend modal-legend"
            :class="{ 'light-theme': appStore.isDarkMode }"
          >
            <div class="legend-section">
              <span class="legend-title">{{ t('monitoring.networkMap.legend.statusLabel') }}</span>
              <div class="legend-item">
                <span
                  class="legend-color"
                  style="background: var(--tfo-status-healthy, #22c55e)"
                /><span>{{ t('monitoring.networkMap.status.healthy') }}</span>
              </div>
              <div class="legend-item">
                <span
                  class="legend-color"
                  style="background: var(--tfo-status-degraded, #f59e0b)"
                /><span>{{ t('monitoring.networkMap.status.degraded') }}</span>
              </div>
              <div class="legend-item">
                <span
                  class="legend-color"
                  style="background: var(--tfo-status-down, #ef4444)"
                /><span>{{ t('monitoring.networkMap.status.down') }}</span>
              </div>
              <div class="legend-item">
                <span
                  class="legend-color"
                  style="background: var(--tfo-status-maintenance, #8b5cf6)"
                /><span>{{ t('monitoring.networkMap.legend.maint') }}</span>
              </div>
            </div>
            <div class="legend-section">
              <span class="legend-title">{{ t('monitoring.networkMap.legend.linkLabel') }}</span>
              <div class="legend-item">
                <span
                  class="legend-edge"
                  style="background: var(--tfo-link-active, #22c55e)"
                /><span>{{ t('monitoring.networkMap.legend.active') }}</span>
              </div>
              <div class="legend-item">
                <span
                  class="legend-edge"
                  style="background: var(--tfo-link-degraded, #f59e0b)"
                /><span>{{ t('monitoring.networkMap.status.degraded') }}</span>
              </div>
              <div class="legend-item">
                <span
                  class="legend-edge dashed"
                  style="background: var(--tfo-link-down, #ef4444)"
                /><span>{{ t('monitoring.networkMap.status.down') }}</span>
              </div>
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
              </template>Zoom In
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
              </template>Zoom Out
            </NTooltip>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/network-map/components/NetworkNodeGraph.scss"></style>