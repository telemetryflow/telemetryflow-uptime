<script setup lang="ts">
/**
 * TfoNodeGraph — LEGACY / "classic" point-to-point topology / "neural" node
 * graph (also exported as TfoNodeGraphClassic). Canvas-drawn nodes + curved
 * glowing edges with animated flow dots, NODE and EDGE hover tooltips, fit-to-
 * canvas, top-right vertical zoom, bottom-left vertical legend, NModal expand.
 *
 * @deprecated Superseded by the canonical `TfoGraphNode` (APM-TRACES standard
 * with Layered/Force/Grid tab rails). Build new surfaces on TfoGraphNode; this
 * is kept per the TFO rule that a Tfo* component is never deleted.
 */
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import { NModal } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTooltip from "@/platform/components/overlays/TfoTooltip.vue";
import type { TfoTooltipRow } from "@/platform/components/overlays/TfoTooltip.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { storeToRefs } from "pinia";
import {
  computeLayout,
  fitTransform,
  drawGraph,
  findNodeAtPoint,
  findEdgeAtPoint,
  STATUS_COLOR,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLayout,
  type PlacedNode,
  type ViewTransform,
  type LayoutMode,
} from "./nodeGraphRenderer";

interface Props {
  nodes: NodeGraphNode[];
  edges: NodeGraphEdge[];
  title?: string;
  icon?: string;
  height?: number | string;
  loading?: boolean;
  layoutMode?: LayoutMode;
  emptyText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  title: "Topology",
  icon: "carbon:network-3",
  height: 460,
  loading: false,
  layoutMode: "force",
  emptyText: "No topology data",
});

const emit = defineEmits<{
  "node-click": [node: NodeGraphNode];
  "edge-click": [edge: NodeGraphEdge];
}>();

const { resolvedTheme } = storeToRefs(useLayoutStore());
const isDark = computed(() => resolvedTheme.value === "dark");

const heightPx = computed(() =>
  typeof props.height === "number" ? `${props.height}px` : props.height,
);

// ── Layout (recomputed when the graph model changes) ─────────────────────────
let layout: GraphLayout = { nodes: [], index: new Map() };
const LAYOUT_W = 900;
const LAYOUT_H = 600;

function rebuildLayout() {
  layout = computeLayout(props.nodes, props.edges, LAYOUT_W, LAYOUT_H, props.layoutMode);
}

// ── Inline canvas ────────────────────────────────────────────────────────────
const containerRef = ref<HTMLElement | null>(null);
const canvasRef = ref<HTMLCanvasElement | null>(null);
const transform = ref<ViewTransform>({ scale: 1, offsetX: 0, offsetY: 0 });

// ── Modal canvas ─────────────────────────────────────────────────────────────
const showModal = ref(false);
const modalContainerRef = ref<HTMLElement | null>(null);
const modalCanvasRef = ref<HTMLCanvasElement | null>(null);
const modalTransform = ref<ViewTransform>({ scale: 1, offsetX: 0, offsetY: 0 });

// ── Hover / tooltip ──────────────────────────────────────────────────────────
const hoverNodeId = ref<string | null>(null);
const hoverEdgeIndex = ref<number | null>(null);
const tip = ref({ visible: false, x: 0, y: 0, title: "", subtitle: "", accent: "", rows: [] as TfoTooltipRow[] });

let phase = 0;
let raf = 0;

function fitInlineView() {
  const el = containerRef.value;
  if (!el) return;
  transform.value = fitTransform(layout.nodes, el.clientWidth, el.clientHeight);
}
function fitModalView() {
  const el = modalContainerRef.value;
  if (!el) return;
  modalTransform.value = fitTransform(layout.nodes, el.clientWidth, el.clientHeight);
}

function drawTo(canvas: HTMLCanvasElement | null, container: HTMLElement | null, t: ViewTransform) {
  if (!canvas || !container) return;
  const dpr = window.devicePixelRatio || 1;
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  drawGraph(ctx, {
    layout,
    edges: props.edges,
    transform: t,
    hoverNodeId: hoverNodeId.value,
    hoverEdgeIndex: hoverEdgeIndex.value,
    phase,
    isDark: isDark.value,
  });
}

