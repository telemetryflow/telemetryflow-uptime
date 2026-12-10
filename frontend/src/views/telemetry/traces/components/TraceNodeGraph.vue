<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from "vue";
import { NTabs, NTab, NButton, NTooltip, NModal } from "naive-ui";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { onNodeIconLoaded } from "@/platform/components/graphs/nodeIconResolver";
import TfoTooltip from "@/platform/components/overlays/TfoTooltip.vue";
import type { TfoTooltipRow } from "@/platform/components/overlays/TfoTooltip.vue";
import type {
  Span,
  TraceGraphNode,
  TraceGraphEdge,
  NodeGraphLayout,
} from "@/types";
import { useAppStore } from "@/store";
import {
  buildColors,
  formatDuration,
  calculateNodePositions as computeNodePositions,
  mergePositions,
  drawGraph as drawGraphCore,
  findNodeAtPoint,
  type PositionMap,
} from "./traceNodeGraphRenderer";

const props = defineProps<{
  spans: Span[];
  traceDuration: number;
}>();

const { t } = useI18n();
const appStore = useAppStore();
const canvasRef = ref<HTMLCanvasElement>();
const containerRef = ref<HTMLDivElement>();
const layout = ref<NodeGraphLayout>("layered");
const scale = ref(1);
const offset = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const dragStart = ref({ x: 0, y: 0 });
const hoveredNode = ref<TraceGraphNode | null>(null);
const tooltipPos = ref({ x: 0, y: 0 });
const showTooltip = ref(false);
let draggedNodeId: string | null = null;
const customPositions = new Map<string, { x: number; y: number }>();

// Modal state
const showZoomModal = ref(false);
const modalCanvasRef = ref<HTMLCanvasElement>();
const modalContainerRef = ref<HTMLDivElement>();
const modalScale = ref(1);
const modalOffset = ref({ x: 0, y: 0 });
const isModalDragging = ref(false);
const modalDragStart = ref({ x: 0, y: 0 });
const modalHoveredNode = ref<TraceGraphNode | null>(null);
const modalTooltipPos = ref({ x: 0, y: 0 });
const showModalTooltip = ref(false);
let modalDraggedNodeId: string | null = null;
const modalCustomPositions = new Map<string, { x: number; y: number }>();

// Colors derived from theme
const colors = computed(() => buildColors(appStore.isDarkMode));

// Build graph from spans
const graphData = computed(() => {
  const nodes = new Map<string, TraceGraphNode>();
  const edges = new Map<string, TraceGraphEdge>();
  const spanMap = new Map<string, Span>();

  // Build span map
  props.spans.forEach((span) => {
    spanMap.set(span.spanId, span);
  });

  // Calculate self time for each span
  const selfTimes = new Map<string, number>();
  props.spans.forEach((span) => {
    let childTime = 0;
    props.spans.forEach((child) => {
      if (child.parentSpanId === span.spanId) {
        childTime += child.duration;
      }
    });
    selfTimes.set(span.spanId, Math.max(0, span.duration - childTime));
  });

  // Group spans by service+operation
  props.spans.forEach((span) => {
    const nodeId = `${span.serviceName}::${span.name}`;
    const selfTime = selfTimes.get(span.spanId) || 0;

    if (nodes.has(nodeId)) {
      const node = nodes.get(nodeId)!;
      node.totalTime += span.duration;
      node.selfTime += selfTime;
      node.spanCount += 1;
      node.hasError = node.hasError || span.status.code === "error";
    } else {
      nodes.set(nodeId, {
        id: nodeId,
        serviceName: span.serviceName,
        operationName: span.name,
        totalTime: span.duration,
        selfTime: selfTime,
        tracePercentage: 0,
        selfPercentage: 0,
        spanCount: 1,
        hasError: span.status.code === "error",
      });
    }

    // Create edges
    if (span.parentSpanId) {
      const parentSpan = spanMap.get(span.parentSpanId);
      if (parentSpan) {
        const sourceId = `${parentSpan.serviceName}::${parentSpan.name}`;
        const targetId = nodeId;
        const edgeId = `${sourceId}->${targetId}`;

        if (edges.has(edgeId)) {
          const edge = edges.get(edgeId)!;
          edge.callCount += 1;
          edge.avgDuration = (edge.avgDuration + span.duration) / 2;
        } else {
          edges.set(edgeId, {
            id: edgeId,
            source: sourceId,
            target: targetId,
            callCount: 1,
            avgDuration: span.duration,
          });
        }
      }
    }
  });

  // Calculate percentages
  const totalTraceTime = props.traceDuration;
  nodes.forEach((node) => {
    node.tracePercentage =
      totalTraceTime > 0 ? (node.totalTime / totalTraceTime) * 100 : 0;
    node.selfPercentage =
      node.totalTime > 0 ? (node.selfTime / node.totalTime) * 100 : 0;
  });

  return {
    nodes: Array.from(nodes.values()),
    edges: Array.from(edges.values()),
  };
});

