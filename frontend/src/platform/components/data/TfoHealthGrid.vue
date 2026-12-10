<script setup lang="ts">
// TfoHealthGrid — PRTG-style device health grid. Each device is a color-coded
// tile (green=up, yellow=degraded, red=down, grey=unknown) that pulses when the
// device is down, with a hover tooltip showing name / ip / uptime / alerts.
import { ref } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTooltip from "@/platform/components/overlays/TfoTooltip.vue";
import type { TfoTooltipRow } from "@/platform/components/overlays/TfoTooltip.vue";

export type HealthGridStatus = "up" | "degraded" | "down" | "unknown";

export interface HealthGridTile {
  id: string;
  name: string;
  ip?: string;
  status: HealthGridStatus;
  /** Uptime percentage (0–100). */
  uptimePct?: number;
  /** Number of active alerts. */
  activeAlerts?: number;
  /** Optional caption (e.g. device type). */
  subtitle?: string;
}

interface Props {
  tiles: HealthGridTile[];
  loading?: boolean;
  /** Label for the uptime tooltip row. */
  uptimeLabel?: string;
  /** Label for the alerts tooltip row. */
  alertsLabel?: string;
  /** Empty-state message. */
  emptyText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  loading: false,
  uptimeLabel: "Uptime",
  alertsLabel: "Active alerts",
  emptyText: "No devices to display",
});

const emit = defineEmits<{ "tile-click": [id: string] }>();

const STATUS_COLOR: Record<HealthGridStatus, string> = {
  up: "#22c55e",
  degraded: "#f59e0b",
  down: "#ef4444",
  unknown: "#94a3b8",
};

function statusColor(status: HealthGridStatus): string {
  return STATUS_COLOR[status] ?? STATUS_COLOR.unknown;
}

const LEGEND: { status: HealthGridStatus; key: string }[] = [
  { status: "up", key: "up" },
  { status: "degraded", key: "degraded" },
  { status: "down", key: "down" },
  { status: "unknown", key: "unknown" },
];

// ── Hover tooltip ────────────────────────────────────────────────────────────
const hovered = ref<HealthGridTile | null>(null);
const tipPos = ref({ x: 0, y: 0 });

function onEnter(tile: HealthGridTile, e: MouseEvent) {
  hovered.value = tile;
  tipPos.value = { x: e.clientX, y: e.clientY };
}
function onMove(e: MouseEvent) {
  if (hovered.value) tipPos.value = { x: e.clientX, y: e.clientY };
}
function onLeave() {
  hovered.value = null;
}

function tooltipRows(tile: HealthGridTile): TfoTooltipRow[] {
  const rows: TfoTooltipRow[] = [];
  if (tile.ip) rows.push({ label: "IP", value: tile.ip });
  if (tile.uptimePct != null) {
    rows.push({ label: props.uptimeLabel, value: `${tile.uptimePct.toFixed(2)}%` });
  }
  if (tile.activeAlerts != null) {
    rows.push({
      label: props.alertsLabel,
      value: String(tile.activeAlerts),
      color: tile.activeAlerts > 0 ? "#ef4444" : undefined,
    });
  }
  return rows;
}
</script>

<template>
  <div class="tfo-health-grid">
    <div
      v-if="loading"
      class="health-grid-empty"
    >
      {{ emptyText }}
    </div>
    <div
      v-else-if="tiles.length === 0"
      class="health-grid-empty"
    >
      <TfoIcon
        icon="carbon:grid"
        :size="28"
      />
      <span>{{ emptyText }}</span>
    </div>

    <template v-else>
      <div
        class="health-grid-canvas"
        @mousemove="onMove"
      >
        <button
          v-for="tile in tiles"
          :key="tile.id"
          type="button"
          class="health-tile"
          :class="{ 'is-down': tile.status === 'down', 'is-active': hovered?.id === tile.id }"
          :style="{ '--tile-color': statusColor(tile.status) }"
          @mouseenter="onEnter(tile, $event)"
          @mouseleave="onLeave"
          @click="emit('tile-click', tile.id)"
        >
          <span class="health-tile-name">{{ tile.name }}</span>
          <span
            v-if="tile.activeAlerts && tile.activeAlerts > 0"
            class="health-tile-alerts"
          >{{ tile.activeAlerts }}</span>
        </button>
      </div>

      <div class="health-grid-legend">
        <span
          v-for="l in LEGEND"
          :key="l.key"
          class="health-legend-item"
        >
          <span
            class="health-legend-swatch"
            :style="{ background: statusColor(l.status) }"
          />
          <slot
            :name="`legend-${l.key}`"
            :status="l.status"
          >{{ l.key }}</slot>
        </span>
      </div>
    </template>

    <TfoTooltip
      :visible="!!hovered"
      :x="tipPos.x"
      :y="tipPos.y"
      :title="hovered?.name"
      :subtitle="hovered?.subtitle"
      :accent-color="hovered ? statusColor(hovered.status) : undefined"
      :rows="hovered ? tooltipRows(hovered) : []"
    />
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-health-grid.scss"></style>