function fitAndDraw() {
  fitInlineView();
  drawTo(canvasRef.value, containerRef.value, transform.value);
}

function loop() {
  phase = (phase + 0.006) % 1;
  drawTo(canvasRef.value, containerRef.value, transform.value);
  if (showModal.value) drawTo(modalCanvasRef.value, modalContainerRef.value, modalTransform.value);
  raf = requestAnimationFrame(loop);
}

// ── Pointer interaction (shared by inline + modal) ───────────────────────────
function makeHandlers(
  getCanvas: () => HTMLCanvasElement | null,
  getTransform: () => ViewTransform,
  setTransform: (t: ViewTransform) => void,
) {
  let panning = false;
  let dragNode: PlacedNode | null = null;
  let last = { x: 0, y: 0 };
  let moved = 0;

  function localXY(e: MouseEvent): [number, number] {
    const rect = getCanvas()!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  function onMove(e: MouseEvent) {
    const canvas = getCanvas();
    if (!canvas) return;
    const t = getTransform();
    // Drag a single node freely (world Δ = screen Δ / scale).
    if (dragNode) {
      dragNode.x += (e.clientX - last.x) / t.scale;
      dragNode.y += (e.clientY - last.y) / t.scale;
      dragNode.vx = 0;
      dragNode.vy = 0;
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      canvas.style.cursor = "grabbing";
      tip.value.visible = false;
      return;
    }
    // Pan the whole view.
    if (panning) {
      setTransform({ ...t, offsetX: t.offsetX + (e.clientX - last.x), offsetY: t.offsetY + (e.clientY - last.y) });
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      return;
    }
    const [sx, sy] = localXY(e);
    const node = findNodeAtPoint(layout, sx, sy, t);
    if (node) {
      hoverNodeId.value = node.id;
      hoverEdgeIndex.value = null;
      tip.value = {
        visible: true,
        x: e.clientX,
        y: e.clientY,
        title: node.label,
        subtitle: node.kind ?? "",
        accent: STATUS_COLOR[(node.status ?? "unknown") as keyof typeof STATUS_COLOR],
        rows: node.meta ?? [],
      };
      canvas.style.cursor = "pointer";
      return;
    }
    const ei = findEdgeAtPoint(layout, props.edges, sx, sy, t);
    if (ei != null) {
      const e2 = props.edges[ei];
      hoverEdgeIndex.value = ei;
      hoverNodeId.value = null;
      const rows: TfoTooltipRow[] =
        e2.meta ?? [
          ...(e2.throughputBps != null ? [{ label: "Throughput", value: fmtbps(e2.throughputBps) }] : []),
          ...(e2.utilization != null ? [{ label: "Utilization", value: `${e2.utilization.toFixed(0)}%`, color: utilColor(e2.utilization) }] : []),
          ...(e2.latencyMs != null ? [{ label: "Latency", value: `${e2.latencyMs} ms` }] : []),
          ...(e2.packetLoss != null ? [{ label: "Packet loss", value: `${e2.packetLoss}%` }] : []),
          ...(e2.protocol ? [{ label: "Protocol", value: e2.protocol }] : []),
        ];
      tip.value = {
        visible: true,
        x: e.clientX,
        y: e.clientY,
        title: `${nodeLabel(e2.source)} → ${nodeLabel(e2.target)}`,
        subtitle: "link",
        accent: utilColor(e2.utilization),
        rows,
      };
      canvas.style.cursor = "pointer";
      return;
    }
    hoverNodeId.value = null;
    hoverEdgeIndex.value = null;
    tip.value.visible = false;
    canvas.style.cursor = "grab";
  }

  function onDown(e: MouseEvent) {
    const canvas = getCanvas();
    if (!canvas) return;
    const [sx, sy] = localXY(e);
    const t = getTransform();
    last = { x: e.clientX, y: e.clientY };
    moved = 0;
    const node = findNodeAtPoint(layout, sx, sy, t);
    if (node) dragNode = node; // grab a node → free-drag it
    else panning = true; // grab empty space → pan the view
    canvas.style.cursor = "grabbing";
  }
  function onUp(e: MouseEvent) {
    const CLICK_TOL = 4; // px of total travel below which it's a click, not a drag
    if (dragNode) {
      if (moved < CLICK_TOL) emit("node-click", dragNode);
      dragNode = null;
    } else if (panning) {
      if (moved < CLICK_TOL) {
        const [sx, sy] = localXY(e);
        const t = getTransform();
        const ei = findEdgeAtPoint(layout, props.edges, sx, sy, t);
        if (ei != null) emit("edge-click", props.edges[ei]);
      }
      panning = false;
    }
    const canvas = getCanvas();
    if (canvas) canvas.style.cursor = "grab";
  }
  function onLeave() {
    dragNode = null;
    panning = false;
    hoverNodeId.value = null;
    hoverEdgeIndex.value = null;
    tip.value.visible = false;
  }
  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const t = getTransform();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const ns = Math.max(0.3, Math.min(3, t.scale * factor));
    setTransform({ ...t, scale: ns });
  }
  return { onMove, onDown, onUp, onLeave, onWheel };
}

