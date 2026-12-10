<script setup lang="ts">
// Monitor Detail — Events + Alert History, rendered by the global
// TfoHistoryTimeline component (same History/Events standard as Status Page
// Past Incidents), with uptime-specific keys (source/count/lastSeen, alert
// triggered/resolved/duration/ackBy).
import { computed } from "vue";
import {
  TfoHistoryTimeline,
  type HistoryEntry,
  type HistoryStatus,
  type ColorKeyValueRow,
} from "@/platform";
import type { MonitorEvent, AlertHistoryItem } from "./useMonitorDetail";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const props = defineProps<{
  monitorEvents: MonitorEvent[];
  alertHistory: AlertHistoryItem[];
  formatTimestamp: (ts: number) => string;
  formatRelativeTime: (isoString: string) => string;
  getAlertTypeColor: (type: string) => "error" | "success" | "warning" | "info";
  getAlertSeverityColor: (severity: string) => string;
}>();

function eventRows(event: MonitorEvent): ColorKeyValueRow[] {
  return [
    { key: t("monitoring.uptime.detail.events.source"), value: event.source, icon: "carbon:data-base", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.uptime.detail.events.count"), value: event.count, icon: "carbon:hashtag", iconColor: "#8b5cf6", mono: true },
    {
      key: t("monitoring.uptime.detail.events.lastSeen"),
      value: `${props.formatRelativeTime(event.lastSeen)} (${props.formatTimestamp(new Date(event.lastSeen).getTime())})`,
      icon: "carbon:time",
      iconColor: "#f59e0b",
      mono: true,
    },
  ];
}

function alertRows(alert: AlertHistoryItem): ColorKeyValueRow[] {
  const rows: ColorKeyValueRow[] = [
    { key: t("monitoring.uptime.detail.alerts.triggered"), value: props.formatRelativeTime(alert.triggeredAt), icon: "carbon:play-filled-alt", iconColor: "#f59e0b", mono: true },
  ];
  if (alert.resolvedAt) {
    rows.push({ key: t("monitoring.uptime.detail.alerts.resolved"), value: props.formatRelativeTime(alert.resolvedAt), icon: "carbon:checkmark-filled", iconColor: "#22c55e", mono: true });
  }
  if (alert.duration) {
    rows.push({ key: t("monitoring.uptime.detail.alerts.duration"), value: alert.duration, icon: "carbon:time", iconColor: "#0ea5e9", mono: true });
  }
  if (alert.acknowledgedBy) {
    rows.push({ key: t("monitoring.uptime.detail.alerts.ackBy"), value: alert.acknowledgedBy, icon: "carbon:user", iconColor: "#14b8a6" });
  }
  return rows;
}

const eventStatus = (severity: string): HistoryStatus =>
  severity === "error" ? "error" : severity === "warning" ? "warning" : severity === "success" ? "success" : "info";

const eventEntries = computed<HistoryEntry[]>(() =>
  props.monitorEvents.map((event, idx) => ({
    id: idx,
    status: eventStatus(event.severity),
    label: event.type,
    summary: event.message,
    rows: eventRows(event),
    rowsTitle: t("monitoring.uptime.detail.events.details"),
    rowsIcon: "carbon:list",
  })),
);

const alertEntries = computed<HistoryEntry[]>(() =>
  props.alertHistory.map((alert) => ({
    id: alert.id,
    status: props.getAlertTypeColor(alert.type),
    icon:
      alert.type === "firing"
        ? "carbon:warning-filled"
        : alert.type === "resolved"
          ? "carbon:checkmark-filled"
          : "carbon:user-filled",
    label: alert.title,
    badges: [
      { label: alert.type.toUpperCase(), color: props.getAlertTypeColor(alert.type) },
      { label: alert.severity.toUpperCase(), color: props.getAlertSeverityColor(alert.severity) },
    ],
    summary: alert.message,
    rows: alertRows(alert),
    rowsTitle: t("monitoring.uptime.detail.alerts.timeline"),
    rowsIcon: "carbon:time",
  })),
);
</script>

<template>
  <div class="detail-section">
    <TfoHistoryTimeline
      :title="t('monitoring.uptime.detail.events.sectionTitle')"
      icon="carbon:event-schedule"
      :entries="eventEntries"
      :empty-text="t('monitoring.uptime.detail.events.empty')"
    />
  </div>
  <div class="detail-section">
    <TfoHistoryTimeline
      :title="t('monitoring.uptime.detail.alerts.sectionTitle')"
      icon="carbon:warning-alt"
      :entries="alertEntries"
      :empty-text="t('monitoring.uptime.detail.alerts.empty')"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