// Calculate node positions based on layout (main view)
const nodePositions = computed<PositionMap>(() =>
  computeNodePositions(graphData.value, layout.value, containerRef.value),
);

// Calculate node positions for modal view
const modalNodePositions = computed<PositionMap>(() =>
  computeNodePositions(graphData.value, layout.value, modalContainerRef.value),
);

// Standardized node tooltip rows (rendered via the shared TfoTooltip surface).
function buildNodeRows(node: TraceGraphNode): TfoTooltipRow[] {
  return [
    {
      label: t("telemetry.traces.graph.totalTime"),
      value: `${formatDuration(node.totalTime)} (${node.tracePercentage.toFixed(2)}%)`,
    },
    {
      label: t("telemetry.traces.graph.selfTime"),
      value: `${formatDuration(Math.max(0, node.selfTime))} (${Math.max(0, node.selfPercentage).toFixed(2)}%)`,
    },
  ];
}

function draw() {
  drawGraphCore({
    canvas: canvasRef.value,
    container: containerRef.value,
    graphData: graphData.value,
    positions: mergePositions(nodePositions.value, customPositions),
    colors: colors.value,
    offset: offset.value,
    scale: scale.value,
    hoveredNode: hoveredNode.value,
  });
}

function drawModal() {
  drawGraphCore({
    canvas: modalCanvasRef.value,
    container: modalContainerRef.value,
    graphData: graphData.value,
    positions: mergePositions(modalNodePositions.value, modalCustomPositions),
    colors: colors.value,
    offset: modalOffset.value,
    scale: modalScale.value,
    hoveredNode: modalHoveredNode.value,
  });
}

function handleMouseDown(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;
  const positions = mergePositions(nodePositions.value, customPositions);

  const foundNode = findNodeAtPoint(graphData.value, positions, x, y);

  if (foundNode) {
    draggedNodeId = foundNode.id;
    const pos = positions.get(foundNode.id)!;
    dragStart.value = { x: x - pos.x, y: y - pos.y };
  } else {
    isDragging.value = true;
    dragStart.value = {
      x: e.clientX - offset.value.x,
      y: e.clientY - offset.value.y,
    };
  }
}

function handleMouseMove(e: MouseEvent) {
  const rect = canvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - offset.value.x) / scale.value;
  const y = (e.clientY - rect.top - offset.value.y) / scale.value;

  if (draggedNodeId) {
    customPositions.set(draggedNodeId, {
      x: x - dragStart.value.x,
      y: y - dragStart.value.y,
    });
    showTooltip.value = false;
    draw();
    return;
  }

  if (isDragging.value) {
    offset.value = {
      x: e.clientX - dragStart.value.x,
      y: e.clientY - dragStart.value.y,
    };
    showTooltip.value = false;
    draw();
  } else {
    const positions = mergePositions(nodePositions.value, customPositions);
    const found = findNodeAtPoint(graphData.value, positions, x, y);

    if (found !== hoveredNode.value) {
      hoveredNode.value = found;
      showTooltip.value = !!found;
      if (found) tooltipPos.value = { x: e.clientX, y: e.clientY };
      draw();
    } else if (found) {
      tooltipPos.value = { x: e.clientX, y: e.clientY };
    }
  }
}

function handleMouseUp() {
  isDragging.value = false;
  draggedNodeId = null;
}

function handleWheel(e: WheelEvent) {
  e.preventDefault();
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  scale.value = Math.max(0.3, Math.min(3, scale.value * delta));
  draw();
}

function zoomIn() {
  scale.value = Math.min(3, scale.value * 1.2);
  draw();
}

function zoomOut() {
  scale.value = Math.max(0.3, scale.value / 1.2);
  draw();
}

function handleMouseLeave() {
  isDragging.value = false;
  draggedNodeId = null;
  showTooltip.value = false;
}

function handleModalMouseDown(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;
  const positions = mergePositions(
    modalNodePositions.value,
    modalCustomPositions,
  );

  const foundNode = findNodeAtPoint(graphData.value, positions, x, y);

  if (foundNode) {
    modalDraggedNodeId = foundNode.id;
    const pos = positions.get(foundNode.id)!;
    modalDragStart.value = { x: x - pos.x, y: y - pos.y };
  } else {
    isModalDragging.value = true;
    modalDragStart.value = {
      x: e.clientX - modalOffset.value.x,
      y: e.clientY - modalOffset.value.y,
    };
  }
}

