<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// AlertsListSection — the firing/resolved alerts table plus the row-detail
// drawer. Severity dot + two-line name/resource + status badge + Action menu.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useMessage } from "naive-ui";
import type { DataTableColumn } from "naive-ui";
import {
  TfoDataTable,
  TfoBadge,
  TfoTableActionMenu,
  TfoDetailPanel,
  TfoKeyValueGrid,
  TfoHistoryTimelineEvents,
  TfoButton,
  TfoStatCard,
  TfoChartPanel,
  TfoSectionCard,
} from "@/platform";
import TfoAlertDetail from "@/platform/components/detail/TfoAlertDetail.vue";
import TfoDescBox from "@/platform/components/detail/TfoDescBox.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { EChartsOption } from "echarts";
import type { TableActionItem } from "@/platform/components/tables/TfoTableActionMenu.vue";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import { getGraphById } from "@/constants/graph-registry";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatTimestamp } from "@/utils/format";
import { alertingApi } from "@/api/alerting";
import type { Alert, AlertSeverity, AlertPriority } from "@/types";
import { renderAlertTemplate, formatAlertDuration, alertSource } from "../useAlertsData";

const props = defineProps<{
  alerts: Alert[];
  selectedAlert: Alert | null;
}>();

const emit = defineEmits<{
  "row-click": [alert: Alert];
  acknowledge: [id: string];
  silence: [id: string];
  resolve: [id: string];
}>();

const layoutStore = useLayoutStore();
const router = useRouter();
const message = useMessage();
const { t } = useI18n();

const SEVERITY_HEX: Record<AlertSeverity, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

// Priority badge styling — P1 most urgent (red) through P5 (neutral).
const PRIORITY_LABEL: Record<AlertPriority, string> = {
  P1: "P1",
  P2: "P2",
  P3: "P3",
  P4: "P4",
  P5: "P5",
};

function dot(color: string) {
  return h("span", {
    style: {
      display: "inline-block",
      width: "10px",
      height: "10px",
      borderRadius: "50%",
      background: color,
      flexShrink: "0",
    },
  });
}

const columns = computed<DataTableColumn<Alert>[]>(() => [
  {
    title: t("alerts.list.table.severity"),
    subtitle: t("alerts.list.table.tier"),
    key: "severity",
    width: 110,
    render: (row) =>
      h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        dot(SEVERITY_HEX[row.severity]),
        h("span", { style: { textTransform: "capitalize" } }, row.severity),
      ]),
  },
  {
    title: t("alerts.list.table.alert"),
    subtitle: t("alerts.list.table.alertSub"),
    key: "ruleName",
    minWidth: 280,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.ruleName),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, alertSource(row)),
      ]),
  },
  {
    title: t("alerts.list.table.status"),
    subtitle: t("alerts.list.table.lifecycle"),
    key: "status",
    width: 130,
    render: (row) =>
      h(
        TfoBadge,
        { variant: row.status === "firing" ? "error" : row.status === "resolved" ? "success" : "warning" },
        { default: () => row.status },
      ),
  },
  {
    title: t("alerts.list.table.value"),
    subtitle: t("alerts.list.table.observed"),
    key: "value",
    width: 100,
    render: (row) => h("span", { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "13px" } }, row.value.toFixed(2)),
  },
  {
    title: t("alerts.list.table.triggered"),
    subtitle: t("alerts.list.table.firstSeen"),
    key: "startsAt",
    width: 180,
    render: (row) => h("span", { style: { fontSize: "13px" } }, formatTimestamp(row.startsAt)),
  },
  {
    title: t("alerts.list.table.duration"),
    subtitle: t("alerts.list.table.activeFor"),
    key: "duration",
    width: 110,
    render: (row) => h("span", { style: { fontSize: "13px" } }, formatAlertDuration(row)),
  },
  {
    title: t("alerts.list.table.action"),
    key: "actions",
    width: 80,
    align: "center",
    render: (row) => {
      const actions: TableActionItem[] = [
        { key: "view", label: t("alerts.list.actions.view"), icon: "carbon:magnify" },
        { key: "acknowledge", label: t("alerts.list.actions.acknowledge"), icon: "carbon:user-avatar", disabled: row.status !== "firing" },
        { key: "silence", label: t("alerts.list.actions.silence"), icon: "carbon:notification-off", disabled: row.status !== "firing" },
        { type: "divider" },
        { key: "resolve", label: t("alerts.list.actions.resolve"), icon: "carbon:checkmark-outline", danger: true, disabled: row.status !== "firing" },
      ];
      return h(TfoTableActionMenu, {
        actions,
        onAction: (key: string) => {
          if (key === "view") onRowClick(row);
          else if (key === "acknowledge") emit("acknowledge", row.id);
          else if (key === "silence") emit("silence", row.id);
          else if (key === "resolve") emit("resolve", row.id);
        },
      });
    },
  },
]);