function nodeLabel(id: string): string {
  return layout.index.get(id)?.label ?? id;
}
function utilColor(u?: number): string {
  return u == null ? "#3b82f6" : u >= 90 ? "#ef4444" : u >= 70 ? "#f59e0b" : "#22c55e";
}
function fmtbps(bps: number): string {
  if (bps >= 1e9) return `${(bps / 1e9).toFixed(2)} Gbps`;
  if (bps >= 1e6) return `${(bps / 1e6).toFixed(1)} Mbps`;
  if (bps >= 1e3) return `${(bps / 1e3).toFixed(0)} Kbps`;
  return `${bps} bps`;
}

const inlineHandlers = makeHandlers(
  () => canvasRef.value,
  () => transform.value,
  (t) => (transform.value = t),
);
const modalHandlers = makeHandlers(
  () => modalCanvasRef.value,
  () => modalTransform.value,
  (t) => (modalTransform.value = t),
);

function zoom(delta: number, modal = false) {
  const ref_ = modal ? modalTransform : transform;
  const ns = Math.max(0.3, Math.min(3, ref_.value.scale * (delta > 0 ? 1.2 : 0.83)));
  ref_.value = { ...ref_.value, scale: ns };
}

let modalResizeObs: ResizeObserver | null = null;
async function openModal() {
  showModal.value = true;
  await nextTick();
  // NModal teleports + animates in, so the container has no size for a few
  // frames. Retry the fit until it is actually laid out, then keep it fitted
  // via a ResizeObserver — otherwise the graph renders tiny / clipped.
  const fitOnce = (): boolean => {
    const el = modalContainerRef.value;
    if (!el || el.clientWidth < 8 || el.clientHeight < 8) return false;
    fitModalView();
    drawTo(modalCanvasRef.value, modalContainerRef.value, modalTransform.value);
    return true;
  };
  let attempts = 0;
  const iv = setInterval(() => {
    if (fitOnce() || ++attempts > 40) clearInterval(iv);
  }, 30);

  if ("ResizeObserver" in window) {
    modalResizeObs?.disconnect();
    const attach = () => {
      const el = modalContainerRef.value;
      if (el) {
        modalResizeObs = new ResizeObserver(() => fitOnce());
        modalResizeObs.observe(el);
      } else if (showModal.value) {
        requestAnimationFrame(attach);
      }
    };
    attach();
  }
}

watch(showModal, (open) => {
  if (!open) {
    modalResizeObs?.disconnect();
    modalResizeObs = null;
  }
});

// ── Lifecycle ────────────────────────────────────────────────────────────────
let resizeObs: ResizeObserver | null = null;
onMounted(() => {
  rebuildLayout();
  nextTick(() => {
    fitAndDraw();
    raf = requestAnimationFrame(loop);
    if (containerRef.value && "ResizeObserver" in window) {
      resizeObs = new ResizeObserver(() => fitAndDraw());
      resizeObs.observe(containerRef.value);
    }
  });
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  resizeObs?.disconnect();
  modalResizeObs?.disconnect();
});

watch(
  () => [props.nodes, props.edges, props.layoutMode],
  () => {
    rebuildLayout();
    nextTick(fitAndDraw);
  },
  { deep: true },
);

