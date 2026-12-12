<script setup lang="ts">
/**
 * Monitor Detail — Monitor Logs (ad-hoc log records)
 *
 * A simple, self-contained "Log Records" datatable scoped to THIS monitor —
 * one row per uptime check (the monitor's own response log). Deliberately NOT a
 * full Logs Discovery integration: it reuses the checks the detail composable
 * already fetched (getMonitorChecks) and renders them as comprehensive log rows
 * (time, status, HTTP code, latency, location, message/error) so an operator can
 * read what each probe returned without leaving the drawer.
 */
import { h, computed } from "vue";
import { NTag, type DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoSectionLabel, timeCell } from "@/platform";
import { CHECK_STATUS, type UptimeCheck, type CheckStatus } from "@/types/uptime";

// Naive column spec extended with the TfoDataTable two-line-header `subtitle`.
type LogColumn = DataTableColumns<UptimeCheck>[number] & { subtitle?: string };

const props = defineProps<{
  logs: UptimeCheck[];
}>();

const { t } = useI18n();

// Most recent first, capped — a drawer log view is a recent-activity tail, not a
// full export surface (that is what Logs Discovery is for on the Platform).
const MAX_LOG_ROWS = 100;
const rows = computed<UptimeCheck[]>(() =>
  [...props.logs]
    .sort((a, b) => b.checkedAt - a.checkedAt)
    .slice(0, MAX_LOG_ROWS),
);

type TagType = "success" | "error" | "warning" | "info" | "default";
function statusTagType(status: CheckStatus): TagType {
  return (CHECK_STATUS[status]?.color as TagType) ?? "default";
}
function statusLabel(status: CheckStatus): string {
  return t(`monitoring.uptime.detail.logs.status.${status}`);
}

/** HTTP status code severity → tag color (2xx ok, 3xx info, 4xx warn, 5xx/none error). */
function codeTagType(code?: number): TagType {
  if (code === undefined || code === null || code === 0) return "default";
  if (code >= 500) return "error";
  if (code >= 400) return "warning";
  if (code >= 300) return "info";
  return "success";
}

const columns = computed<LogColumn[]>(() => [
  {
    title: t("monitoring.uptime.detail.logs.cols.time"),
    subtitle: t("monitoring.uptime.detail.logs.cols.timeSub"),
    key: "checkedAt",
    width: 170,
    render: (row) => timeCell(row.checkedAt),
  },
  {
    title: t("monitoring.uptime.detail.logs.cols.status"),
    subtitle: t("monitoring.uptime.detail.logs.cols.statusSub"),
    key: "status",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: statusTagType(row.status), size: "small", round: true, bordered: false },
        { default: () => statusLabel(row.status) },
      ),
  },
  {
    title: t("monitoring.uptime.detail.logs.cols.code"),
    subtitle: t("monitoring.uptime.detail.logs.cols.codeSub"),
    key: "statusCode",
    width: 100,
    render: (row) =>
      row.statusCode
        ? h(
            NTag,
            { type: codeTagType(row.statusCode), size: "small", bordered: false },
            { default: () => String(row.statusCode) },
          )
        : h("span", { class: "log-dim" }, "—"),
  },
  {
    title: t("monitoring.uptime.detail.logs.cols.responseTime"),
    subtitle: t("monitoring.uptime.detail.logs.cols.responseTimeSub"),
    key: "responseTime",
    width: 130,
    render: (row) =>
      h(
        "span",
        { class: "log-mono" },
        row.responseTime != null ? `${Math.round(row.responseTime)} ms` : "—",
      ),
  },
  {
    title: t("monitoring.uptime.detail.logs.cols.location"),
    subtitle: t("monitoring.uptime.detail.logs.cols.locationSub"),
    key: "location",
    width: 150,
    render: (row) => {
      const loc = row.region || row.ipAddress;
      return loc
        ? h("span", { class: "log-mono" }, loc)
        : h("span", { class: "log-dim" }, "—");
    },
  },
  {
    title: t("monitoring.uptime.detail.logs.cols.details"),
    subtitle: t("monitoring.uptime.detail.logs.cols.detailsSub"),
    key: "details",
    width: 280,
    render: (row) => {
      const text = row.error || row.message;
      // Machine-readable error_code chip (e.g. HTTP_500, ETIMEDOUT, SSL_EXPIRED)
      // rendered before the human message so failures are scannable by cause.
      const codeChip = row.errorCode
        ? h(
            NTag,
            { type: statusTagType(row.status), size: "small", bordered: false, class: "log-code" },
            { default: () => row.errorCode },
          )
        : null;
      if (!text) {
        const fallback = h(
          "span",
          { class: row.status === "success" ? "log-ok" : "log-dim" },
          row.status === "success"
            ? t("monitoring.uptime.detail.logs.healthy")
            : "—",
        );
        return codeChip
          ? h("span", { class: "log-detail-cell" }, [codeChip, fallback])
          : fallback;
      }
      const msg = h(
        "span",
        { class: row.error ? "log-error" : "log-note", title: text },
        text,
      );
      return codeChip
        ? h("span", { class: "log-detail-cell" }, [codeChip, msg])
        : msg;
    },
  },
]);

const SCROLL_X = 170 + 120 + 100 + 130 + 150 + 280;
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel
      icon="carbon:catalog"
      :label="t('monitoring.uptime.detail.logs.sectionTitle')"
      :count="rows.length"
    />
    <TfoDataTable
      :columns="columns"
      :data="rows"
      :title="t('monitoring.uptime.detail.logs.tableTitle')"
      :subtitle="t('monitoring.uptime.detail.logs.tableSubtitle')"
      icon="carbon:catalog"
      :row-key="(row: UptimeCheck) => row.id"
      show-count
      :count-label="t('monitoring.uptime.detail.logs.records')"
      searchable
      :search-placeholder="t('monitoring.uptime.detail.logs.searchPlaceholder')"
      exportable
      export-filename="monitor-logs"
      :scroll-x="SCROLL_X"
      :page-size="10"
      :empty-title="t('monitoring.uptime.detail.logs.empty')"
      size="small"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
