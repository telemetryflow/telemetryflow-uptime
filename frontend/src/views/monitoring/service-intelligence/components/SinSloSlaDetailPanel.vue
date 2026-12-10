<script setup lang="ts">
/**
 * SLO / SLA Detail Panel — standalone, reusable right panel (TfoDetailPanel).
 *
 * Renders SLO/SLA intelligence for a service from its REAL SLIs (RED data):
 * availability (100 − error rate), error rate, p50/p99 latency, request rate.
 *
 * HONESTY (no fabrication): this platform has NO per-service SLO/SLA target
 * configuration source. The objectives shown here are therefore a clearly
 * labeled REFERENCE target (default 99.9% availability / p99 < 300 ms) — never
 * presented as a configured SLO. Error budget, burn rate, and the SLA verdict
 * are computed against that reference via the reusable `useSloSla` composable.
 * Every SLI renders "—" when its real value is unavailable.
 *
 * Modularity: the component is decoupled from SIN — it takes the identity bits
 * it needs (`title`/`subtitle`) and the SLIs via props and delegates all
 * computation to `@/composables/useSloSla`, so any surface with SLIs can reuse
 * it by passing `{ available, errorRate, requestRate, p50, p99 }`.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoUsageMeter,
  TfoEmptyState,
  TfoButton,
  TfoIcon,
  TfoSectionLabel,
} from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow, UsageMeterItem } from "@/platform";
import { useResourceEvents } from "@/composables/useResourceEvents";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import {
  useSloSla,
  DEFAULT_SLO_REFERENCE,
  type SloSlaInputs,
  type SloComplianceStatus,
} from "@/composables/useSloSla";
import { humanizeMetric } from "@/utils/format";
import {
  serviceIntelligenceApi,
  type ServiceRedTimeSeries,
  type ServiceResourceTrends,
} from "@/api/service-intelligence";
import SinTrendCharts, {
  type SinTrendChartConfig,
} from "./panels/SinTrendCharts.vue";

interface SloSlaService {
  /** Present when the parent passes a full ServiceNode — needed to self-fetch trends. */
  id?: string | null;
  name: string;
  displayName?: string | null;
  namespace?: string | null;
}

const props = defineProps<{
  show: boolean;
  service: SloSlaService | null;
  /** Real SLIs (RED summary). Null / unavailable → honest empty state. */
  sli: SloSlaInputs | null;
  loading?: boolean;
}>();

const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();

const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);

const targets = DEFAULT_SLO_REFERENCE;

const inputs = computed<SloSlaInputs>(() => {
  const s = props.sli;
  return {
    available: s?.available ?? false,
    errorRate: s?.errorRate ?? null,
    requestRate: s?.requestRate ?? null,
    p50: s?.p50 ?? null,
    p99: s?.p99 ?? null,
  };
});

const slo = useSloSla(inputs, targets);

const panelTitle = computed(
  () =>
    props.service?.displayName ||
    props.service?.name ||
    t("monitoring.serviceIntelligence.slo.title"),
);

const DASH = "—";
const fmt = (v: number | null | undefined, suffix = ""): string =>
  v === null || v === undefined ? DASH : `${v}${suffix}`;
// Latencies go through the GLOBAL humanizer so a raw long (350919.3) reads as
// "5.8 m" / "8.3 s" instead of overflowing the value column.
const ms = (v: number | null | undefined): string =>
  v === null || v === undefined ? DASH : humanizeMetric(v, "ms");

// ── Status tag (met / at-risk / breached / unknown) ──────────────────────────
const STATUS_TAG: Record<
  SloComplianceStatus,
  { type: "success" | "warning" | "error" | "default"; key: string }
> = {
  met: { type: "success", key: "monitoring.serviceIntelligence.slo.status.met" },
  "at-risk": {
    type: "warning",
    key: "monitoring.serviceIntelligence.slo.status.atRisk",
  },
  breached: {
    type: "error",
    key: "monitoring.serviceIntelligence.slo.status.breached",
  },
  unknown: {
    type: "default",
    key: "monitoring.serviceIntelligence.slo.status.unknown",
  },
};
const statusTag = computed(() => STATUS_TAG[slo.value.status]);