function onRowClick(row: Alert) {
  emit("row-click", row);
  layoutStore.toggleDetailPanel(true);
}

// ── Detail drawer ──
type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

const detailStats = computed(() => {
  const a = props.selectedAlert;
  if (!a) return [];
  return [
    { icon: "carbon:warning-alt", accent: (a.severity === "critical" ? "error" : a.severity === "warning" ? "warning" : "info") as Accent, valueColor: SEVERITY_HEX[a.severity], label: t("alerts.list.table.severity"), value: a.severity },
    { icon: "carbon:status", accent: (a.status === "firing" ? "error" : "success") as Accent, valueColor: a.status === "firing" ? "#ef4444" : "#22c55e", label: t("alerts.list.table.status"), value: a.status },
    { icon: "carbon:chart-line", accent: "info" as Accent, valueColor: "#3b82f6", label: t("alerts.list.table.value"), value: a.value.toFixed(2) },
    { icon: "carbon:timer", accent: "info" as Accent, valueColor: "#8b5cf6", label: t("alerts.list.table.duration"), value: formatAlertDuration(a) },
  ];
});

const detailItems = computed<KeyValueItem[]>(() => {
  const a = props.selectedAlert;
  if (!a) return [];
  const items: KeyValueItem[] = [
    { label: t("alerts.list.detail.rule"), value: a.ruleName, icon: "carbon:rule" },
    { label: t("alerts.list.detail.resource"), value: alertSource(a), icon: "carbon:bare-metal-server" },
    { label: t("alerts.list.table.severity"), value: a.severity, icon: "carbon:warning-alt", badge: SEVERITY_HEX[a.severity] },
  ];
  if (priority.value) {
    items.push({
      label: t("alerts.list.detail.priority"),
      value: PRIORITY_LABEL[priority.value],
      icon: "carbon:priority-high",
      badge: SEVERITY_HEX[a.severity === "critical" ? "critical" : "warning"],
    });
  }
  items.push(
    { label: t("alerts.list.detail.currentValue"), value: a.value.toFixed(4), icon: "carbon:chart-line", mono: true },
    { label: t("alerts.list.detail.started"), value: formatTimestamp(a.startsAt), icon: "carbon:time" },
    { label: t("alerts.list.table.duration"), value: formatAlertDuration(a), icon: "carbon:timer" },
  );
  if (a.endsAt) items.push({ label: t("alerts.list.detail.ended"), value: formatTimestamp(a.endsAt), icon: "carbon:time" });
  for (const [k, v] of Object.entries(a.labels || {})) {
    items.push({ label: k, value: v, mono: true, icon: "carbon:tag" });
  }
  return items;
});

const detailEvents = computed<TimelineEvent[]>(() => {
  const a = props.selectedAlert;
  if (!a) return [];
  const events: TimelineEvent[] = [
    { timestamp: new Date(a.startsAt).toISOString(), type: "error", message: t("alerts.list.events.triggered", { value: a.value.toFixed(2) }), source: alertSource(a) },
  ];
  if (a.annotations?.acknowledgedAt) events.push({ timestamp: a.annotations.acknowledgedAt, type: "info", message: t("alerts.list.events.acknowledged") });
  if (a.annotations?.silencedAt) events.push({ timestamp: a.annotations.silencedAt, type: "warning", message: t("alerts.list.events.silenced") });
  if (a.endsAt) events.push({ timestamp: new Date(a.endsAt).toISOString(), type: "success", message: t("alerts.list.events.resolved") });
  return events;
});

const summary = computed(() => {
  const a = props.selectedAlert;
  if (!a?.annotations?.summary) return "";
  return renderAlertTemplate(a.annotations.summary, a);
});

