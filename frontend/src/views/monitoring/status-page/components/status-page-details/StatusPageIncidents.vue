<script setup lang="ts">
// Past Incidents — now rendered by the global TfoHistoryTimeline component.
// Data is mapped 1:1 to HistoryEntry[] so the design is identical to before
// (status node + TYPE/IMPACT badges + message code-box + Started/Resolved rows).
import { computed } from "vue";
import {
  TfoHistoryTimeline,
  type HistoryEntry,
  type ColorKeyValueRow,
} from "@/platform";
import type { IncidentImpact } from "@/types/statuspage";
import { INCIDENT_IMPACT } from "@/types/statuspage";
import { formatRelativeTime, getIncidentTypeColor } from "./useStatusPageDetail";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface IncidentRow {
  id: string;
  title: string;
  status: string;
  impact: IncidentImpact;
  type: string;
  message: string;
  triggeredAt: string;
  resolvedAt?: string;
  sortTime: number;
}

const props = defineProps<{
  incidents: IncidentRow[];
  total: number;
  totalPages: number;
}>();

const page = defineModel<number>("page", { required: true });

function incidentRows(incident: IncidentRow): ColorKeyValueRow[] {
  const rows: ColorKeyValueRow[] = [
    {
      key: t("monitoring.statusPage.started"),
      value: formatRelativeTime(incident.triggeredAt),
      icon: "carbon:play-filled-alt",
      iconColor: "#f59e0b",
      mono: true,
    },
  ];
  if (incident.resolvedAt) {
    rows.push({
      key: t("monitoring.statusPage.resolved"),
      value: formatRelativeTime(incident.resolvedAt),
      icon: "carbon:checkmark-filled",
      iconColor: "#22c55e",
      mono: true,
    });
  }
  return rows;
}

const entries = computed<HistoryEntry[]>(() =>
  props.incidents.map((incident) => ({
    id: incident.id,
    status: getIncidentTypeColor(incident.type),
    icon:
      incident.type === "firing"
        ? "carbon:warning-filled"
        : "carbon:checkmark-filled",
    label: incident.title,
    badges: [
      { label: incident.type.toUpperCase(), color: getIncidentTypeColor(incident.type) },
      {
        label: INCIDENT_IMPACT[incident.impact]?.label ?? "",
        color: INCIDENT_IMPACT[incident.impact]?.color,
      },
    ],
    summary: incident.message,
    rows: incidentRows(incident),
    rowsTitle: t("monitoring.statusPage.timeline"),
    rowsIcon: "carbon:time",
  })),
);
</script>

<template>
  <div class="detail-section">
    <TfoHistoryTimeline
      v-model:page="page"
      :title="t('monitoring.statusPage.pastIncidents', { n: total })"
      icon="carbon:warning-alt"
      :entries="entries"
      :total-pages="totalPages"
      :empty-text="t('monitoring.statusPage.noIncidentsReported')"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
