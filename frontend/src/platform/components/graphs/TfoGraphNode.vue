<script setup lang="ts">
/**
 * TfoGraphNode — the CANONICAL TFO node-graph / topology canvas (the APM-TRACES
 * standard). Every service/topology/hierarchy node graph in the platform uses
 * this component. It provides the five standard surfaces:
 *   1. Canvas     — pan / drag-node / wheel-zoom, fit-to-canvas (inline + modal)
 *   2. Tab Rails  — Layered / Force / Grid segment tabs + Expand (NModal)
 *   3. Zoom       — top-right vertical +/-/fit controls
 *   4. Legend     — bottom-left vertical, configurable items (defaults to status)
 *   5. Tooltip    — shared TfoTooltip node/edge hover surface
 *
 * It is generic over the shared NodeGraphNode / NodeGraphEdge model, so callers
 * map their domain data (services, tenancy, api-keys, k8s, network, db…) to
 * nodes + edges and pass a legend. Replaces the per-view hand-rolled canvases.
 *
 * The older force-only `TfoNodeGraph` is kept as the legacy/classic variant
 * (`TfoNodeGraphClassic`); build new surfaces on THIS component.
 */
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from "vue";
import { NModal, NTabs, NTab, NTooltip } from "naive-ui";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTooltip from "@/platform/components/overlays/TfoTooltip.vue";
import type { TfoTooltipRow } from "@/platform/components/overlays/TfoTooltip.vue";
import { onNodeIconLoaded } from "@/platform/components/graphs/nodeIconResolver";
import { useLayoutStore } from "@/platform/stores/layout";
import { storeToRefs } from "pinia";
import {
  computeLayout,
  fitTransform,
  drawGraph,
  findNodeAtPoint,
  findEdgeAtPoint,
  STATUS_COLOR,
  utilizationColor,
  type NodeGraphNode,
  type NodeGraphEdge,
  type GraphLayout,
  type PlacedNode,
  type ViewTransform,
  type LayoutMode,
} from "./nodeGraphRenderer";

export type GraphNodeTab = "layered" | "force" | "grid";
export interface GraphLegendItem {
  color: string;
  label: string;
}

interface Props {
  nodes: NodeGraphNode[];
  edges: NodeGraphEdge[];
  title?: string;
  subtitle?: string;
  icon?: string;
  height?: number | string;
  loading?: boolean;
  /** Initial tab rail layout. */
  defaultLayout?: GraphNodeTab;
  /** Bottom-left legend rows. Omit for the default status legend. */
  legend?: GraphLegendItem[];
  emptyText?: string;
  /** Count-badge noun, e.g. t('...services'). Omit to show "N nodes · M links". */
  countLabel?: string;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  subtitle: "",
  icon: "carbon:network-3",
  // TFO node-graph STANDARD band — the graph sizes to a sensible, viewport-aware
  // band (matches the legacy `.node-graph-wrapper` clamp) and fit-to-canvas fills
  // it. Consumers should NOT hard-code a taller fixed px height: a fixed graph
  // inside a taller card leaves a dead gap below it (see the global
  // `.graph-content:has(.tfo-graph-node)` hug rule in tfo-node-graph-styles.scss).
  height: "clamp(440px, calc(100vh - 420px), 560px)",
  loading: false,
  defaultLayout: "layered",
  emptyText: "",
});

const emit = defineEmits<{
  "node-click": [node: NodeGraphNode];
  "edge-click": [edge: NodeGraphEdge];
}>();

const { t } = useI18n();
const { resolvedTheme } = storeToRefs(useLayoutStore());
const isDark = computed(() => resolvedTheme.value === "dark");

const heightPx = computed(() =>
  typeof props.height === "number" ? `${props.height}px` : props.height,
);

// ── Tab rail → renderer layout mode ──────────────────────────────────────────
const tab = ref<GraphNodeTab>(props.defaultLayout);
const layoutMode = computed<LayoutMode>(() =>
  tab.value === "layered"
    ? "hierarchical"
    : tab.value === "grid"
      ? "grid"
      : "force",
);