function handleModalMouseMove(e: MouseEvent) {
  const rect = modalCanvasRef.value?.getBoundingClientRect();
  if (!rect) return;
  const x = (e.clientX - rect.left - modalOffset.value.x) / modalScale.value;
  const y = (e.clientY - rect.top - modalOffset.value.y) / modalScale.value;

  if (modalDraggedNodeId) {
    modalCustomPositions.set(modalDraggedNodeId, {
      x: x - modalDragStart.value.x,
      y: y - modalDragStart.value.y,
    });
    showModalTooltip.value = false;
    drawModal();
    return;
  }

  if (isModalDragging.value) {
    modalOffset.value = {
      x: e.clientX - modalDragStart.value.x,
      y: e.clientY - modalDragStart.value.y,
    };
    showModalTooltip.value = false;
    drawModal();
  } else {
    const positions = mergePositions(
      modalNodePositions.value,
      modalCustomPositions,
    );
    const found = findNodeAtPoint(graphData.value, positions, x, y);

    if (found !== modalHoveredNode.value) {
      modalHoveredNode.value = found;
      showModalTooltip.value = !!found;
      if (found) modalTooltipPos.value = { x: e.clientX, y: e.clientY };
      drawModal();
    } else if (found) {
      modalTooltipPos.value = { x: e.clientX, y: e.clientY };
    }
  }
}

function handleModalMouseUp() {
  isModalDragging.value = false;
  modalDraggedNodeId = null;
}

function handleModalWheel(e: WheelEvent) {
  e.preventDefault();
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  modalScale.value = Math.max(0.3, Math.min(3, modalScale.value * delta));
  drawModal();
}

function modalZoomIn() {
  modalScale.value = Math.min(3, modalScale.value * 1.2);
  drawModal();
}

function modalZoomOut() {
  modalScale.value = Math.max(0.3, modalScale.value / 1.2);
  drawModal();
}

function handleModalMouseLeave() {
  isModalDragging.value = false;
  modalDraggedNodeId = null;
  showModalTooltip.value = false;
}

function openZoomModal() {
  showZoomModal.value = true;
  // Reset modal view state
  modalScale.value = 1;
  modalOffset.value = { x: 0, y: 0 };
  modalHoveredNode.value = null;
  showModalTooltip.value = false;
  modalCustomPositions.clear();

  // Draw modal after it's rendered
  nextTick(() => {
    setTimeout(() => {
      drawModal();
    }, 100);
  });
}

function closeZoomModal() {
  showZoomModal.value = false;
}

// Reset custom positions when layout or data changes
watch([() => props.spans, layout], () => {
  customPositions.clear();
  modalCustomPositions.clear();
});

watch([() => props.spans, layout, () => appStore.isDarkMode], () => {
  requestAnimationFrame(draw);
  if (showZoomModal.value) {
    requestAnimationFrame(drawModal);
  }
});

// Watch for modal visibility to redraw
watch(showZoomModal, (visible) => {
  if (visible) {
    nextTick(() => {
      setTimeout(() => {
        drawModal();
      }, 100);
    });
  }
});

// Repaint when a node icon finishes rasterising (this graph is watch-driven,
// not a continuous RAF loop, so it would otherwise miss late-loading icons).
const stopIconRedraw = onNodeIconLoaded(() => {
  requestAnimationFrame(draw);
  requestAnimationFrame(drawModal);
});

onMounted(() => {
  requestAnimationFrame(draw);
  window.addEventListener("resize", draw);
});

onUnmounted(() => {
  window.removeEventListener("resize", draw);
  stopIconRedraw();
});
</script>

