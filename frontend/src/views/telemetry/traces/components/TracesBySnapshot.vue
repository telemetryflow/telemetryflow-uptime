<script setup lang="ts">
import { h, onMounted } from "vue";
import { NTag } from "naive-ui";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import TfoTableTitleCell from "@/platform/components/tables/TfoTableTitleCell.vue";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";
import type { TraceSummary } from "@/types";
import { formatDuration, formatTimestamp } from "@/utils/format";
import { withSortableColumns } from "@/utils";
import { useTraceAlerting } from "../useTraceAlerting";

const { t } = useI18n();

defineProps<{
  traces: TraceSummary[];
  loading: boolean;
}>();

const emit = defineEmits<{
  "trace-click": [traceId: string];
}>();

const {
  showAlertModal,
  editingAlertRule,
  alertInitialName,
  alertInitialDescription,
  alertInitialQuery,
  fetchTraceAlertRules,
  findRuleForTarget,
  openAlertForTarget,
  handleModalSave,
} = useTraceAlerting();

onMounted(() => {
  void fetchTraceAlertRules();
});

/** Open the alert modal prefilled from a snapshot trace row (error signal). */
function handleSnapshotAlert(row: TraceSummary) {
  openAlertForTarget({
    service: row.rootService,
    operation: row.rootOperation,
    signal: "error",
  });
}

// Service color palette (same hash pattern as TraceListItem)
const serviceColors = [
  "#3b82f6", "#22c55e", "#f59e0b", "#8b5cf6", "#ec4899",
  "#06b6d4", "#f97316", "#14b8a6", "#6366f1", "#84cc16",
];

function getServiceColor(service: string): string {
  let hash = 0;
  for (let i = 0; i < service.length; i++) {
    hash = service.charCodeAt(i) + ((hash << 5) - hash);
  }
  return serviceColors[Math.abs(hash) % serviceColors.length];
}

