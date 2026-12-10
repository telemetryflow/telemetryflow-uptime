<script setup lang="ts">
// Shared Event History section for the Service Map detail panels
// (Service Details + Application Details). Rendered by the global
// TfoHistoryTimeline (History/Events standard). Owns its OWN events fetch via
// useResourceEvents.fetchGenericEvents, keyed by the item's real identity
// (service/application name), so it streams lazily when the panel opens or the
// selected item changes. NO mock: in mock mode / with no events it falls back
// to the standard TfoHistoryTimeline empty state.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoHistoryTimeline,
  type HistoryEntry,
  type HistoryStatus,
  type ColorKeyValueRow,
} from "@/platform";
import {
  useResourceEvents,
  type ResourceEvent,
} from "@/composables/useResourceEvents";
import { formatDateTime } from "@/utils/format";
import { config } from "@/config";

const props = defineProps<{
  // Real identity of the service/application to search events for.
  name: string;
  // Optional service-name scope passed to the logs query.
  source?: string;
}>();

const { t } = useI18n();

const { events, fetchGenericEvents } = useResourceEvents();

watch(
  () => props.name,
  (name) => {
    if (name && !config.useMock) {
      fetchGenericEvents(name, props.source ?? name);
    }
  },
  { immediate: true },
);

function mapStatus(raw: string): HistoryStatus {
  switch (raw.toLowerCase()) {
    case "normal":
    case "success":
      return "success";
    case "warning":
    case "warn":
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

function eventRows(e: ResourceEvent): ColorKeyValueRow[] {
  const rows: ColorKeyValueRow[] = [
    { key: t("common.source"), value: e.source || "-", icon: "carbon:data-base", iconColor: "#3b82f6", mono: true },
    { key: t("common.count"), value: e.count, icon: "carbon:hashtag", iconColor: "#8b5cf6", mono: true },
  ];
  if (e.firstSeen) {
    rows.push({ key: t("common.firstSeen"), value: formatDateTime(new Date(e.firstSeen)), icon: "carbon:play-filled-alt", iconColor: "#f59e0b", mono: true });
  }
  if (e.lastSeen) {
    rows.push({ key: t("common.lastSeen"), value: formatDateTime(new Date(e.lastSeen)), icon: "carbon:time", iconColor: "#0ea5e9", mono: true });
  }
  return rows;
}

const entries = computed<HistoryEntry[]>(() =>
  events.value.map((event, idx) => {
    const status = mapStatus(event.type);
    return {
      id: `svm-event-${idx}`,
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