<template>
  <div class="node-graph-wrapper">
    <!-- Layout buttons -->
    <div class="layout-toolbar">
      <NTabs
        v-model:value="layout"
        type="segment"
        size="small"
        :tabs-padding="4"
        animated
        class="layout-tabs"
      >
        <NTab name="layered">
          <span class="layout-tab-label"><TfoIcon icon="carbon:tree-view-alt" :width="13" :height="13" />{{ t('telemetry.traces.graph.layered') }}</span>
        </NTab>
        <NTab name="force">
          <span class="layout-tab-label"><TfoIcon icon="carbon:chart-network" :width="13" :height="13" />{{ t('telemetry.traces.graph.force') }}</span>
        </NTab>
        <NTab name="grid">
          <span class="layout-tab-label"><TfoIcon icon="carbon:grid" :width="13" :height="13" />{{ t('telemetry.traces.graph.grid') }}</span>
        </NTab>
        <template #suffix>
          <NTooltip placement="bottom">
            <template #trigger>
              <button
                class="layout-expand-btn"
                type="button"
                @click="openZoomModal"
              >
                <TfoIcon icon="carbon:maximize" :width="13" :height="13" />
                {{ t('telemetry.traces.graph.expand') }}
              </button>
            </template>
            {{ t('telemetry.traces.graph.openFullscreen') }}
          </NTooltip>
        </template>
      </NTabs>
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

      <!-- Node Tooltip -->
      <TfoTooltip
        :visible="showTooltip && !!hoveredNode"
        :x="tooltipPos.x - 1"
        :y="tooltipPos.y - 1"
        :offset="16"
        :title="hoveredNode?.serviceName"
        :subtitle="hoveredNode?.operationName"
        :accent-color="hoveredNode?.hasError ? '#ef4444' : undefined"
        :rows="hoveredNode ? buildNodeRows(hoveredNode) : []"
      />

      <!-- Legend -->
      <div class="legend">
        <div class="legend-item">
          <span class="legend-color total-time" />
          <span>{{ t('telemetry.traces.graph.totalTime') }}</span>
        </div>
        <div class="legend-item">
          <span class="legend-color self-time" />
          <span>{{ t('telemetry.traces.graph.selfTime') }}</span>
        </div>
      </div>

      <!-- Zoom controls -->
      <div class="zoom-controls">
        <NTooltip>
          <template #trigger>
            <NButton
              quaternary
              size="small"
              @click="zoomIn"
            >
              <template #icon>
                <TfoIcon icon="zoom-in" />
              </template>
            </NButton>
          </template>
          {{ t('telemetry.traces.graph.zoomIn') }}
        </NTooltip>
        <NTooltip>
          <template #trigger>
            <NButton
              quaternary
              size="small"
              @click="zoomOut"
            >
              <template #icon>
                <TfoIcon icon="zoom-out" />
              </template>
            </NButton>
          </template>
          {{ t('telemetry.traces.graph.zoomOut') }}
        </NTooltip>
      </div>
    </div>

    <!-- Zoom Modal -->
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
              icon="network-4"
              class="modal-title-icon"
            />
            <span class="modal-title">{{ t('telemetry.traces.nodeGraph') }}</span>
            <span class="modal-subtitle">{{ t('telemetry.traces.graph.serviceMap') }}</span>
          </div>
          <div class="modal-actions">
            <div class="modal-layout-tabs-wrapper">
              <NTabs
                v-model:value="layout"
                type="segment"
                size="small"
                :tabs-padding="4"
                animated
                class="modal-layout-tabs"
                :style="{ width: 'max-content', minWidth: '240px' }"
              >
                <NTab name="layered">
                  <span class="layout-tab-label"><TfoIcon icon="carbon:tree-view-alt" :width="14" :height="14" />{{ t('telemetry.traces.graph.layered') }}</span>
                </NTab>
                <NTab name="force">
                  <span class="layout-tab-label"><TfoIcon icon="carbon:chart-network" :width="14" :height="14" />{{ t('telemetry.traces.graph.force') }}</span>
                </NTab>
                <NTab name="grid">
                  <span class="layout-tab-label"><TfoIcon icon="carbon:grid" :width="14" :height="14" />{{ t('telemetry.traces.graph.grid') }}</span>
                </NTab>
              </NTabs>
            </div>
            <NButton
              text
              class="close-btn"
              @click="closeZoomModal"
            >
              <template #icon>
                <TfoIcon
                  icon="close"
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

          <!-- Modal Node Tooltip -->
          <TfoTooltip
            :visible="showModalTooltip && !!modalHoveredNode"
            :x="modalTooltipPos.x - 1"
            :y="modalTooltipPos.y - 1"
            :offset="16"
            :title="modalHoveredNode?.serviceName"
            :subtitle="modalHoveredNode?.operationName"
            :accent-color="modalHoveredNode?.hasError ? '#ef4444' : undefined"
            :rows="modalHoveredNode ? buildNodeRows(modalHoveredNode) : []"
          />

          <!-- Modal Legend -->
          <div class="legend modal-legend">
            <div class="legend-item">
              <span class="legend-color total-time" />
              <span>Total time (% of trace)</span>
            </div>
            <div class="legend-item">
              <span class="legend-color self-time" />
              <span>Self time (% of total)</span>
            </div>
          </div>

          <!-- Modal Zoom controls -->
          <div class="zoom-controls modal-zoom-controls">
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  size="small"
                  @click="modalZoomIn"
                >
                  <template #icon>
                    <TfoIcon icon="zoom-in" />
                  </template>
                </NButton>
              </template>
              Zoom In
            </NTooltip>
            <NTooltip>
              <template #trigger>
                <NButton
                  quaternary
                  size="small"
                  @click="modalZoomOut"
                >
                  <template #icon>
                    <TfoIcon icon="zoom-out" />
                  </template>
                </NButton>
              </template>
              Zoom Out
            </NTooltip>
          </div>
        </div>
      </div>
    </NModal>
  </div>
</template>