const legendItems = [
  { color: STATUS_COLOR.online, label: "Online" },
  { color: STATUS_COLOR.degraded, label: "Degraded" },
  { color: STATUS_COLOR.offline, label: "Offline" },
];
const isEmpty = computed(() => !props.loading && props.nodes.length === 0);
</script>

<template>
  <div class="tfo-node-graph" :style="{ height: heightPx }">
    <!-- header -->
    <div class="tfo-node-graph__head">
      <TfoIcon :icon="icon" :size="15" class="tfo-node-graph__head-icon" />
      <span class="tfo-node-graph__title">{{ title }}</span>
      <span v-if="nodes.length" class="tfo-node-graph__count">{{ nodes.length }} nodes · {{ edges.length }} links</span>
      <button class="tfo-node-graph__expand" title="Expand" @click="openModal">
        <TfoIcon icon="carbon:maximize" :size="15" />
      </button>
    </div>

    <div ref="containerRef" class="node-graph-wrapper">
      <canvas
        ref="canvasRef"
        @mousemove="inlineHandlers.onMove"
        @mousedown="inlineHandlers.onDown"
        @mouseup="inlineHandlers.onUp"
        @mouseleave="inlineHandlers.onLeave"
        @wheel="inlineHandlers.onWheel"
      />

      <div v-if="loading" class="node-graph-state">Loading topology…</div>
      <div v-else-if="isEmpty" class="node-graph-state">{{ emptyText }}</div>

      <!-- zoom top-right vertical -->
      <div class="zoom-controls">
        <button title="Zoom in" @click="zoom(1)"><TfoIcon icon="carbon:add" :size="14" /></button>
        <button title="Zoom out" @click="zoom(-1)"><TfoIcon icon="carbon:subtract" :size="14" /></button>
        <button title="Fit" @click="fitAndDraw"><TfoIcon icon="carbon:fit-to-screen" :size="14" /></button>
      </div>

      <!-- legend bottom-left vertical -->
      <div class="legend">
        <div v-for="l in legendItems" :key="l.label" class="legend-item">
          <span class="legend-color" :style="{ background: l.color }" />
          <span>{{ l.label }}</span>
        </div>
      </div>
    </div>

    <TfoTooltip
      :visible="tip.visible"
      :x="tip.x"
      :y="tip.y"
      :title="tip.title"
      :subtitle="tip.subtitle"
      :accent-color="tip.accent"
      :rows="tip.rows"
    />

    <!-- expand modal -->
    <NModal v-model:show="showModal" class="node-graph-zoom-modal">
      <div class="node-graph-modal-body">
        <div class="node-graph-modal-head">
          <TfoIcon :icon="icon" :size="16" />
          <span>{{ title }}</span>
          <button class="node-graph-modal-close" @click="showModal = false"><TfoIcon icon="carbon:close" :size="18" /></button>
        </div>
        <div ref="modalContainerRef" class="node-graph-wrapper node-graph-wrapper--modal">
          <canvas
            ref="modalCanvasRef"
            @mousemove="modalHandlers.onMove"
            @mousedown="modalHandlers.onDown"
            @mouseup="modalHandlers.onUp"
            @mouseleave="modalHandlers.onLeave"
            @wheel="modalHandlers.onWheel"
          />
          <div class="zoom-controls modal-zoom-controls">
            <button title="Zoom in" @click="zoom(1, true)"><TfoIcon icon="carbon:add" :size="14" /></button>
            <button title="Zoom out" @click="zoom(-1, true)"><TfoIcon icon="carbon:subtract" :size="14" /></button>
            <button title="Fit" @click="fitModalView"><TfoIcon icon="carbon:fit-to-screen" :size="14" /></button>
          </div>
          <div class="legend modal-legend">
            <div v-for="l in legendItems" :key="l.label" class="legend-item">
              <span class="legend-color" :style="{ background: l.color }" />
              <span>{{ l.label }}</span>
            </div>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-node-graph.scss"></style>
<!-- Unscoped: NModal teleports to <body>, so the expand popup shell + .modal-*
     legend/zoom overlays must be styled by global rules (CLAUDE.md standard). -->
<style src="@/platform/styles/components/_tfo-node-graph-modal.scss"></style>