// ── Status banner (semantic colors by SLO compliance status) ─────────────────
const STATUS_BANNER: Record<
  SloComplianceStatus,
  { color: string; bg: string; border: string; icon: string }
> = {
  met: { color: "#22c55e", bg: "rgba(34,197,94,0.12)", border: "rgba(34,197,94,0.35)", icon: "carbon:checkmark-filled" },
  "at-risk": { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.35)", icon: "carbon:warning-filled" },
  breached: { color: "#ef4444", bg: "rgba(239,68,68,0.12)", border: "rgba(239,68,68,0.35)", icon: "carbon:error-filled" },
  unknown: { color: "#94a3b8", bg: "rgba(148,163,184,0.12)", border: "rgba(148,163,184,0.35)", icon: "carbon:unknown" },
};
const statusBanner = computed(() => STATUS_BANNER[slo.value.status]);

// ── #stats row (4 cards) ─────────────────────────────────────────────────────
const availabilityAccent = computed<
  "success" | "warning" | "error" | "default"
>(() => statusTag.value.type);

// ── SLI section rows ─────────────────────────────────────────────────────────
const sliRows = computed<ColorKeyValueRow[]>(() => {
  const r = slo.value;
  const i = inputs.value;
  return [
    {
      key: t("monitoring.serviceIntelligence.slo.sli.availability"),
      value: fmt(r.availabilitySli, "%"),
      icon: "carbon:cloud-satellite",
      iconColor: "#10b981",
    },
    {
      key: t("monitoring.serviceIntelligence.slo.sli.errorRate"),
      value: fmt(i.errorRate, "%"),
      icon: "carbon:error-filled",
      iconColor: "#ef4444",
    },
    {
      key: t("monitoring.serviceIntelligence.slo.sli.p99"),
      value: ms(i.p99),
      icon: "carbon:time",
      iconColor: "#f59e0b",
    },
    {
      key: t("monitoring.serviceIntelligence.slo.sli.p50"),
      value: ms(i.p50),
      icon: "carbon:time",
      iconColor: "#3b82f6",
    },
    {
      key: t("monitoring.serviceIntelligence.slo.sli.requestRate"),
      value: i.requestRate === null ? DASH : `${i.requestRate}/s`,
      icon: "carbon:chart-line",
      iconColor: "#8b5cf6",
    },
  ];
});

// ── Reference objective rows (explicitly labeled — no SLO configured) ─────────
const objectiveRows = computed<ColorKeyValueRow[]>(() => [
  {
    key: t("monitoring.serviceIntelligence.slo.objective.availability"),
    value: `${targets.availabilityTarget}%`,
    icon: "carbon:meter-alt",
    iconColor: "#10b981",
  },
  {
    key: t("monitoring.serviceIntelligence.slo.objective.latency"),
    value: `${targets.latencyP99TargetMs} ms`,
    icon: "carbon:meter-alt",
    iconColor: "#f59e0b",
  },
  {
    key: t("monitoring.serviceIntelligence.slo.objective.window"),
    value: t("monitoring.serviceIntelligence.slo.objective.windowValue", {
      days: targets.windowDays,
    }),
    icon: "carbon:calendar",
    iconColor: "#3b82f6",
  },
  {
    key: t("monitoring.serviceIntelligence.slo.objective.source"),
    value: t("monitoring.serviceIntelligence.slo.objective.sourceValue"),
    icon: "carbon:information",
    iconColor: "#94a3b8",
    valueColor: "#f59e0b",
  },
]);

