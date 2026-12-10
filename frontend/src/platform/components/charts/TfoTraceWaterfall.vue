<script setup lang="ts">
import { ref, computed } from "vue";
import { NButton, NTooltip, NTag } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { formatDuration } from "@/utils/format";
import type { FlatAggNode, AggWaterfallNode, Span } from "@/types";

const colWidth = ref(280);
const isDraggingCol = ref(false);

function startColResize(e: MouseEvent) {
  e.preventDefault();
  isDraggingCol.value = true;
  const startX = e.clientX;
  const startWidth = colWidth.value;

  function onMove(ev: MouseEvent) {
    colWidth.value = Math.max(180, Math.min(600, startWidth + ev.clientX - startX));
  }
  function onUp() {
    isDraggingCol.value = false;
    window.removeEventListener("mousemove", onMove);
    window.removeEventListener("mouseup", onUp);
  }
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
}

const props = defineProps<{
  nodes: FlatAggNode[];
  traceDuration: number;
  spanColor: (span: Span) => string;
  position: (node: AggWaterfallNode) => { left: string; width: string };
}>();

// Only column width is JS-driven (resizable). All colors live in CSS.
const wfCssVars = computed(() => ({ "--wf-col": colWidth.value + "px" }));

const emit = defineEmits<{
  "span-click": [span: Span];
  "toggle-node": [nodeId: string];
  "expand-all": [];
  "collapse-all": [];
}>();
</script>

<template>
  <!-- wfCssVars sets --wf-* custom props that cascade to all children -->
  <div class="waterfall-container" :style="wfCssVars">
    <!-- Timeline Header -->
    <div class="timeline-header">
      <div class="timeline-info-spacer">
        <div class="tree-controls">
          <n-tooltip>
            <template #trigger>
              <n-button size="tiny" quaternary @click="emit('expand-all')">
                <TfoIcon icon="chevron-down" />
              </n-button>
            </template>
            Expand All
          </n-tooltip>
          <n-tooltip>
            <template #trigger>
              <n-button size="tiny" quaternary @click="emit('collapse-all')">
                <TfoIcon icon="chevron-right" />
              </n-button>
            </template>
            Collapse All
          </n-tooltip>
        </div>
      </div>
      <div
        class="wf-col-resize-handle"
        :class="{ 'is-dragging': isDraggingCol }"
        @mousedown="startColResize"
      />
      <div class="timeline-grid-area">
        <div class="timeline-labels">
          <span>0</span>
          <span>{{ formatDuration(traceDuration / 4) }}</span>
          <span>{{ formatDuration(traceDuration / 2) }}</span>
          <span>{{ formatDuration((traceDuration * 3) / 4) }}</span>
          <span>{{ formatDuration(traceDuration) }}</span>
        </div>
      </div>
      <div class="timeline-duration-spacer" />
    </div>

    <!-- Aggregated Spans Tree -->
    <div class="spans-list">
      <div
        v-for="node in nodes"
        :key="node.id"
        class="span-row"
        :class="{ error: node.errorCount > 0, 'has-children': node.children.length > 0 }"
      >
        <div class="span-info" :style="{ paddingLeft: `${node.depth * 20}px` }">
          <div class="tree-connector" :class="{ 'has-children': node.children.length > 0 }">
            <div
              v-if="node.children.length > 0"
              class="tree-toggle"
              @click.stop="emit('toggle-node', node.id)"
            >
              <TfoIcon
                :icon="node.isExpanded ? 'carbon:chevron-down' : 'carbon:chevron-right'"
                class="toggle-icon"
              />
            </div>
            <div v-else class="tree-leaf-spacer" />
          </div>

          <span class="service-badge" :style="{ backgroundColor: spanColor(node.spans[0]) }">
            {{ (node.serviceName ?? 'UN').slice(0, 2).toUpperCase() }}
          </span>
          <span class="span-name truncate" @click="emit('span-click', node.spans[0])">
            {{ node.operationName }}
          </span>

          <n-tag v-if="node.count > 1" size="tiny" type="warning" :bordered="false" class="child-count-badge">
            ×{{ node.count }}
          </n-tag>
          <n-tag
            v-if="node.children.length > 0"
            size="tiny"
            :bordered="false"
            class="child-count-badge"
            :class="{ collapsed: !node.isExpanded }"
          >
            {{ node.children.length }}
          </n-tag>
        </div>

        <div
          class="wf-col-resize-handle"
          :class="{ 'is-dragging': isDraggingCol }"
          @mousedown="startColResize"
        />

        <div class="span-timeline" @click="emit('span-click', node.spans[0])">
          <div class="timeline-grid-lines">
            <div class="grid-line" />
            <div class="grid-line" />
            <div class="grid-line" />
            <div class="grid-line" />
            <div class="grid-line" />
          </div>
          <div class="span-marker-line start-line" :style="{ left: position(node).left }" />
          <div
            class="span-marker-line end-line"
            :style="{ left: `calc(${position(node).left} + ${position(node).width})` }"
          />
          <div class="span-bar" :style="{ ...position(node), backgroundColor: spanColor(node.spans[0]) }">
            <span class="span-bar-label">
              {{ node.serviceName }}
              <template v-if="node.count > 1">×{{ node.count }} avg {{ formatDuration(node.avgDuration) }}</template>
              <template v-else>{{ formatDuration(node.avgDuration) }}</template>
            </span>
          </div>
        </div>

        <div class="span-duration">
          <template v-if="node.count > 1">avg {{ formatDuration(node.avgDuration) }}</template>
          <template v-else>{{ formatDuration(node.avgDuration) }}</template>
        </div>
      </div>
    </div>
  </div>
</template>