const priority = computed<AlertPriority | null>(() => {
  const p = props.selectedAlert?.priority;
  return p && p in PRIORITY_LABEL ? p : null;
});

// ── Metric Trend chart (widget ALR10009) ──
// Series Queries for the query bar come from the ALR10009 registry entry so the
// query-bar sections render even when the alert carries no plottable history.
const trendQueries = computed<QueryRow[]>(() => {
  const def = getGraphById("ALR10009");
  if (!def?.defaultQueries?.length) return [];
  return def.defaultQueries.map((q, i) => ({
    label: String.fromCharCode(65 + i),
    color: "#3b82f6",
    query: q.expression,
    enabled: true,
    datasource: "Metric",
    dialect: q.dialect === "promql" ? "promql" : "tfql",
    legend: q.legendFormat || "",
    legendTemplate: q.seriesKey || "",
  }));
});

/** Real observed (time, value) samples for the selected alert. The backend does
 *  not yet expose per-evaluation metric history, so we only ever have the single
 *  observed value at the last evaluation — which is NOT a trend. We therefore
 *  render a clean empty state instead of fabricating a ramp. This computed is the
 *  single wiring point: when history becomes available it returns the real pairs
 *  and the chart plots them automatically. */
const trendSeries = computed<[number, number][]>(() => {
  const a = props.selectedAlert;
  if (!a) return [];
  const history = (a as { valueHistory?: Array<{ timestamp: number; value: number }> })
    .valueHistory;
  if (Array.isArray(history) && history.length > 1) {
    return history
      .filter((p) => typeof p.timestamp === "number" && typeof p.value === "number")
      .map((p) => [p.timestamp, p.value] as [number, number]);
  }
  return [];
});

const hasTrendData = computed(() => trendSeries.value.length > 1);

/** Metric Trend option: real observed value vs threshold reference line, or a
 *  clean empty state when no per-evaluation history exists (no fabricated data). */
const trendChartOption = computed<EChartsOption>(() => {
  const a = props.selectedAlert;
  if (!a) return {};
  const accent =
    a.severity === "critical" ? "#ef4444" : a.severity === "warning" ? "#f59e0b" : "#3b82f6";

  if (!hasTrendData.value) {
    return {
      graphic: {
        type: "text",
        left: "center",
        top: "middle",
        style: {
          text: t("alerts.list.detail.trendEmpty"),
          fill: "#94a3b8",
          fontSize: 12,
        },
      },
      xAxis: { type: "time", show: false },
      yAxis: { type: "value", show: false },
      series: [],
    };
  }

  const threshold = typeof a.threshold === "number" ? a.threshold : undefined;
  return {
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "time",
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
      axisLabel: { fontSize: 10 },
    },
    yAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      axisLabel: { fontSize: 10 },
    },
    series: [
      {
        name: a.ruleName,
        type: "line",
        smooth: true,
        connectNulls: true,
        showSymbol: true,
        symbolSize: 5,
        data: trendSeries.value,
        lineStyle: { width: 2, color: accent },
        itemStyle: { color: accent },
        areaStyle: { opacity: 0.15, color: accent },
        ...(threshold !== undefined
          ? {
              markLine: {
                symbol: "none",
                silent: true,
                lineStyle: { color: "#ef4444", type: "dashed", width: 1.5 },
                label: {
                  formatter: t("alerts.list.detail.threshold"),
                  fontSize: 10,
                  color: "#ef4444",
                },
                data: [{ yAxis: threshold }],
              },
            }
          : {}),
      },
    ],
  };
});

/** Raw JSON data for the detail's "Raw JSON" section. */
const rawJsonData = computed(() => {
  const a = props.selectedAlert;
  if (!a) return {};
  return JSON.parse(JSON.stringify(a));
});

function closeDetail() {
  layoutStore.toggleDetailPanel(false);
}

// ── Postmortem cross-link ──
// The alert instance id IS the incident id in the IRM module. Resolve the
// incident's postmortem (if any) and deep-link to its detail page.
const postmortemLoading = ref(false);

// Metric Trend section-card collapse state (expanded by default).
const trendCollapsed = ref(false);