// ── Error budget + burn rate meter ───────────────────────────────────────────
const budgetItems = computed<UsageMeterItem[]>(() => {
  const r = slo.value;
  if (!r.hasData) return [];
  const remaining = r.errorBudgetRemainingPct ?? 0;
  const budgetColor =
    remaining <= 0 ? "#ef4444" : remaining < 25 ? "#f59e0b" : "#10b981";
  const burn = r.burnRate;
  const burnPct =
    burn === null
      ? 0
      : Number.isFinite(burn)
        ? Math.min(100, burn * 100)
        : 100;
  const burnColor = burn !== null && burn >= 1 ? "#ef4444" : "#10b981";
  return [
    {
      icon: "carbon:meter",
      color: budgetColor,
      name: t("monitoring.serviceIntelligence.slo.budget.remaining"),
      type: t("monitoring.serviceIntelligence.slo.budget.remainingCaption", {
        allowed: r.allowedErrorPct,
      }),
      value: `${remaining}%`,
      percentage: remaining,
    },
    {
      icon: "carbon:fire",
      color: burnColor,
      name: t("monitoring.serviceIntelligence.slo.budget.burnRate"),
      type: t("monitoring.serviceIntelligence.slo.budget.burnRateCaption"),
      value:
        burn === null
          ? DASH
          : Number.isFinite(burn)
            ? `${burn}×`
            : "∞",
      percentage: burnPct,
    },
  ];
});

// ── Compliance section (status verdict via tag slot) ─────────────────────────
const complianceRows = computed<ColorKeyValueRow[]>(() => [
  {
    key: t("monitoring.serviceIntelligence.slo.compliance.status"),
    icon: "carbon:rule",
    iconColor: statusTag.value.type === "success" ? "#10b981" : "#f59e0b",
    slot: "status",
  },
  {
    key: t("monitoring.serviceIntelligence.slo.compliance.attainment"),
    value: fmt(slo.value.availabilitySli, "%"),
    icon: "carbon:checkmark-outline",
    iconColor: "#10b981",
  },
]);

function close() {
  layoutStore.toggleDetailPanel(false);
}

// ── Self-fetch RED/USE time-series for the 4 trend charts ────────────────────
const appStore = useAppStore();

const EMPTY_RED_TS: ServiceRedTimeSeries = {
  latency: [],
  requestRate: [],
  errorRate: [],
};
const EMPTY_USE: ServiceResourceTrends = {
  cpu: [],
  memory: [],
  disk: [],
  network: [],
};

const trendsLoading = ref(false);
const redTimeSeries = ref<ServiceRedTimeSeries>({ ...EMPTY_RED_TS });
const useTrends = ref<ServiceResourceTrends>({ ...EMPTY_USE });

async function fetchTrends(id: string, name: string, namespace?: string | null) {
  trendsLoading.value = true;
  try {
    const from = new Date(appStore.globalTimeRange.start).toISOString();
    const to = new Date(appStore.globalTimeRange.end).toISOString();
    const result = await serviceIntelligenceApi.getServiceRedUse(id, {
      name,
      namespace: namespace ?? undefined,
      from,
      to,
    });
    redTimeSeries.value = result?.timeSeries ?? { ...EMPTY_RED_TS };
    useTrends.value = result?.use ?? { ...EMPTY_USE };
  } catch {
    redTimeSeries.value = { ...EMPTY_RED_TS };
    useTrends.value = { ...EMPTY_USE };
  } finally {
    trendsLoading.value = false;
  }
}

watch(
  [
    () => props.show,
    () => props.service?.id,
    () => appStore.globalTimeRange.start,
    () => appStore.globalTimeRange.end,
  ],
  ([visible]) => {
    const s = props.service;
    if (visible && s?.id) {
      fetchTrends(s.id, s.name, s.namespace);
      fetchGenericEvents(s.name, s.name);
    } else if (!visible) {
      redTimeSeries.value = { ...EMPTY_RED_TS };
      useTrends.value = { ...EMPTY_USE };
    }
  },
  { immediate: true },
);