const columns = withSortableColumns<TraceSummary>([
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colTimestamp"),
        caption: t("telemetry.traces.snapshot.capTraceStartTime"),
      }),
    key: "startTime",
    width: 180,
    defaultSortOrder: "descend" as const,
    sorter: (a: TraceSummary, b: TraceSummary) => a.startTime - b.startTime,
    render: (row: TraceSummary) =>
      h("span", { style: "font-size: 0.72rem; color: var(--text-tertiary)" }, formatTimestamp(row.startTime)),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colOperation"),
        caption: t("telemetry.traces.snapshot.capRootOperationService"),
      }),
    key: "rootOperation",
    minWidth: 240,
    ellipsis: { tooltip: true },
    sorter: (a: TraceSummary, b: TraceSummary) =>
      a.rootOperation.localeCompare(b.rootOperation),
    render: (row: TraceSummary) =>
      h(TfoTableTitleCell, {
        title: row.rootOperation,
        subtitle: row.rootService,
        size: "sm",
      }),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colDuration"),
        caption: t("telemetry.traces.snapshot.capFastMediumSlow"),
        align: "right",
      }),
    key: "duration",
    width: 150,
    align: "right" as const,
    sorter: (a: TraceSummary, b: TraceSummary) => a.duration - b.duration,
    render: (row: TraceSummary) => {
      // Color-coded thresholds: green fast / amber medium / red slow.
      const color =
        row.duration > 1000
          ? "#ef4444"
          : row.duration > 100
            ? "#f59e0b"
            : "#22c55e";
      return h(
        "span",
        {
          style: {
            fontFamily: "'SF Mono', Monaco, 'Courier New', monospace",
            fontSize: "0.72rem",
            fontWeight: "600",
            color,
          },
        },
        formatDuration(row.duration),
      );
    },
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colSpans"),
        caption: t("telemetry.traces.snapshot.capSpanCount"),
        align: "center",
      }),
    key: "spanCount",
    width: 100,
    align: "center" as const,
    sorter: (a: TraceSummary, b: TraceSummary) => a.spanCount - b.spanCount,
    render: (row: TraceSummary) =>
      h(
        NTag,
        { size: "tiny", type: "info", round: true, bordered: false },
        () => String(row.spanCount),
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colErrors"),
        caption: t("telemetry.traces.snapshot.capErrorCount"),
        align: "center",
      }),
    key: "errorCount",
    width: 120,
    align: "center" as const,
    sorter: (a: TraceSummary, b: TraceSummary) => a.errorCount - b.errorCount,
    render: (row: TraceSummary) =>
      row.errorCount > 0
        ? h(
            NTag,
            { size: "small", type: "error", round: true, bordered: false },
            () => String(row.errorCount),
          )
        : h("span", { style: "color: var(--n-text-color-3)" }, "0"),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colLogs"),
        caption: t("telemetry.traces.snapshot.capCorrelatedLogs"),
        align: "center",
      }),
    key: "hasLogs",
    width: 120,
    align: "center" as const,
    render: (row: TraceSummary) =>
      row.hasLogs
        ? h(
            NTag,
            { size: "tiny", type: "success", round: true, bordered: false },
            () =>
              h("span", { style: "display: flex; align-items: center; gap: 2px" }, [
                h(TfoIcon, { icon: "document", width: 11, height: 11 }),
                ` ${t("telemetry.traces.snapshot.logsTag")}`,
              ]),
          )
        : h("span", { style: "color: var(--n-text-color-3)" }, "\u2014"),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colServices"),
        caption: t("telemetry.traces.snapshot.capServiceBreakdown"),
      }),
    key: "services",
    width: 200,
    render: (row: TraceSummary) =>
      h(
        "div",
        { style: "display: flex; gap: 4px; flex-wrap: wrap" },
        [
          ...(row.services || []).slice(0, 3).map((svc) =>
            h(
              NTag,
              {
                size: "tiny",
                bordered: false,
                style: {
                  backgroundColor: `${getServiceColor(svc)}20`,
                  color: getServiceColor(svc),
                },
              },
              () => svc,
            ),
          ),
          ...(row.services.length > 3
            ? [
                h(
                  "span",
                  {
                    style:
                      "font-size: 0.75rem; color: var(--n-text-color-3); display: flex; align-items: center",
                  },
                  `+${row.services.length - 3}`,
                ),
              ]
            : []),
        ],
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.snapshot.colTraceId"),
        caption: t("telemetry.traces.snapshot.capFirst16"),
      }),
    key: "traceId",
    width: 180,
    render: (row: TraceSummary) =>
      h(
        "code",
        {
          style:
            "font-family: 'SF Mono', Monaco, 'Courier New', monospace; font-size: 0.75rem; color: var(--n-text-color-3)",
        },
        row.traceId.slice(0, 16) + "\u2026",
      ),
  },
  {
    title: t("telemetry.traces.action"),
    key: "actions",
    width: 130,
    fixed: "right" as const,
    align: "center" as const,
    render: (row: TraceSummary) => {
      const existing = findRuleForTarget({
        service: row.rootService,
        operation: row.rootOperation,
        signal: "error",
      });
      return h(TfoTableActions, {
        actions: [
          {
            key: "view",
            icon: "arrow-right",
            label: t("telemetry.traces.snapshot.viewTrace"),
            variant: "primary",
          },
          {
            key: "create-alert",
            icon: existing ? "edit" : "alarm-add",
            label: existing ? t("telemetry.traces.alerts.editAlert") : t("telemetry.traces.alerts.createAlert"),
          },
        ],
        onAction: (key: string) => {
          if (key === "create-alert") {
            handleSnapshotAlert(row);
            return;
          }
          emit("trace-click", row.traceId);
        },
      });
    },
  },
]);
</script>

<template>
  <div class="table-content">
    <TfoDataTable
      :title="t('telemetry.traces.snapshot.title')"
      icon="carbon:time"
      :columns="columns"
      :data="traces"
      :loading="loading"
      searchable
      :search-placeholder="t('telemetry.traces.snapshot.searchTraces')"
      exportable
      export-filename="traces-by-snapshot"
      :scroll-x="1000"
    />

    <!-- Alert Rule Create/Edit Modal — queryTarget: "traces" -->
    <AlertRuleFormModal
      v-model:show="showAlertModal"
      :rule="editingAlertRule"
      :initial-name="editingAlertRule ? '' : alertInitialName"
      :initial-description="editingAlertRule ? '' : alertInitialDescription"
      :initial-query="editingAlertRule ? '' : alertInitialQuery"
      @save="handleModalSave"
    />
  </div>
</template>