// ── Layout (recomputed when the model / layout changes) ──────────────────────
let layout: GraphLayout = { nodes: [], index: new Map() };
const LAYOUT_W = 900;
const LAYOUT_H = 600;
function rebuildLayout() {
  layout = computeLayout(props.nodes, props.edges, LAYOUT_W, LAYOUT_H, layoutMode.value);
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
const tip = ref({
  visible: false,
  x: 0,
  y: 0,
  title: "",
  subtitle: "",
  accent: "",
  rows: [] as TfoTooltipRow[],
});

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

function drawTo(canvas: HTMLCanvasElement | null, container: HTMLElement | null, tr: ViewTransform) {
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
    transform: tr,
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
    const t2 = getTransform();
    if (dragNode) {
      dragNode.x += (e.clientX - last.x) / t2.scale;
      dragNode.y += (e.clientY - last.y) / t2.scale;
      dragNode.vx = 0;
      dragNode.vy = 0;
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      canvas.style.cursor = "grabbing";
      tip.value.visible = false;
      return;
    }
    if (panning) {
      setTransform({ ...t2, offsetX: t2.offsetX + (e.clientX - last.x), offsetY: t2.offsetY + (e.clientY - last.y) });
      moved += Math.abs(e.clientX - last.x) + Math.abs(e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      return;
    }
    const [sx, sy] = localXY(e);
    const node = findNodeAtPoint(layout, sx, sy, t2);
    if (node) {
      hoverNodeId.value = node.id;
      hoverEdgeIndex.value = null;
      tip.value = {
        visible: true,
        x: e.clientX,
        y: e.clientY,
        title: node.label,
        subtitle: node.kind ?? "",
        accent: node.color ?? STATUS_COLOR[(node.status ?? "unknown") as keyof typeof STATUS_COLOR],
        rows: node.meta ?? [],
      };
      canvas.style.cursor = "pointer";
      return;
    }
    const ei = findEdgeAtPoint(layout, props.edges, sx, sy, t2);
    if (ei != null) {
      const e2 = props.edges[ei];
      hoverEdgeIndex.value = ei;
      hoverNodeId.value = null;
      tip.value = {
        visible: true,
        x: e.clientX,
        y: e.clientY,
        title: `${nodeLabel(e2.source)} → ${nodeLabel(e2.target)}`,
        subtitle: t("common.graph.link"),
        accent: utilizationColor(e2.utilization),
        rows: e2.meta ?? [],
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
    const t2 = getTransform();
    last = { x: e.clientX, y: e.clientY };
    moved = 0;
    const node = findNodeAtPoint(layout, sx, sy, t2);
    if (node) dragNode = node;
    else panning = true;
    canvas.style.cursor = "grabbing";
  }
  function onUp(e: MouseEvent) {
    const CLICK_TOL = 4;
    if (dragNode) {
      if (moved < CLICK_TOL) emit("node-click", dragNode);
      dragNode = null;
    } else if (panning) {
      if (moved < CLICK_TOL) {
        const [sx, sy] = localXY(e);
        const t2 = getTransform();
        const ei = findEdgeAtPoint(layout, props.edges, sx, sy, t2);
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
    const t2 = getTransform();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const ns = Math.max(0.3, Math.min(3, t2.scale * factor));
    setTransform({ ...t2, scale: ns });
  }
  return { onMove, onDown, onUp, onLeave, onWheel };
}

function nodeLabel(id: string): string {
  return layout.index.get(id)?.label ?? id;
}

const inlineHandlers = makeHandlers(
  () => canvasRef.value,
  () => transform.value,
  (t2) => (transform.value = t2),
);
const modalHandlers = makeHandlers(
  () => modalCanvasRef.value,
  () => modalTransform.value,
  (t2) => (modalTransform.value = t2),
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
let stopIconRedraw: (() => void) | null = null;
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
  // Repaint when a node icon finishes rasterising.
  stopIconRedraw = onNodeIconLoaded(() => {
    drawTo(canvasRef.value, containerRef.value, transform.value);
    if (showModal.value) drawTo(modalCanvasRef.value, modalContainerRef.value, modalTransform.value);
  });
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  resizeObs?.disconnect();
  modalResizeObs?.disconnect();
  stopIconRedraw?.();
});

// Rebuild on data OR layout-tab change, then re-fit.
watch(
  () => [props.nodes, props.edges, layoutMode.value],
  () => {
    rebuildLayout();
    nextTick(() => {
      fitAndDraw();
      if (showModal.value) {
        fitModalView();
        drawTo(modalCanvasRef.value, modalContainerRef.value, modalTransform.value);
      }
    });
  },
  { deep: true },
);

// ── Legend (default = status; override via prop) ─────────────────────────────
const legendItems = computed<GraphLegendItem[]>(
  () =>
    props.legend ?? [
      { color: STATUS_COLOR.online, label: t("common.graph.online") },
      { color: STATUS_COLOR.degraded, label: t("common.graph.degraded") },
      { color: STATUS_COLOR.offline, label: t("common.graph.offline") },
    ],
);
const isEmpty = computed(() => !props.loading && props.nodes.length === 0);
const emptyLabel = computed(() => props.emptyText || t("common.graph.noData"));
const countText = computed(() =>
  props.countLabel
    ? `${props.nodes.length} ${props.countLabel}`
    : `${props.nodes.length} ${t("common.graph.nodes")} · ${props.edges.length} ${t("common.graph.links")}`,
);
const modalTitle = computed(() => props.title || t("common.graph.topology"));
</script>

<template>
  <div class="tfo-graph-node" :style="{ height: heightPx }">
    <!-- Tab rails: Layered / Force / Grid + Expand -->
    <div class="tfo-graph-node__rail">
      <NTabs
        v-model:value="tab"
        type="segment"
        size="small"
        :tabs-padding="4"
        animated
        class="tfo-graph-node__tabs"
      >
        <NTab name="layered">
          <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:tree-view-alt" :width="13" :height="13" />{{ t('common.graph.layered') }}</span>
        </NTab>
        <NTab name="force">
          <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:chart-network" :width="13" :height="13" />{{ t('common.graph.force') }}</span>
        </NTab>
        <NTab name="grid">
          <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:grid" :width="13" :height="13" />{{ t('common.grid') }}</span>
        </NTab>
        <template #suffix>
          <NTooltip placement="bottom">
            <template #trigger>
              <button class="tfo-graph-node__expand" type="button" @click="openModal">
                <TfoIcon icon="carbon:maximize" :width="13" :height="13" />
                {{ t('common.graph.expand') }}
              </button>
            </template>
            {{ t('common.graph.openFullscreen') }}
          </NTooltip>
        </template>
      </NTabs>
    </div>

    <div ref="containerRef" class="tfo-graph-node__canvas node-graph-wrapper">
      <canvas
        ref="canvasRef"
        @mousemove="inlineHandlers.onMove"
        @mousedown="inlineHandlers.onDown"
        @mouseup="inlineHandlers.onUp"
        @mouseleave="inlineHandlers.onLeave"
        @wheel="inlineHandlers.onWheel"
      />

      <div v-if="loading" class="tfo-graph-node__state">{{ t('common.graph.loading') }}</div>
      <div v-else-if="isEmpty" class="tfo-graph-node__state">{{ emptyLabel }}</div>

      <!-- zoom top-right vertical -->
      <div class="zoom-controls">
        <button :title="t('common.graph.zoomIn')" @click="zoom(1)"><TfoIcon icon="carbon:add" :size="14" /></button>
        <button :title="t('common.graph.zoomOut')" @click="zoom(-1)"><TfoIcon icon="carbon:subtract" :size="14" /></button>
        <button :title="t('common.graph.fit')" @click="fitAndDraw"><TfoIcon icon="carbon:fit-to-screen" :size="14" /></button>
      </div>

      <!-- legend bottom-left vertical -->
      <div class="legend">
        <div v-for="l in legendItems" :key="l.label" class="legend-item">
          <span class="legend-color" :style="{ background: l.color }" />
          <span>{{ l.label }}</span>
        </div>
      </div>

      <span v-if="nodes.length" class="tfo-graph-node__count">{{ countText }}</span>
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

    <!-- Expand modal -->
    <NModal v-model:show="showModal" class="tfo-graph-node-zoom-modal node-graph-zoom-modal">
      <div class="tfo-graph-node-modal">
        <div class="tfo-graph-node-modal__head">
          <TfoIcon :icon="icon" :size="16" />
          <span class="tfo-graph-node-modal__title">{{ modalTitle }}</span>
          <span v-if="subtitle" class="tfo-graph-node-modal__subtitle">{{ subtitle }}</span>
          <div class="tfo-graph-node-modal__tabs">
            <NTabs
              v-model:value="tab"
              type="segment"
              size="small"
              :tabs-padding="4"
              animated
              :style="{ width: 'max-content', minWidth: '240px' }"
            >
              <NTab name="layered">
                <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:tree-view-alt" :width="14" :height="14" />{{ t('common.graph.layered') }}</span>
              </NTab>
              <NTab name="force">
                <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:chart-network" :width="14" :height="14" />{{ t('common.graph.force') }}</span>
              </NTab>
              <NTab name="grid">
                <span class="tfo-graph-node__tab-label"><TfoIcon icon="carbon:grid" :width="14" :height="14" />{{ t('common.grid') }}</span>
              </NTab>
            </NTabs>
          </div>
          <button class="tfo-graph-node-modal__close" @click="showModal = false"><TfoIcon icon="carbon:close" :size="18" /></button>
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
            <button :title="t('common.graph.zoomIn')" @click="zoom(1, true)"><TfoIcon icon="carbon:add" :size="14" /></button>
            <button :title="t('common.graph.zoomOut')" @click="zoom(-1, true)"><TfoIcon icon="carbon:subtract" :size="14" /></button>
            <button :title="t('common.graph.fit')" @click="fitModalView"><TfoIcon icon="carbon:fit-to-screen" :size="14" /></button>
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

<style scoped src="@/platform/styles/components/_tfo-graph-node.scss"></style>
<!-- Unscoped: NModal teleports to <body>, so the expand popup shell + .modal-*
     legend/zoom overlays must be styled by global rules (TFO Node Graph Standard). -->
<style src="@/platform/styles/components/_tfo-graph-node-modal.scss"></style>