// ── Trend charts (Latency / Request Rate / Error Rate / CPU) — real series ───
const trendCharts = computed<SinTrendChartConfig[]>(() => [
  {
    widgetId: "SIN10044",
    icon: "carbon:time",
    unit: "ms",
    title: t("monitoring.serviceIntelligence.slo.trend.latency.title"),
    subtitle: t("monitoring.serviceIntelligence.slo.trend.latency.subtitle"),
    description: t("monitoring.serviceIntelligence.slo.trend.latency.description"),
    seriesName: t("monitoring.serviceIntelligence.slo.trend.latency.title"),
    data: redTimeSeries.value.latency,
    color: "#f59e0b",
  },
  {
    widgetId: "SIN10045",
    icon: "carbon:chart-line",
    unit: "req/min",
    title: t("monitoring.serviceIntelligence.slo.trend.requestRate.title"),
    subtitle: t("monitoring.serviceIntelligence.slo.trend.requestRate.subtitle"),
    description: t("monitoring.serviceIntelligence.slo.trend.requestRate.description"),
    seriesName: t("monitoring.serviceIntelligence.slo.trend.requestRate.title"),
    data: redTimeSeries.value.requestRate,
    color: "#3b82f6",
  },
  {
    widgetId: "SIN10046",
    icon: "carbon:error-filled",
    unit: "%",
    title: t("monitoring.serviceIntelligence.slo.trend.errorRate.title"),
    subtitle: t("monitoring.serviceIntelligence.slo.trend.errorRate.subtitle"),
    description: t("monitoring.serviceIntelligence.slo.trend.errorRate.description"),
    seriesName: t("monitoring.serviceIntelligence.slo.trend.errorRate.title"),
    data: redTimeSeries.value.errorRate,
    color: "#ef4444",
  },
  {
    widgetId: "SIN10047",
    icon: "carbon:chip",
    unit: "mCore",
    title: t("monitoring.serviceIntelligence.slo.trend.cpu.title"),
    subtitle: t("monitoring.serviceIntelligence.slo.trend.cpu.subtitle"),
    description: t("monitoring.serviceIntelligence.slo.trend.cpu.description"),
    seriesName: t("monitoring.serviceIntelligence.slo.trend.cpu.title"),
    data: useTrends.value.cpu,
    color: "#8b5cf6",
  },
]);

// ── Events — REAL resource events for the selected service (honest empty) ─────
const { events, fetchGenericEvents, loading: eventsLoading } = useResourceEvents();

