<script setup lang="ts">
import { ref } from "vue";
import { NTooltip } from "naive-ui";
import { formatDuration } from "@/utils/format";
import type { AggFlameNode, Span } from "@/types";

defineProps<{
  levels: AggFlameNode[][];
  traceDuration: number;
  spanCount: number;
  isDarkMode: boolean;
  tooltipSize: {
    padding: number[];
    minWidth: number;
    cellPadding: number;
    labelFontSize: number;
    valueFontSize: number;
    valueFontWeight: number | string;
  };
  tooltipColors: { labelColor: string; valueColor: string; borderColor: string };
  spanColor: (span: Span) => string;
}>();

const emit = defineEmits<{
  "span-click": [span: Span];
}>();

const hoveredFlameNode = ref<AggFlameNode | null>(null);

// TFO standard tooltip visual design (matches _tfo-tooltip.scss / TfoTooltip.vue).
// Theme-independent dark surface — single source of truth for both tooltip blocks.
const TOOLTIP_SURFACE_STYLE = {
  background: "rgba(15, 23, 42, 0.96)",
  border: "1px solid rgba(148, 163, 184, 0.28)",
  borderRadius: "10px",
  padding: "10px 12px",
  boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)",
  color: "#f1f5f9",
  fontSize: "12px",
  lineHeight: "1.5",
} as const;

const TOOLTIP_TABLE_STYLE = {
  borderCollapse: "collapse" as const,
  minWidth: "200px",
};

// Bold title — matches the global .tfo-chart-tooltip-title standard (700).
const TOOLTIP_TITLE_STYLE = {
  fontWeight: 700,
  fontSize: "13px",
  color: "#f1f5f9",
  padding: "2px 0",
  whiteSpace: "nowrap" as const,
};

// Dashed divider — matches the global .tfo-chart-tooltip-divider standard.
// Rendered as a full-width <tr> with a dashed top border between the title
// row and the detail rows.
const TOOLTIP_DIVIDER_TD_STYLE = {
  borderTop: "1px dashed rgba(148, 163, 184, 0.45)",
  padding: "5px 0",
  height: "0",
} as const;

const TOOLTIP_LABEL_STYLE = {
  color: "#cbd5e1",
  padding: "2px 0",
  whiteSpace: "nowrap" as const,
};

const TOOLTIP_VALUE_STYLE = {
  color: "#f1f5f9",
  textAlign: "right" as const,
  fontFamily: "monospace",
  fontWeight: 600,
  padding: "2px 0 2px 14px",
};
</script>

<template>
  <div class="flamegraph-container">
    <div class="flamegraph-stack">
      <!-- Total (100%) bar at top -->
      <div class="flamegraph-level">
        <n-tooltip
          placement="bottom"
          :show-arrow="false"
          raw
        >
          <template #trigger>
            <div class="flame-bar total-bar">
              <span class="flame-bar-text">
                total ({{ formatDuration(traceDuration) }}, 100%)
              </span>
            </div>
          </template>
          <div :style="TOOLTIP_SURFACE_STYLE">
            <table :style="TOOLTIP_TABLE_STYLE">
              <tbody>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">Name:</td>
                  <td :style="TOOLTIP_TITLE_STYLE">Total Trace</td>
                </tr>
                <tr>
                  <td colspan="2" :style="TOOLTIP_DIVIDER_TD_STYLE" />
                </tr>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">Duration:</td>
                  <td :style="TOOLTIP_VALUE_STYLE">{{ formatDuration(traceDuration) }}</td>
                </tr>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">Spans:</td>
                  <td :style="TOOLTIP_VALUE_STYLE">{{ spanCount }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </n-tooltip>
      </div>

      <!-- Aggregated flame levels -->
      <div
        v-for="(level, levelIndex) in levels"
        :key="levelIndex"
        class="flamegraph-level"
      >
        <n-tooltip
          v-for="node in level"
          :key="node.id"
          placement="bottom"
          :show-arrow="false"
          raw
        >
          <template #trigger>
            <div
              class="flame-bar-wrapper"
              :style="{ left: `${node.left}%`, width: `${node.width}%` }"
            >
              <div class="flame-marker-line start-line" />
              <div class="flame-marker-line end-line" />
              <div
                class="flame-bar"
                :style="{ backgroundColor: node.isSelfTime ? undefined : spanColor(node.representativeSpan) }"
                :class="{ hovered: hoveredFlameNode?.id === node.id, 'self-time-bar': node.isSelfTime }"
                @mouseenter="hoveredFlameNode = node"
                @mouseleave="hoveredFlameNode = null"
                @click="emit('span-click', node.representativeSpan)"
              >
                <span class="flame-bar-text">
                  <template v-if="node.isSelfTime">
                    {{ node.serviceName }}: {{ node.operationName }} (self)
                    ({{ formatDuration(node.totalDuration) }}, {{ node.percentage.toFixed(0) }}%)
                  </template>
                  <template v-else>
                    {{ node.serviceName }}: {{ node.operationName }}
                    <template v-if="node.count > 1"> ×{{ node.count }}</template>
                    ({{ formatDuration(node.totalDuration) }}, {{ node.percentage.toFixed(0) }}%)
                  </template>
                </span>
              </div>
            </div>
          </template>
          <div :style="TOOLTIP_SURFACE_STYLE">
            <table :style="TOOLTIP_TABLE_STYLE">
              <tbody>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">{{ node.serviceName }}:</td>
                  <td :style="TOOLTIP_TITLE_STYLE">
                    {{ node.operationName }}
                    <template v-if="node.isSelfTime"> (self)</template>
                    <template v-else-if="node.count > 1"> (×{{ node.count }})</template>
                  </td>
                </tr>
                <tr>
                  <td colspan="2" :style="TOOLTIP_DIVIDER_TD_STYLE" />
                </tr>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">
                    {{ node.isSelfTime ? 'Self time (% of parent):' : 'Total time (% of parent):' }}
                  </td>
                  <td :style="TOOLTIP_VALUE_STYLE">
                    {{ formatDuration(node.totalDuration) }} ({{ node.percentage.toFixed(2) }}%)
                  </td>
                </tr>
                <tr>
                  <td :style="TOOLTIP_LABEL_STYLE">Self time (% of total):</td>
                  <td :style="TOOLTIP_VALUE_STYLE">
                    {{ formatDuration(Math.max(0, node.selfTime)) }}
                    ({{ node.totalDuration > 0 ? ((Math.max(0, node.selfTime) / node.totalDuration) * 100).toFixed(2) : '0.00' }}%)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </n-tooltip>
      </div>
    </div>
  </div>
</template>
