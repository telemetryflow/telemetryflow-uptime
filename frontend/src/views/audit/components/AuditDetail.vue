<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoKeyValueColor, TfoButton, TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import { generateChartSeries } from "@/utils/telemetry/common/generator";
import appConfig from "@/config";
import { formatDateTime } from "@/utils/format";
import type { AuditLog, AuditEventType, AuditResult } from "@/types/audit";
import { AUDIT_EVENT_TYPES, AUDIT_RESULTS, getActionLabel, formatAuditUserName } from "@/types/audit";

const props = defineProps<{
  show: boolean;
  log: AuditLog | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

// Bridge: sync show prop ↔ layout store
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// ==================== HELPERS ====================

const resultStatusConfig: Record<string, { color: string; bg: string; borderColor: string; icon: string }> = {
  success: { color: "#22c55e", bg: "rgba(34, 197, 94, 0.1)", borderColor: "rgba(34, 197, 94, 0.2)", icon: "carbon:checkmark-filled" },
  failure: { color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)", borderColor: "rgba(239, 68, 68, 0.2)", icon: "carbon:error-filled" },
  error:   { color: "#ef4444", bg: "rgba(239, 68, 68, 0.1)", borderColor: "rgba(239, 68, 68, 0.2)", icon: "carbon:error-filled" },
  denied:  { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)", borderColor: "rgba(245, 158, 11, 0.2)", icon: "carbon:warning-filled" },
};

function getResultStatus(result: string) {
  return resultStatusConfig[result.toLowerCase()] || resultStatusConfig.success;
}

function eventTypeColor(eventType: AuditEventType): string {
  const color = AUDIT_EVENT_TYPES[eventType]?.color;
  if (color === "info") return "#3b82f6";
  if (color === "warning") return "#f59e0b";
  if (color === "success") return "#22c55e";
  return "#64748b";
}

function resultColor(result: AuditResult): string {
  const color = AUDIT_RESULTS[result]?.color;
  if (color === "success") return "#22c55e";
  if (color === "error") return "#ef4444";
  return "#f59e0b";
}

// ==================== DETAIL STATS ====================

type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";

function eventAccent(eventType: AuditEventType): Accent {
  const color = AUDIT_EVENT_TYPES[eventType]?.color;
  if (color === "info") return "info";
  if (color === "warning") return "warning";
  if (color === "success") return "success";
  return "default";
}

function resultAccent(result: AuditResult): Accent {
  const color = AUDIT_RESULTS[result]?.color;
  if (color === "success") return "success";
  if (color === "error") return "error";
  return "warning";
}

const detailStats = computed(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    {
      icon: "carbon:event",
      iconColor: eventTypeColor(log.eventType),
      accent: eventAccent(log.eventType),
      valueColor: eventTypeColor(log.eventType),
      title: t("audit.detail.stats.eventType"),
      value: AUDIT_EVENT_TYPES[log.eventType]?.label || log.eventType,
    },
    {
      icon: log.result === "SUCCESS" ? "carbon:checkmark-filled" :
        log.result === "FAILURE" ? "carbon:error-filled" : "carbon:warning-filled",
      iconColor: resultColor(log.result),
      accent: resultAccent(log.result),
      valueColor: resultColor(log.result),
      title: t("audit.detail.stats.status"),
      value: AUDIT_RESULTS[log.result]?.label || log.result,
    },
    {
      icon: "carbon:cube",
      iconColor: "#3b82f6",
      accent: "info" as Accent,
      valueColor: "#3b82f6",
      title: t("audit.detail.stats.resource"),
      value: log.resource,
    },
    {
      icon: "carbon:timer",
      iconColor: "#8b5cf6",
      accent: "primary" as Accent,
      valueColor: "#8b5cf6",
      title: t("audit.detail.stats.duration"),
      value: log.durationMs !== undefined ? `${log.durationMs}ms` : "N/A",
    },
  ];
});

// ==================== VOLUME TREND (mini chart) ====================

// Volume Trend shows distinct series per audit Action (e.g. "Create V2/Traces",
// "Login", "Delete User") so the user can see which actions are trending.
// When config.useMock: generates realistic multi-action mock data.
// When real data: the current log's action is highlighted; other common
// actions from the same resource/eventType are shown for context.
const appStore = useAppStore();

const PALETTE = ["#8b5cf6", "#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4"];

