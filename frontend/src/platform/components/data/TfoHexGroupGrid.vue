<script setup lang="ts">
/**
 * TfoHexGroupGrid — generic cartesian density grid of grouping boxes shown above
 * a honeycomb host/pod map to drill by a dimension (region, cluster, namespace).
 * Each box renders initials + label + count + an optional health-ratio bar.
 * Clicking a box emits `select` (filter by that group); clicking the active box
 * or the badge emits `clear`. Generalised from the Infra Host Map
 * RegionGroupSection so any module can reuse it (the infra one stays in place).
 */
import { computed } from "vue";
import { TfoSectionCard, TfoBadge } from "@/platform";

export interface HexGroup {
  /** Stable key — also the value emitted on select. */
  key: string;
  /** Display label (region / cluster / namespace name). */
  label: string;
  /** Item count rendered big in the box. */
  count: number;
  /** Optional 0–100 health ratio → bottom bar width. */
  pct?: number;
  /** Optional explicit bar colour (otherwise derived from pct). */
  color?: string;
}

const props = withDefaults(
  defineProps<{
    title: string;
    icon?: string;
    groups: HexGroup[];
    selected?: string | null;
    /** Trailing unit on the default badge (e.g. "regions"). */
    countLabel?: string;
    /** When false the boxes are display-only (no hover/click). */
    selectable?: boolean;
    emptyText?: string;
  }>(),
  {
    icon: "carbon:location",
    selected: null,
    countLabel: "",
    selectable: true,
    emptyText: "",
  },
);

const emit = defineEmits<{ select: [key: string]; clear: [] }>();

function initials(label: string): string {
  return (
    label
      .split(/[^a-z0-9]+/i)
      .filter(Boolean)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 3) || "?"
  );
}

function barColor(g: HexGroup): string {
  if (g.color) return g.color;
  const p = g.pct ?? 0;
  return p >= 80 ? "#22c55e" : p >= 50 ? "#f59e0b" : "#ef4444";
}

// Box width grows with count so dense groups stand out (log-scaled, 90–180px).
function boxSize(count: number): number {
  const max = Math.max(...props.groups.map((g) => g.count), 1);
  const min = 90;
  const maxPx = 180;
  const ratio = Math.log(count + 1) / Math.log(max + 1);
  return Math.round(min + (maxPx - min) * ratio);
}

const total = computed(() => props.groups.reduce((s, g) => s + g.count, 0));
</script>

<template>
  <TfoSectionCard :title="title" :icon="icon">
    <template #actions>
      <TfoBadge
        v-if="selectable && selected"
        variant="info"
        style="cursor: pointer"
        @click="emit('clear')"
      >
        {{ selected }} ✕
      </TfoBadge>
      <TfoBadge v-else variant="default">
        {{ groups.length }} · {{ total }} {{ countLabel }}
      </TfoBadge>
    </template>

    <div class="hex-group-grid">
      <div
        v-for="g in groups"
        :key="g.key"
        class="hex-group-box"
        :class="{
          'hex-group-box--active': selected === g.key,
          'hex-group-box--static': !selectable,
        }"
        :style="{
          minWidth: `${boxSize(g.count)}px`,
          '--health-color': barColor(g),
          '--health-pct': `${g.pct ?? 0}%`,
        }"
        @click="selectable && emit('select', g.key)"
      >
        <span class="hex-group-box__initials">{{ initials(g.label) }}</span>
        <span class="hex-group-box__name">{{ g.label }}</span>
        <span class="hex-group-box__count">{{ g.count }}</span>
        <span
          v-if="g.pct !== undefined"
          class="hex-group-box__bar"
        />
      </div>

      <div
        v-if="groups.length === 0"
        class="hex-group-empty"
      >
        {{ emptyText }}
      </div>
    </div>
  </TfoSectionCard>
</template>

<style scoped src="@/platform/styles/components/_tfo-hex-group-grid.scss"></style>
