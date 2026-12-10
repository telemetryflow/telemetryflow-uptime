<script setup lang="ts">
import { ref, computed, h, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoSectionCard, TfoFilterSection, TfoSelect, timeCell } from "@/platform";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumn, SelectOption } from "naive-ui";
import { NButton, NTabs, NTabPane, useMessage } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { useAIIntelligenceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { usePagination } from "@/composables/usePagination";
import AnomalyTimeline from "./components/AnomalyTimeline.vue";
import AnomalyTrackFeed from "./components/AnomalyTrackFeed.vue";
import AnomalyEventDrawer from "./components/AnomalyEventDrawer.vue";
import type {
  AnomalyEvent,
  AnomalySeverity,
  DetectionMethod,
  SignalType,
} from "@/types/ai-intelligence";

const router = useRouter();
const { t } = useI18n();
const store = useAIIntelligenceStore();
const message = useMessage();
const { can } = usePermission();
const { paginationConfig } = usePagination(15);

const canWrite = computed(() => can("ai-intelligence:write"));
const activeTab = ref("events");
const showDrawer = ref(false);
const timelineCollapsed = ref(false);

// ── Filters (TFO Filter Section) — narrow the events feeding the table + track ──
const severityFilter = ref<AnomalySeverity[]>([]);
const methodFilter = ref<DetectionMethod[]>([]);
const signalFilter = ref<SignalType[]>([]);

const severityOptions = computed<SelectOption[]>(() => [
  { label: t("aiIntelligence.anomaly.severity.critical"), value: "critical" },
  { label: t("aiIntelligence.anomaly.severity.warning"), value: "warning" },
]);
const methodOptions = computed<SelectOption[]>(() =>
  (["z-score", "iqr", "isolation-forest", "lstm", "vae", "ensemble"] as DetectionMethod[]).map(
    (m) => ({ label: m, value: m }),
  ),
);
const signalOptions = computed<SelectOption[]>(() =>
  (["metric", "log", "trace"] as SignalType[]).map((s) => ({
    label: t(`aiIntelligence.anomaly.signal.${s}`),
    value: s,
  })),
);

const filteredEvents = computed<AnomalyEvent[]>(() =>
  store.events.filter(
    (e) =>
      (severityFilter.value.length === 0 || severityFilter.value.includes(e.severity)) &&
      (methodFilter.value.length === 0 || methodFilter.value.includes(e.detectionMethod)) &&
      (signalFilter.value.length === 0 || signalFilter.value.includes(e.signalType)),
  ),
);

function refreshAll() {
  store.fetchEvents();
  store.fetchStats();
  store.fetchTimeline();
}

const statCards = computed(() => [
  {
    label: t("aiIntelligence.anomaly.stats.activeAnomalies"),
    value: store.stats?.total ?? 0,
    icon: "carbon:warning-hex",
    valueColor: "#ef4444",
  },
  {
    label: t("aiIntelligence.anomaly.stats.critical"),
    value: store.stats?.critical ?? 0,
    icon: "carbon:warning-alt-filled",
    valueColor: "#dc2626",
  },
  {
    label: t("aiIntelligence.anomaly.stats.activeRules"),
    value: store.activeRules.length,
    icon: "carbon:rule",
    valueColor: "#3b82f6",
  },
  {
    label: t("aiIntelligence.anomaly.stats.avgScore"),
    value: store.stats ? store.stats.avgAnomalyScore.toFixed(3) : "—",
    icon: "carbon:chart-line",
    valueColor: "#8b5cf6",
  },
]);

const severityColors: Record<string, { bg: string; color: string }> = {
  critical: { bg: "#ef4444", color: "#fff" },
  warning: { bg: "#f59e0b", color: "#fff" },
  info: { bg: "#3b82f6", color: "#fff" },
};

const methodColors: Record<string, string> = {
  zscore: "#8b5cf6",
  iqr: "#06b6d4",
  "isolation-forest": "#f59e0b",
  ensemble: "#10b981",
};

function scoreColor(score: number): string {
  if (score >= 0.8) return "#ef4444";
  if (score >= 0.6) return "#f59e0b";
  return "#06b6d4";
}

const badgeStyle = (bg: string, color: string) => ({
  display: "inline-flex",
  alignItems: "center",
  padding: "3px 10px",
  borderRadius: "4px",
  fontSize: "0.72rem",
  fontWeight: "600",
  backgroundColor: bg,
  color,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
});

const columns = computed<DataTableColumn<AnomalyEvent>[]>(() => [
  {
    title: t("aiIntelligence.anomaly.columns.time"),
    subtitle: t("aiIntelligence.anomaly.columns.timeSub"),
    key: "timestamp",
    width: 170,
    sorter: (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    defaultSortOrder: "descend",
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: t("aiIntelligence.anomaly.columns.metric"),
    subtitle: t("aiIntelligence.anomaly.columns.metricSub"),
    key: "metricName",
    minWidth: 220,
    sorter: (a, b) => a.metricName.localeCompare(b.metricName),
    render: (row) =>
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "2px" } },
        [
          h(
            "span",
            {
              style: {
                fontFamily: "JetBrains Mono, monospace",
                fontSize: "12px",
                fontWeight: 500,
              },
            },
            row.metricName,
          ),
          h(
            "span",
            {
              style: { fontSize: "11px", color: "var(--n-text-color-3, #aaa)" },
            },
            row.signalType,
          ),
        ],
      ),
  },
  {
    title: t("aiIntelligence.anomaly.columns.severity"),
    subtitle: t("aiIntelligence.anomaly.columns.severitySub"),
    key: "severity",
    width: 120,
    sorter: (a, b) => a.severity.localeCompare(b.severity),
    render: (row) => {
      const cfg = severityColors[row.severity] ?? severityColors.info;
      return h("span", { style: badgeStyle(cfg.bg, cfg.color) }, row.severity);
    },
  },
  {
    title: t("aiIntelligence.anomaly.columns.score"),
    subtitle: t("aiIntelligence.anomaly.columns.scoreSub"),
    key: "anomalyScore",
    width: 120,
    sorter: (a, b) => a.anomalyScore - b.anomalyScore,
    render: (row) =>
      h(
        "span",
        {
          style: {
            fontWeight: 700,
            fontSize: "14px",
            color: scoreColor(row.anomalyScore),
          },
        },
        row.anomalyScore.toFixed(3),
      ),
  },
  {
    title: t("aiIntelligence.anomaly.columns.sigma"),
    subtitle: t("aiIntelligence.anomaly.columns.sigmaSub"),
    key: "sigmaLevel",
    width: 130,
    sorter: (a, b) => a.sigmaLevel - b.sigmaLevel,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "monospace", fontSize: "12px" } },
        `${row.sigmaLevel.toFixed(2)}σ`,
      ),
  },
  {
    title: t("aiIntelligence.anomaly.columns.observed"),
    subtitle: t("aiIntelligence.anomaly.columns.observedSub"),
    key: "observedValue",
    width: 110,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "monospace", fontSize: "12px" } },
        row.observedValue.toFixed(4),
      ),
  },
  {
    title: t("aiIntelligence.anomaly.columns.expected"),
    subtitle: t("aiIntelligence.anomaly.columns.expectedSub"),
    key: "expectedValue",
    width: 110,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "monospace", fontSize: "12px", opacity: 0.7 } },
        row.expectedValue.toFixed(4),
      ),
  },
  {
    title: t("aiIntelligence.anomaly.columns.method"),
    subtitle: t("aiIntelligence.anomaly.columns.methodSub"),
    key: "detectionMethod",
    width: 140,
    render: (row) => {
      const color = methodColors[row.detectionMethod] ?? "#6b7280";
      return h(
        "span",
        {
          style: {
            ...badgeStyle(`${color}22`, color),
            border: `1px solid ${color}44`,
            textTransform: "none",
            fontWeight: 500,
          },
        },
        row.detectionMethod,
      );
    },
  },
  {
    title: t("aiIntelligence.anomaly.columns.action"),
    subtitle: t("aiIntelligence.anomaly.columns.actionSub"),
    key: "action",
    width: 90,
    fixed: "right" as const,
    align: "center",
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          {
            key: "analyze",
            icon: "carbon:watson",
            label: canWrite.value
              ? t("aiIntelligence.anomaly.actions.analyze")
              : t("aiIntelligence.anomaly.actions.analyzeRequiresWrite"),
            disabled: !canWrite.value || store.analyzeLoading,
          },
        ],
        onAction: (key) => {
          if (key === "analyze") handleAnalyze(row.id);
        },
      }),
  },
]);

