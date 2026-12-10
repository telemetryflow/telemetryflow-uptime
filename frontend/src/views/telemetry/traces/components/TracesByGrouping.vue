<script setup lang="ts">
/**
 * TracesByGrouping.vue
 *
 * Groups traces by (rootService, rootOperation) and renders them in a
 * TfoDataTable with a title+subtitle Service column. The grouping logic is
 * identical to the previous custom card list — only the presentation moved
 * to TfoDataTable. Emits `trace-click` carrying a TraceSummary (preserved
 * from the previous component so TracesListSection's normalizer is
 * unchanged).
 */
import { h, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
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

interface TraceGroup {
  key: string;
  rootService: string;
  rootOperation: string;
  count: number;
  avgDuration: number;
  minDuration: number;
  maxDuration: number;
  totalErrors: number;
  avgSpanCount: number;
  latestTime: number;
  traces: TraceSummary[];
}

const { t } = useI18n();

const props = defineProps<{
  traces: TraceSummary[];
  loading: boolean;
}>();

const emit = defineEmits<{
  "trace-click": [trace: TraceSummary];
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

/** Open the alert modal prefilled from a service-grouped trace row (error signal). */
function handleGroupAlert(row: TraceGroup) {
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

// ─── Grouping logic (unchanged from previous custom card list) ──────────────
const groupedTraces = computed((): TraceGroup[] => {
  const groups = new Map<string, TraceGroup>();
  for (const trace of props.traces) {
    const key = `${trace.rootService}::${trace.rootOperation}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        rootService: trace.rootService,
        rootOperation: trace.rootOperation,
        count: 0,
        avgDuration: 0,
        minDuration: Infinity,
        maxDuration: 0,
        totalErrors: 0,
        avgSpanCount: 0,
        latestTime: 0,
        traces: [],
      });
    }
    const g = groups.get(key)!;
    g.count++;
    g.traces.push(trace);
    g.totalErrors += trace.errorCount;
    g.minDuration = Math.min(g.minDuration, trace.duration);
    g.maxDuration = Math.max(g.maxDuration, trace.duration);
    g.latestTime = Math.max(g.latestTime, trace.startTime);
  }
  for (const g of groups.values()) {
    g.avgDuration = g.traces.reduce((s, t) => s + t.duration, 0) / g.count;
    g.avgSpanCount = Math.round(
      g.traces.reduce((s, t) => s + t.spanCount, 0) / g.count,
    );
  }
  return [...groups.values()].sort((a, b) => b.latestTime - a.latestTime);
});

// ─── Columns ──────────────────────────────────────────────────────────────────
const columns = withSortableColumns<TraceGroup>([
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.grouping.colService"),
        caption: t("telemetry.traces.grouping.capRootServiceOperation"),
      }),
    key: "rootService",
    minWidth: 240,
    sorter: (a: TraceGroup, b: TraceGroup) =>
      a.rootService.localeCompare(b.rootService),
    render: (row: TraceGroup) =>
      h("div", { style: "display: flex; align-items: center; gap: 8px" }, [
        h(
          "span",
          {
            style: {
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "24px",
              height: "24px",
              borderRadius: "6px",
              flexShrink: "0",
              backgroundColor: `${getServiceColor(row.rootService)}20`,
              color: getServiceColor(row.rootService),
            },
          },
          [h(TfoIcon, { icon: "flow", width: 14, height: 14 })],
        ),
        h(TfoTableTitleCell, {
          title: row.rootService,
          subtitle: row.rootOperation,
          size: "sm",
        }),
      ]),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.grouping.colTraces"),
        caption: t("telemetry.traces.grouping.capGroupSize"),
        align: "center",
      }),
    key: "count",
    width: 110,
    align: "center" as const,
    sorter: (a: TraceGroup, b: TraceGroup) => a.count - b.count,
    render: (row: TraceGroup) =>
      h(
        NTag,
        { size: "small", type: "info", round: true, bordered: false },
        () => String(row.count),
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.grouping.colDurationRange"),
        caption: t("telemetry.traces.grouping.capMinMax"),
        align: "right",
      }),
    key: "minDuration",
    width: 200,
    align: "right" as const,
    sorter: (a: TraceGroup, b: TraceGroup) => a.minDuration - b.minDuration,
    render: (row: TraceGroup) =>
      h(
        "span",
        {
          style: {
            fontFamily: "'SF Mono', Monaco, 'Courier New', monospace",
            fontSize: "0.72rem",
          },
        },
        `${formatDuration(row.minDuration)} – ${formatDuration(row.maxDuration)}`,
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.grouping.colErrors"),
        caption: t("telemetry.traces.grouping.capTotalInGroup"),
        align: "center",
      }),
    key: "totalErrors",
    width: 120,
    align: "center" as const,
    sorter: (a: TraceGroup, b: TraceGroup) => a.totalErrors - b.totalErrors,
    render: (row: TraceGroup) =>
      row.totalErrors > 0
        ? h(
            NTag,
            { size: "small", type: "error", round: true, bordered: false },
            () => String(row.totalErrors),
          )
        : h("span", { style: "color: var(--text-tertiary)" }, "0"),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("telemetry.traces.grouping.colLastSeen"),
        caption: t("telemetry.traces.grouping.capLatestTraceTime"),
        align: "right",
      }),
    key: "latestTime",
    width: 180,
    align: "right" as const,
    defaultSortOrder: "descend" as const,
    sorter: (a: TraceGroup, b: TraceGroup) => a.latestTime - b.latestTime,
    render: (row: TraceGroup) =>
      h("span", { style: "font-size: 0.72rem; color: var(--text-tertiary)" }, formatTimestamp(row.latestTime)),
  },
  {
    title: t("telemetry.traces.action"),
    key: "actions",
    width: 130,
    fixed: "right" as const,
    align: "center" as const,
    render: (row: TraceGroup) => {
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
            label: t("telemetry.traces.grouping.viewDetails"),
            variant: "primary",
          },
          {
            key: "create-alert",
            icon: existing ? "edit" : "notification",
            label: existing ? t("telemetry.traces.alerts.editAlert") : t("telemetry.traces.alerts.createAlert"),
          },
        ],
        onAction: (key: string) => {
          if (key === "create-alert") {
            handleGroupAlert(row);
            return;
          }
          // Emit the most recent trace in the group so the orchestrator can
          // route to /traces/:id for the canonical trace detail view.
          const latest = row.traces.reduce((a, b) =>
            a.startTime > b.startTime ? a : b,
          );
          emit("trace-click", latest);
        },
      });
    },
  },
]);
</script>

<template>
  <div class="table-content">
    <TfoDataTable
      :title="t('telemetry.traces.grouping.title')"
      icon="flow"
      :columns="columns"
      :data="groupedTraces"
      :loading="loading"
      searchable
      :search-placeholder="t('telemetry.traces.grouping.searchServices')"
      exportable
      export-filename="traces-by-grouping"
      :scroll-x="1000"
      :row-key="(row: TraceGroup) => row.key"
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
