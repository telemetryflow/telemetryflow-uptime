<script setup lang="ts">
// Async-loaded section of AgentDetailsPanel: agent events, rendered by the global
// TfoHistoryTimeline (History/Events standard). Owns its own events fetch so it
// streams in parallel with the other panel sections.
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
import type { AgentInfo } from "@/types/agent";
import { config } from "@/config";

const props = defineProps<{
  agent: AgentInfo;
}>();
const { t } = useI18n();

const { events: agentEvents, fetchGenericEvents: fetchAgentEventsApi } =
  useResourceEvents();

watch(
  () => props.agent,
  (agent) => {
    if (agent && !config.useMock) {
      fetchAgentEventsApi(
        agent.systemInfo?.hostname || agent.name || agent.id,
        "tfo.agent",
      );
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
    { key: t("monitoring.agent.fieldSource"), value: e.source || "-", icon: "carbon:data-base", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.agent.fieldType"), value: e.type, icon: "carbon:tag", iconColor: "#8b5cf6" },
    { key: t("monitoring.agent.fieldCount"), value: e.count, icon: "carbon:hashtag", iconColor: "#14b8a6", mono: true },
  ];
  if (e.firstSeen) {
    rows.push({ key: t("monitoring.agent.fieldFirstSeen"), value: formatDateTime(new Date(e.firstSeen)), icon: "carbon:play-filled-alt", iconColor: "#f59e0b", mono: true });
  }
  if (e.lastSeen) {
    rows.push({ key: t("monitoring.agent.fieldLastSeen"), value: formatDateTime(new Date(e.lastSeen)), icon: "carbon:time", iconColor: "#0ea5e9", mono: true });
  }
  return rows;
}

const entries = computed<HistoryEntry[]>(() =>
  agentEvents.value.map((event, idx) => ({
    id: `agent-event-${idx}`,
    status: mapStatus(event.type),
    label: event.reason,
    summary: event.message,
    rows: eventRows(event),
    rowsTitle: t("common.details"),
    rowsIcon: "carbon:list",
  })),
);
</script>

<template>
  <TfoHistoryTimeline
    :title="t('monitoring.agent.events')"
    icon="carbon:event-schedule"
    :count="agentEvents.length"
    :entries="entries"
    :empty-text="t('monitoring.agent.noEventsRecorded')"
  />
</template>