function selectEvent(event: AnomalyEvent) {
  store.selectEvent(event);
  showDrawer.value = true;
}

async function handleAnalyze(eventId: string) {
  try {
    await store.analyzeEvent(eventId);
    message.success(t("aiIntelligence.anomaly.messages.analysisComplete"));
  } catch {
    message.error(t("aiIntelligence.anomaly.messages.analysisFailed"));
  }
}

onMounted(async () => {
  await Promise.all([
    store.fetchStats(),
    store.fetchEvents(),
    store.fetchTimeline(),
    store.fetchRules(),
  ]).catch(() => {});
});
</script>

<template>
  <div class="page anomaly-detection-view">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('aiIntelligence.anomaly.title')"
      :subtitle="t('aiIntelligence.anomaly.subtitle')"
    />

    <!-- Stat Panels -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(card, i) in statCards"
        :key="i"
        v-bind="card"
      />
    </div>

    <!-- Filter (TFO Filter Section) -->
    <TfoFilterSection
      :title="t('aiIntelligence.anomaly.filter.title')"
      icon="filter"
    >
      <div class="filter-row">
        <TfoSelect
          v-model:value="severityFilter"
          multiple
          clearable
          :options="severityOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allSeverities')"
          class="anomaly-filter__select"
        />
        <TfoSelect
          v-model:value="methodFilter"
          multiple
          clearable
          :options="methodOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allMethods')"
          class="anomaly-filter__select"
        />
        <TfoSelect
          v-model:value="signalFilter"
          multiple
          clearable
          :options="signalOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allSignals')"
          class="anomaly-filter__select"
        />
      </div>
    </TfoFilterSection>

    <!-- Graph (TFO Chart — stacked BarChart of anomalies over time) -->
    <TfoSectionCard
      :title="t('aiIntelligence.anomaly.timeline.chartTitle')"
      icon="carbon:chart-bar"
      v-model:collapsed="timelineCollapsed"
    >
      <AnomalyTimeline
        :data="store.timeline"
        :loading="store.timelineLoading"
      />
    </TfoSectionCard>

    <!-- Monitor: Anomaly Events table + live Track feed (tabs) -->
    <TfoCard>
      <n-tabs
        v-model:value="activeTab"
        type="segment"
        justify-content="start"
      >
        <n-tab-pane
          name="events"
          :tab="t('aiIntelligence.anomaly.tabs.events')"
        >
          <TfoSectionCard
            :title="t('aiIntelligence.anomaly.tabs.events')"
            icon="carbon:warning-alt"
          >
            <template #actions>
              <n-button
                type="primary"
                size="small"
                @click="router.push({ name: 'DetectionRules' })"
              >
                <template #icon>
                  <TfoIcon icon="carbon:rule" />
                </template>
                {{ t('aiIntelligence.anomaly.actions.detectionRules') }}
              </n-button>
            </template>

            <!-- Data Table -->
            <div class="section-content table-content">
              <TfoDataTable
                :columns="columns"
                :data="filteredEvents"
                :row-key="(row: AnomalyEvent) => row.id"
                size="small"
                :scroll-x="1210"
                :loading="store.eventsLoading"
                :page-size="paginationConfig.pageSize"
                show-count
                :count-label="t('aiIntelligence.anomaly.countLabel')"
                searchable
                :search-placeholder="t('aiIntelligence.anomaly.searchPlaceholder')"
                :search-columns="['metricName', 'signalType', 'severity', 'detectionMethod']"
                exportable
                export-filename="anomaly-events"
                clickable
                @row-click="selectEvent"
              />
            </div>
          </TfoSectionCard>
        </n-tab-pane>

        <n-tab-pane
          name="track"
          :tab="t('aiIntelligence.anomaly.tabs.track')"
        >
          <TfoSectionCard
            :title="t('aiIntelligence.anomaly.tabs.track')"
            icon="carbon:pulse"
          >
            <AnomalyTrackFeed
              :events="filteredEvents"
              :loading="store.eventsLoading"
              @refresh="store.fetchEvents()"
            />
          </TfoSectionCard>
        </n-tab-pane>

        <template #suffix>
          <div class="tab-suffix-actions">
            <n-button
              size="small"
              @click="refreshAll()"
            >
              <template #icon>
                <TfoIcon icon="carbon:renew" />
              </template>
              {{ t('common.refresh') }}
            </n-button>
          </div>
        </template>
      </n-tabs>
    </TfoCard>

    <!-- Event Detail Drawer -->
    <AnomalyEventDrawer
      v-if="store.selectedEvent"
      :event="store.selectedEvent"
      :visible="showDrawer"
      :analyze-loading="store.analyzeLoading"
      @close="
        showDrawer = false;
        store.selectEvent(null);
      "
      @analyze="handleAnalyze"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/index.scss"></style>
