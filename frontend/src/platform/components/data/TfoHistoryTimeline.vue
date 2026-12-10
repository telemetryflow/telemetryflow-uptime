<script setup lang="ts">
// TfoHistoryTimeline — GLOBAL standard for a "history / events" timeline.
// Generalized from the Status Page "Past Incidents" design: a titled section of
// vertical timeline entries, each = a colored status node + badges + an optional
// summary code-box + an optional nested TfoKeyValueColor "timeline" of rows.
// Reused by Status Page (Past Incidents) and Uptime (Events / Alert History);
// every feature maps its data to HistoryEntry[] and adds its own badges/rows.
import { NTag, NTimeline, NTimelineItem } from "naive-ui";
import TfoSectionLabel from "@/platform/components/detail/TfoSectionLabel.vue";
import TfoKeyValueColor, {
  type ColorKeyValueRow,
} from "@/platform/components/tables/TfoKeyValueColor.vue";

export type HistoryStatus =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "default";

export interface HistoryBadge {
  /** Text shown in the tag. Already-localized (t(...)) by the caller. */
  label: string;
  /** Semantic status → Naive tag color, OR a hex string for a custom tint. */
  color?: HistoryStatus | string;
}

export interface HistoryEntry {
  id: string | number;
  /** Drives the node color + default node icon. */
  status?: HistoryStatus;
  /** Override the node icon (carbon:*). Defaults per status. */
  icon?: string;
  /** Right-of-node label (e.g. the incident/alert title). */
  label?: string;
  badges?: HistoryBadge[];
  /** Monospace summary line rendered in a code-box (e.g. the message). */
  summary?: string;
  /** Nested TfoKeyValueColor rows (e.g. Started / Resolved). */
  rows?: ColorKeyValueRow[];
  /** Nested section title (default from `rowsTitle` prop). */
  rowsTitle?: string;
  /** Nested section icon (default from `rowsIcon` prop). */
  rowsIcon?: string;
}

const props = withDefaults(
  defineProps<{
    /** Section header title (localized). */
    title: string;
    /** Section header icon (carbon:*). */
    icon?: string;
    /** Optional header count badge. */
    count?: number;
    entries: HistoryEntry[];
    /** Default nested-section title/icon when an entry omits its own. */
    rowsTitle?: string;
    rowsIcon?: string;
    emptyText?: string;
    emptyIcon?: string;
    /** Optional pagination (omit both to hide the pager). */
    totalPages?: number;
  }>(),
  {
    icon: "carbon:time",
    count: undefined,
    rowsTitle: "",
    rowsIcon: "carbon:time",
    emptyText: "",
    emptyIcon: "carbon:checkmark-outline",
    totalPages: 1,
  },
);

const page = defineModel<number>("page", { default: 1 });

const SEMANTIC = new Set(["success", "warning", "error", "info", "default"]);

const STATUS_COLOR: Record<HistoryStatus, string> = {
  success: "#22c55e",
  warning: "#f59e0b",
  error: "#ef4444",
  info: "#3b82f6",
  default: "#94a3b8",
};

const STATUS_ICON: Record<HistoryStatus, string> = {
  success: "carbon:checkmark-filled",
  warning: "carbon:warning-filled",
  error: "carbon:warning-filled",
  info: "carbon:information-filled",
  default: "carbon:dot-mark",
};

function nodeColor(e: HistoryEntry): string {
  return STATUS_COLOR[e.status ?? "default"];
}
function nodeIcon(e: HistoryEntry): string {
  return e.icon ?? STATUS_ICON[e.status ?? "default"];
}
function timelineType(e: HistoryEntry): "success" | "warning" | "error" | "info" | "default" {
  return e.status ?? "default";
}
/** A semantic badge color maps to an NTag `type`; a hex string tints inline. */
function badgeType(b: HistoryBadge): "success" | "warning" | "error" | "info" | "default" | undefined {
  return b.color && SEMANTIC.has(b.color) ? (b.color as any) : undefined;
}
function badgeStyle(b: HistoryBadge): Record<string, string> | undefined {
  if (!b.color || SEMANTIC.has(b.color)) return undefined;
  return { backgroundColor: `${b.color}20`, color: b.color };
}
</script>

<template>
  <div class="tfo-history">
    <TfoSectionLabel
      :icon="icon"
      :label="title"
      :count="count"
    />

    <NTimeline v-if="entries.length > 0" class="tfo-history__timeline">
      <NTimelineItem
        v-for="entry in entries"
        :key="entry.id"
        :type="timelineType(entry)"
        :label="entry.label"
      >
        <template #icon>
          <div
            class="tfo-history__node"
            :style="{ backgroundColor: nodeColor(entry) }"
          >
            <TfoIcon :icon="nodeIcon(entry)" />
          </div>
        </template>
        <div class="tfo-history__content">
          <div v-if="entry.badges?.length" class="tfo-history__badges">
            <NTag
              v-for="(b, i) in entry.badges"
              :key="i"
              size="small"
              round
              :bordered="false"
              :type="badgeType(b)"
              :style="badgeStyle(b)"
            >
              {{ b.label }}
            </NTag>
          </div>
          <div v-if="entry.summary" class="tfo-history__summary">
            <code>{{ entry.summary }}</code>
          </div>
          <TfoKeyValueColor
            v-if="entry.rows?.length"
            :title="entry.rowsTitle ?? props.rowsTitle"
            :icon="entry.rowsIcon ?? props.rowsIcon"
            :rows="entry.rows"
          />
        </div>
      </NTimelineItem>
    </NTimeline>

    <div v-else class="tfo-history__empty">
      <TfoIcon :icon="emptyIcon" class="tfo-history__empty-icon" />
      <span>{{ emptyText }}</span>
    </div>

    <div v-if="totalPages > 1" class="tfo-history__pager">
      <button class="tfo-history__pager-btn" :disabled="page <= 1" @click="page--">
        <TfoIcon icon="carbon:chevron-left" />
      </button>
      <span class="tfo-history__pager-info">{{ page }} / {{ totalPages }}</span>
      <button class="tfo-history__pager-btn" :disabled="page >= totalPages" @click="page++">
        <TfoIcon icon="carbon:chevron-right" />
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-history-timeline.scss"></style>