async function openPostmortem() {
  const a = props.selectedAlert;
  if (!a || postmortemLoading.value) return;
  postmortemLoading.value = true;
  try {
    const pm = await alertingApi.getIncidentPostmortem(a.id);
    if (pm) {
      closeDetail();
      void router.push(`/operations/postmortems/${pm.id}`);
    } else {
      message.info(t("alerts.list.detail.noPostmortem"));
    }
  } catch {
    message.error(t("alerts.list.detail.postmortemLoadFailed"));
  } finally {
    postmortemLoading.value = false;
  }
}
</script>

<template>
  <TfoDataTable
    :title="t('alerts.overview.title')"
    icon="notification"
    :columns="columns"
    :data="alerts"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('alerts.list.countLabel')"
    exportable
    export-filename="alerts"
    clickable
    scroll-x="1050"
    empty-icon="notification"
    :empty-title="t('alerts.list.emptyTitle')"
    :empty-description="t('alerts.list.emptyDescription')"
    @row-click="onRowClick"
  />

  <TfoDetailPanel
    :title="t('alerts.list.detailTitle')"
    icon="carbon:notification"
  >
    <template
      v-if="selectedAlert"
      #stats
    >
      <TfoStatCard
        v-for="(s, i) in detailStats"
        :key="i"
        v-bind="s"
        size="small"
      />
    </template>
    <template
      v-if="selectedAlert"
      #default
    >
      <TfoAlertDetail :alert="selectedAlert" />

      <!-- Metric Trend — grouped in a TfoSectionCard (chart-grouping standard) -->
      <div class="mt-4">
        <TfoSectionCard
          :title="t('alerts.list.detail.trend')"
          icon="carbon:chart-line"
          v-model:collapsed="trendCollapsed"
        >
          <TfoChartPanel
            widget-id="ALR10009"
            signal="metrics"
            icon="chart-line"
            unit=""
            :title="t('alerts.list.detail.trend')"
            :subtitle="t('alerts.list.detail.trendSubtitle')"
            :description="t('alerts.list.detail.trendDescription')"
            :option="trendChartOption"
            :queries="trendQueries"
            :height="CHART_HEIGHT_MINI"
            show-query-bar
            :query-collapsed="true"
          />
        </TfoSectionCard>
      </div>

      <TfoKeyValueGrid
        :items="detailItems"
        :columns="2"
      />

      <!-- Summary — framed readOnly box with header (TfoDescBox standard) -->
      <TfoDescBox
        v-if="summary"
        :label="t('alerts.list.detail.summary')"
        icon="carbon:document"
        :data="summary"
        :max-height="200"
        :mono="false"
      />

      <!-- History (timeline) -->
      <div class="mt-4">
        <TfoHistoryTimelineEvents
          :events="detailEvents"
          :title="t('alerts.list.detail.history')"
        />
      </div>

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('alerts.list.detail.rawJson')"
        :title="t('common.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>
    <template
      v-if="selectedAlert"
      #foot
    >
      <div class="tfo-modal-footer tfo-modal-footer--spread">
        <TfoButton
          variant="secondary"
          size="sm"
          :disabled="postmortemLoading"
          @click="openPostmortem"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:document" :size="14" />
          </template>
          {{ t('alerts.list.actions.viewPostmortem') }}
        </TfoButton>
        <div class="flex items-center gap-2">
          <TfoButton
            v-if="selectedAlert.status === 'firing'"
            variant="primary"
            size="sm"
            @click="emit('acknowledge', selectedAlert.id)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:user-follow" :size="14" />
            </template>
            {{ t('alerts.list.actions.acknowledge') }}
          </TfoButton>
          <TfoButton
            v-if="selectedAlert.status === 'firing'"
            variant="secondary"
            size="sm"
            @click="emit('silence', selectedAlert.id)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:volume-mute" :size="14" />
            </template>
            {{ t('alerts.list.actions.silence') }}
          </TfoButton>
          <TfoButton
            v-if="selectedAlert.status === 'firing'"
            variant="danger"
            size="sm"
            @click="emit('resolve', selectedAlert.id)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" :size="14" />
            </template>
            {{ t('alerts.list.actions.resolve') }}
          </TfoButton>
          <TfoButton
            variant="ghost"
            size="sm"
            @click="closeDetail"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:close" :size="14" />
            </template>
            {{ t('alerts.list.actions.close') }}
          </TfoButton>
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>
