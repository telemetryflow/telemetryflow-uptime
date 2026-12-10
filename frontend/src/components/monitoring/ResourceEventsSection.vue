<script setup lang="ts">
// Shared resource-events section for K8s / infra detail drawers — now rendered
// by the global TfoHistoryTimeline (History/Events standard). Severity → status
// node + badge; message → summary; source/count/first-last seen → nested rows.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoHistoryTimeline,
  type HistoryEntry,
  type HistoryStatus,
  type ColorKeyValueRow,
} from "@/platform";
import { formatDateTime } from "@/utils/format";
import type { ResourceEvent } from "@/composables/useResourceEvents";

const props = withDefaults(
  defineProps<{
    events: ResourceEvent[];
    loading?: boolean;
    maxItems?: number;
  }>(),
  { loading: false, maxItems: 50 },
);

const { t } = useI18n();

function mapStatus(raw: string): HistoryStatus {
  switch (raw.toLowerCase()) {
    case "normal":
    case "success":
      return "success";
    case "warn":
    case "warning":
      return "warning";
    case "error":
    case "fatal":
      return "error";
    case "info":
      return "info";
    default:
      return "default";
  }
}

function formatEventTime(ts: number | string): string {
  // ts may arrive as an epoch-ms number OR an ISO string — coerce to ms so the
  // relative diff never becomes NaN (string subtraction → "NaNs ago").
  const ms = typeof ts === "number" ? ts : new Date(ts).getTime();
  if (!ms || Number.isNaN(ms)) return "-";
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);
  let relative: string;
  if (diffDay > 0) relative = `${diffDay}d${diffHour % 24}h ago`;
  else if (diffHour > 0) relative = `${diffHour}h${diffMin % 60}m ago`;
  else if (diffMin > 0) relative = `${diffMin}m${diffSec % 60}s ago`;
  else relative = `${diffSec}s ago`;
  return `${relative} (${formatDateTime(new Date(ms))})`;
}

function eventRows(e: ResourceEvent): ColorKeyValueRow[] {
  const rows: ColorKeyValueRow[] = [
    { key: t("common.source"), value: e.source || "-", icon: "carbon:data-base", iconColor: "#3b82f6", mono: true },
    { key: t("common.count"), value: e.count, icon: "carbon:hashtag", iconColor: "#8b5cf6", mono: true },
  ];
  if (e.firstSeen) {
    rows.push({ key: t("common.firstSeen"), value: formatEventTime(e.firstSeen), icon: "carbon:play-filled-alt", iconColor: "#f59e0b", mono: true });
  }
  rows.push({ key: t("common.lastSeen"), value: formatEventTime(e.lastSeen), icon: "carbon:time", iconColor: "#0ea5e9", mono: true });
  return rows;
}

const entries = computed<HistoryEntry[]>(() =>
  props.events.slice(0, props.maxItems).map((event, idx) => {
    const status = mapStatus(event.type);
    return {
      id: idx,
      status,
      label: event.reason,
      badges: [{ label: event.type.toUpperCase(), color: status }],
      summary: event.message,
      rows: eventRows(event),
      rowsTitle: t("common.details"),
      rowsIcon: "carbon:list",
    };
  }),
);
</script>

<template>
  <TfoHistoryTimeline
    :title="t('common.events')"
    icon="carbon:event-schedule"
    :count="events.length"
    :entries="entries"
    :empty-text="t('common.noEvents')"
  />
</template>