// ── Raw JSON — real SLI summary + SLO computation + trends ───────────────────
const rawData = computed<Record<string, unknown>>(() => ({
  service: props.service,
  sli: inputs.value,
  slo: slo.value,
  objective: targets,
  timeSeries: redTimeSeries.value,
  use: useTrends.value,
}));
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="panelTitle"
    :subtitle="t('monitoring.serviceIntelligence.slo.subtitle')"
    icon="carbon:meter-alt"
    :loading="loading"
  >
    <template v-if="service && slo.hasData" #stats>
      <div class="grid--stats">
        <!-- Row 1 — SLO health -->
        <TfoStatCard
          size="small"
          icon="carbon:cloud-satellite"
          :accent="availabilityAccent === 'default' ? 'primary' : availabilityAccent"
          :label="t('monitoring.serviceIntelligence.slo.sli.availability')"
          :value="fmt(slo.availabilitySli, '%')"
        />
        <TfoStatCard
          size="small"
          icon="carbon:error-filled"
          accent="error"
          :label="t('monitoring.serviceIntelligence.slo.sli.errorRate')"
          :value="fmt(inputs.errorRate, '%')"
        />
        <TfoStatCard
          size="small"
          icon="carbon:meter"
          accent="warning"
          :label="t('monitoring.serviceIntelligence.slo.budget.remaining')"
          :value="fmt(slo.errorBudgetRemainingPct, '%')"
        />
        <TfoStatCard
          size="small"
          icon="carbon:fire"
          :accent="slo.burnRate !== null && slo.burnRate >= 1 ? 'error' : 'success'"
          :label="t('monitoring.serviceIntelligence.slo.budget.burnRate')"
          :value="slo.burnRate === null ? '—' : Number.isFinite(slo.burnRate) ? `${slo.burnRate}×` : '∞'"
        />
        <!-- Row 2 — latency + throughput + attainment -->
        <TfoStatCard
          size="small"
          icon="carbon:time"
          accent="warning"
          value-color="#f59e0b"
          :label="t('monitoring.serviceIntelligence.slo.sli.p99')"
          :value="ms(inputs.p99)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:time"
          accent="primary"
          value-color="#3b82f6"
          :label="t('monitoring.serviceIntelligence.slo.sli.p50')"
          :value="ms(inputs.p50)"
        />
        <TfoStatCard
          size="small"
          icon="carbon:chart-line"
          accent="info"
          value-color="#8b5cf6"
          :label="t('monitoring.serviceIntelligence.slo.sli.requestRate')"
          :value="inputs.requestRate === null ? '—' : `${inputs.requestRate}/s`"
        />
        <TfoStatCard
          size="small"
          icon="carbon:checkmark-outline"
          accent="success"
          value-color="#22c55e"
          :label="t('monitoring.serviceIntelligence.slo.compliance.attainment')"
          :value="fmt(slo.availabilitySli, '%')"
        />
      </div>
    </template>

    <template v-if="service && slo.hasData">
      <!-- Status banner -->
        <div
          class="status-banner"
          :style="{ backgroundColor: statusBanner.bg, color: statusBanner.color, borderColor: statusBanner.border }"
        >
          <TfoIcon :icon="statusBanner.icon" />
          <span><strong>{{ t(statusTag.key) }}</strong> — {{ panelTitle }}</span>
        </div>

        <!-- SLI — real RED-derived indicators (TfoKeyValueColor built-in header) -->
        <div class="detail-section">
          <TfoKeyValueColor
            :title="t('monitoring.serviceIntelligence.slo.sli.title')"
            icon="carbon:meter"
            :rows="sliRows"
          />
        </div>

        <!-- Objective — reference target (TfoKeyValueColor built-in header) -->
        <div class="detail-section">
          <TfoKeyValueColor
            :title="t('monitoring.serviceIntelligence.slo.objective.title')"
            icon="carbon:meter-alt"
            :rows="objectiveRows"
          />
        </div>

        <!-- Error budget + burn rate (TfoSectionLabel header + TfoUsageMeter) -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:meter"
            :label="t('monitoring.serviceIntelligence.slo.budget.title')"
          />
          <TfoUsageMeter :items="budgetItems" />
        </div>

        <!-- Compliance verdict (TfoKeyValueColor built-in header + status tag) -->
        <div class="detail-section">
          <TfoKeyValueColor
            :title="t('monitoring.serviceIntelligence.slo.compliance.title')"
            icon="carbon:rule"
            :rows="complianceRows"
          >
            <template #value-status>
              <NTag :type="statusTag.type" size="small" round>
                {{ t(statusTag.key) }}
              </NTag>
            </template>
          </TfoKeyValueColor>
        </div>

        <!-- Trend charts (Latency / Request Rate / Error Rate / CPU) -->
        <SinTrendCharts
          :section-title="t('monitoring.serviceIntelligence.slo.trends.title')"
          section-icon="carbon:chart-line"
          :charts="trendCharts"
          :loading="trendsLoading"
        />

        <!-- Events — real resource events for the service -->
        <div class="detail-section">
          <ResourceEventsSection
            :events="events"
            :loading="eventsLoading"
          />
        </div>

        <!-- Raw JSON -->
        <div class="detail-section">
          <TfoRawJsonSection
            :data="rawData"
            :label="t('monitoring.serviceIntelligence.slo.rawJson')"
            :title="t('common.viewRawJson')"
            icon="code"
            :default-open="false"
            class="tfo-rawjson-section"
          />
        </div>
    </template>

    <TfoEmptyState
      v-else-if="service"
      icon="carbon:meter-alt"
      :title="t('monitoring.serviceIntelligence.slo.noData.title')"
      :description="t('monitoring.serviceIntelligence.slo.noData.description')"
    />
    <TfoEmptyState
      v-else
      icon="carbon:meter-alt"
      :title="t('monitoring.serviceIntelligence.slo.empty.title')"
      :description="t('monitoring.serviceIntelligence.slo.empty.description')"
    />

    <template v-if="service" #foot>
      <TfoButton variant="ghost" @click="close">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