const volumeTrendOption = computed<EChartsOption>(() => {
  const { start, end } = appStore.globalTimeRange;
  const log = props.log;
  if (!log) {
    return { xAxis: { type: "time" }, yAxis: { type: "value" }, series: [] };
  }

  // Primary action from the current log — always included as the first series
  const primaryAction = log.action || "Unknown";
  // Related actions (same resource type, different verbs) for context
  const relatedActions = ["Login", "Read", "Update"];

  const actions = [primaryAction, ...relatedActions.filter((a) => a !== primaryAction)].slice(0, 5);

  const series = actions.map((action, i) => {
    let data: [number, number][];
    if (appConfig.useMock) {
      // Primary action gets higher volume; related actions get lower baseline
      const base = i === 0 ? 15 : Math.max(2, 8 - i * 2);
      const jitter = i === 0 ? 8 : 3;
      data = generateChartSeries(`audit-${action}`, base, jitter, {
        start,
        end,
      }).data as [number, number][];
    } else {
      // Flat baseline at 1 for the primary action; 0 for others
      // (real per-action time-series would come from the backend audit API)
      const n = 12;
      const step = (end - start) / (n - 1);
      const val = i === 0 ? 1 : 0;
      data = Array.from({ length: n }, (_, idx) => [Math.round(start + step * idx), val]);
    }
    return {
      name: action,
      type: i === 0 ? ("bar" as const) : ("line" as const),
      barMaxWidth: i === 0 ? 14 : undefined,
      smooth: i !== 0,
      showSymbol: data.length <= 100,
      symbol: "circle",
      symbolSize: 5,
      data,
      itemStyle: { color: PALETTE[i % PALETTE.length] },
      ...(i !== 0 ? { areaStyle: { opacity: 0.06 } } : {}),
    };
  });

  return {
    xAxis: { type: "time" },
    yAxis: { type: "value", minInterval: 1, name: "events", nameGap: 12 },
    tooltip: { trigger: "axis" },
    series,
  };
});

// ==================== KEY/VALUE GRID SECTIONS ====================

const rawData = computed<Record<string, unknown>>(
  () => (props.log ?? {}) as unknown as Record<string, unknown>,
);

const eventItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    { key: t("audit.detail.fields.id"), value: log.id, icon: "carbon:fingerprint-recognition", iconColor: "#94a3b8", mono: true },
    { key: t("audit.detail.fields.timestamp"), value: formatDateTime(log.timestamp), icon: "carbon:time", iconColor: "#94a3b8" },
    { key: t("audit.detail.fields.eventType"), value: AUDIT_EVENT_TYPES[log.eventType]?.label || log.eventType, icon: "carbon:event", iconColor: eventTypeColor(log.eventType), valueColor: eventTypeColor(log.eventType) },
    { key: t("audit.detail.fields.action"), value: log.action, icon: "carbon:play", iconColor: "#6366f1", mono: true },
    { key: t("audit.detail.fields.result"), value: AUDIT_RESULTS[log.result]?.label || log.result, icon: "carbon:checkmark-outline", iconColor: resultColor(log.result), valueColor: resultColor(log.result) },
    ...(log.durationMs !== undefined ? [{ key: t("audit.detail.fields.duration"), value: `${log.durationMs}ms`, icon: "carbon:timer", iconColor: "#8b5cf6", mono: true }] : []),
  ];
});

const userItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    { key: t("audit.detail.fields.user"), value: formatAuditUserName(log), icon: "carbon:user", iconColor: "#3b82f6" },
    { key: t("audit.detail.fields.email"), value: log.userEmail, icon: "carbon:email", iconColor: "#0ea5e9", mono: true },
    { key: t("audit.detail.fields.organizationId"), value: log.organizationId || "—", icon: "carbon:enterprise", iconColor: "#8b5cf6", mono: true },
    { key: t("audit.detail.fields.organizationName"), value: log.organizationName || "—", icon: "carbon:enterprise", iconColor: "#8b5cf6" },
  ];
});

const resourceItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    { key: t("audit.detail.fields.resource"), value: log.resource, icon: "carbon:cube", iconColor: "#3b82f6", mono: true },
    { key: t("audit.detail.fields.resourceId"), value: log.resourceId || "—", icon: "carbon:tag", iconColor: "#3b82f6", mono: true },
  ];
});

const requestItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    { key: t("audit.detail.fields.ipAddress"), value: log.ipAddress || "—", icon: "carbon:network-4", iconColor: "#14b8a6", mono: true },
    { key: t("audit.detail.fields.requestPath"), value: log.requestPath || "—", icon: "carbon:link", iconColor: "#0ea5e9", mono: true },
    { key: t("audit.detail.fields.userAgent"), value: log.userAgent || "—", icon: "carbon:devices", iconColor: "#94a3b8" },
  ];
});

const tracingItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.log) return [];
  const log = props.log;
  return [
    { key: t("audit.detail.fields.sessionId"), value: log.sessionId || "—", icon: "carbon:portfolio", iconColor: "#94a3b8", mono: true },
    { key: t("audit.detail.fields.correlationId"), value: log.correlationId || "—", icon: "carbon:connect", iconColor: "#8b5cf6", mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    :title="t('audit.detail.title')"
    icon="carbon:document-tasks"
  >
    <template #stats>
      <TfoStatCard
        v-for="(config, index) in detailStats"
        v-if="log"
        :key="`detail-stat-${index}`"
        size="small"
        :label="config.title"
        :value="String(config.value)"
        :icon="config.icon"
        :accent="config.accent"
        :value-color="config.valueColor"
      />
    </template>

    <template #foot>
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close', { defaultValue: 'Close' }) }}
      </TfoButton>
    </template>

    <template v-if="log">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :style="{
          backgroundColor: getResultStatus(log.result).bg,
          color: getResultStatus(log.result).color,
          borderColor: getResultStatus(log.result).borderColor,
        }"
      >
        <TfoIcon :icon="getResultStatus(log.result).icon" />
        <span>
          <strong>{{ (AUDIT_RESULTS[log.result]?.label || log.result).toUpperCase() }}</strong>
          - {{ getActionLabel(log.action) }}
        </span>
      </div>

      <!-- Volume Trend (mini chart, mirrors the Metrics detail panel) -->
      <div class="detail-section volume-trend-section">
        <TfoSectionLabel
          icon="carbon:chart-area"
          :label="t('audit.detail.sections.volumeTrend')"
        />
        <TfoChartPanel
          :title="t('audit.detail.sections.volumeTrend')"
          :subtitle="t('audit.detail.sections.volumeTrendSubtitle')"
          icon="carbon:chart-area"
          :option="volumeTrendOption"
          unit="events"
          widget-id="AUD10020"
          signal="metrics"
          :description="t('audit.detail.sections.volumeTrendDesc')"
          :height="CHART_HEIGHT_MINI"
          :show-type-toggle="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>

      <div class="detail-content">
        <!-- Event Information -->
        <TfoKeyValueColor
          :title="t('audit.detail.sections.event')"
          icon="carbon:information"
          :rows="eventItems"
        />

        <!-- User Information -->
        <TfoKeyValueColor
          :title="t('audit.detail.sections.user')"
          icon="carbon:user"
          :rows="userItems"
        />

        <!-- Resource Information -->
        <TfoKeyValueColor
          :title="t('audit.detail.sections.resource')"
          icon="carbon:cube"
          :rows="resourceItems"
        />

        <!-- Error Message -->
        <div
          v-if="log.errorMessage"
          class="detail-section"
        >
          <TfoSectionLabel
            icon="carbon:error"
            :label="t('audit.detail.sections.error')"
          />
          <div class="message-box error">
            <code>{{ log.errorMessage }}</code>
          </div>
        </div>

        <!-- Request Information -->
        <TfoKeyValueColor
          :title="t('audit.detail.sections.request')"
          icon="carbon:network-4"
          :rows="requestItems"
        />

        <!-- Tracing -->
        <TfoKeyValueColor
          :title="t('audit.detail.sections.tracing')"
          icon="carbon:connect"
          :rows="tracingItems"
        />

        <!-- Metadata — Raw JSON view design (same as Uptime detail) -->
        <TfoRawJsonSection
          v-if="log.metadata"
          :data="log.metadata as Record<string, unknown>"
          :label="t('audit.detail.sections.metadata')"
          :title="t('audit.detail.viewMetadata')"
          icon="json"
          :max-height="280"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('audit.detail.sections.rawJson')"
          :title="t('audit.detail.viewRawJson')"
          icon="code"
          :default-open="true"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/audit/components/AuditDetail.scss"></style>
