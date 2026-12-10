<script setup lang="ts">
/**
 * SIN Correlation Section — the centralized cross-signal Correlation hub.
 *
 * Goal: know how ONE metric relates to every other resource/metric WITHOUT
 * opening each feature one by one. For a selected entity it pulls every real
 * signal already exposed by Service Intelligence — Traces (RED), Infra (USE:
 * CPU/Mem/Disk, agent-collected), Network I/O, and Logs (volume + error-log
 * rate) — aligns them on a shared time grid, and shows:
 *   1. a ranked "what moves with this metric" table (Pearson r),
 *   2. a full pairwise correlation matrix heatmap,
 *   3. a normalized overlay of every signal on one time axis,
 *   4. the trace-discovered service subgraph + correlated logs (kept).
 * A second mode correlates ONE metric across the top services.
 *
 * Every value is REAL (composed from existing endpoints). Uncomputable
 * correlations render "—"; no numbers are fabricated.
 */
import { computed, h, ref, toRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import type { DataTableColumns, SelectOption } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import {
  TfoStatCard,
  TfoSelect,
  TfoDataTable,
  TfoFilterPanel,
  TfoSectionCard,
  TfoEmptyState,
  TfoBadge,
  TfoButton,
  TfoSegmentedControl,
  TfoCorrelationMatrix,
  createActionColumn,
  timeCell,
  type TfoSegmentOption,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import ServiceNodeGraph from "@/views/monitoring/service-map/components/ServiceNodeGraph.vue";
import SinCorrelationCharts from "./correlation/SinCorrelationCharts.vue";
import CorrelationOverlaySection from "./correlation/CorrelationOverlaySection.vue";
import { useCorrelationHub } from "../correlation/useCorrelationHub";
import { strengthOf, type RankedCorrelation } from "../correlation/correlationEngine";
import type {
  ServiceNode,
  ServiceCorrelationGraph,
  ServiceCorrelatedLog,
  ServiceCorrelationStat,
} from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  selectedService: ServiceNode | null;
  graph: ServiceCorrelationGraph;
  logs: ServiceCorrelatedLog[];
  stat: ServiceCorrelationStat;
  loading: boolean;
}>();

const emit = defineEmits<{ "select-service": [service: ServiceNode | null] }>();

const { t } = useI18n();
const router = useRouter();

const SOURCE_COLORS: Record<string, string> = {
  traces: "#8b5cf6",
  logs: "#f59e0b",
  network: "#06b6d4",
  infra: "#22c55e",
  agent: "#ec4899",
};

// ── Correlation engine (entity + cross-service) ───────────────────────────────
const {
  mode,
  loading: hubLoading,
  primaryKey,
  crossSignalKey,
  matrix,
  ranked,
  overlay,
  availableSignals,
  strongest,
  strongestInverse,
  signalCount,
  SIGNAL_DEFS,
} = useCorrelationHub(
  toRef(props, "selectedService"),
  toRef(props, "services"),
  toRef(props, "logs"),
);

const busy = computed(() => props.loading || hubLoading.value);

const modeOptions = computed<TfoSegmentOption[]>(() => [
  { value: "entity", label: t("monitoring.serviceIntelligence.correlation.hub.modeEntity"), icon: "carbon:assembly-cluster" },
  { value: "crossService", label: t("monitoring.serviceIntelligence.correlation.hub.modeCrossService"), icon: "carbon:chart-relationship" },
]);

// Primary-signal picker (entity mode = signal keys; cross-service = services).
const primaryOptions = computed<SelectOption[]>(() =>
  availableSignals.value.map((s) => ({ label: s.label, value: s.key })),
);

// Which metric to compare across services (cross-service mode). Log-derived
// signals are excluded: they need the per-service correlated-logs endpoint,
// which the cross-service fetch path does not call.
const crossSignalOptions = computed<SelectOption[]>(() =>
  SIGNAL_DEFS.filter((d) => d.source !== "logs").map((d) => ({
    label: t(d.labelKey),
    value: d.key,
  })),
);

// ── Entity service picker (namespace + environment + service) ─────────────────
const nsFilter = ref<string | null>(null);
const envFilter = ref<string | null>(null);
const pendingId = ref<string | null>(props.selectedService?.id ?? null);

watch(
  () => props.selectedService,
  (svc) => {
    pendingId.value = svc?.id ?? null;
  },
);

const namespaceOptions = computed<SelectOption[]>(() =>
  [...new Set(props.services.map((s) => s.namespace).filter(Boolean))]
    .sort()
    .map((ns) => ({ label: ns, value: ns })),
);
const environmentOptions = computed<SelectOption[]>(() =>
  [...new Set(props.services.map((s) => s.environment).filter(Boolean))]
    .sort()
    .map((env) => ({ label: env, value: env })),
);
const scopedServices = computed<ServiceNode[]>(() =>
  props.services.filter(
    (s) =>
      (!nsFilter.value || s.namespace === nsFilter.value) &&
      (!envFilter.value || s.environment === envFilter.value),
  ),
);
const serviceSelectOptions = computed<SelectOption[]>(() =>
  scopedServices.value.map((s) => ({
    label: `${s.displayName || s.name} · ${s.namespace}`,
    value: s.id,
  })),
);

function onApply() {
  const svc = props.services.find((s) => s.id === pendingId.value) ?? null;
  emit("select-service", svc);
}
function onReset() {
  nsFilter.value = null;
  envFilter.value = null;
  pendingId.value = null;
  emit("select-service", null);
}

// ── Stat row ──────────────────────────────────────────────────────────────────
function rankedLabel(r: RankedCorrelation | null): string {
  if (!r || r.r === null) return "—";
  return `${r.label} (${r.r > 0 ? "+" : ""}${r.r.toFixed(2)})`;
}

const hasEntity = computed(
  () => mode.value === "crossService" || !!props.selectedService,
);
const hasSignals = computed(() => signalCount.value > 0);

// ── Ranked correlation table ──────────────────────────────────────────────────
function directionOf(r: number | null): "positive" | "negative" | "none" {
  if (r === null || Math.abs(r) < 0.2) return "none";
  return r > 0 ? "positive" : "negative";
}
function directionVariant(r: number | null): "success" | "error" | "default" {
  const d = directionOf(r);
  return d === "positive" ? "error" : d === "negative" ? "success" : "default";
}
function strengthVariant(
  r: number | null,
): "error" | "warning" | "info" | "default" {
  const s = strengthOf(r);
  return s === "strong" ? "error" : s === "moderate" ? "warning" : s === "weak" ? "info" : "default";
}

const rankedColumns = computed<DataTableColumns<RankedCorrelation>>(() => [
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.signal"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.signal"),
    key: "label",
    minWidth: 200,
    render(row) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        h("span", {
          style: {
            flex: "0 0 auto",
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            background: SOURCE_COLORS[row.source] ?? "#94a3b8",
          },
        }),
        h("span", row.label),
      ]);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.source"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.source"),
    key: "source",
    width: 130,
    render: (row) =>
      h(
        TfoBadge,
        { variant: "default" },
        { default: () => t(`monitoring.serviceIntelligence.correlation.hub.source.${row.source}`) },
      ),
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.r"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.r"),
    key: "r",
    width: 110,
    sorter: (a, b) => (a.r ?? -2) - (b.r ?? -2),
    render(row) {
      const r = row.r;
      if (r === null) return h("span", { style: { color: "#94a3b8" } }, "—");
      return h(
        TfoBadge,
        { variant: strengthVariant(r) },
        { default: () => `${r > 0 ? "+" : ""}${r.toFixed(2)}` },
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.strength"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.strength"),
    key: "strength",
    minWidth: 160,
    render(row) {
      const pct = row.r === null ? 0 : Math.round(Math.abs(row.r) * 100);
      const color =
        row.r === null
          ? "#94a3b8"
          : row.r > 0
            ? "#ef4444"
            : "#22c55e";
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        h("div", {
          style: {
            flex: "1 1 auto",
            height: "6px",
            borderRadius: "3px",
            background: "rgba(148,163,184,0.18)",
            overflow: "hidden",
          },
        }, [
          h("div", {
            style: { width: `${pct}%`, height: "100%", background: color, borderRadius: "3px" },
          }),
        ]),
        h("span", { style: { fontSize: "11px", color: "#94a3b8", minWidth: "30px", textAlign: "right" } }, `${pct}%`),
      ]);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.direction"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.direction"),
    key: "direction",
    width: 140,
    render: (row) =>
      h(
        TfoBadge,
        { variant: directionVariant(row.r) },
        { default: () => t(`monitoring.serviceIntelligence.correlation.hub.direction.${directionOf(row.r)}`) },
      ),
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.hub.col.overlap"),
    subtitle: t("monitoring.serviceIntelligence.correlation.hub.colSub.overlap"),
    key: "n",
    width: 100,
    align: "right",
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, String(row.n)),
  },
  createActionColumn<RankedCorrelation>(
    [
      {
        key: "pivot",
        icon: "carbon:center-circle",
        label: t("monitoring.serviceIntelligence.correlation.hub.pivot"),
      },
    ],
    (_key, row) => {
      primaryKey.value = row.key;
    },
  ),
]);

const rankedRowKey = (row: RankedCorrelation) => row.key;

// ── Matrix signals (for the heatmap component) ────────────────────────────────
const matrixSignals = computed(() =>
  availableSignals.value.map((s) => ({
    key: s.key,
    label: s.label,
    source: s.source,
    unit: s.unit,
  })),
);

// ── Correlated logs (kept from the original Correlation tab) ──────────────────
function severityType(row: ServiceCorrelatedLog): "error" | "warning" | "info" | "success" | "default" {
  if (row.severityNumber >= 17) return "error";
  if (row.severityNumber >= 13) return "warning";
  if (row.severityNumber >= 9) return "info";
  if (row.severityNumber >= 1) return "success";
  return "default";
}
function openTrace(traceId: string | null) {
  if (!traceId) return;
  router.push(`/signals/apm/traces/waterfall/${encodeURIComponent(traceId)}`);
}
const hasGraph = computed(() => props.graph.nodes.length > 0);

const logColumns = computed<DataTableColumns<ServiceCorrelatedLog>>(() => [
  {
    title: t("monitoring.serviceIntelligence.correlation.column.time"),
    subtitle: t("monitoring.serviceIntelligence.correlation.columnSub.time"),
    key: "timestamp",
    width: 180,
    sorter: (a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""),
    render: (row) => timeCell(row.timestamp),
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.column.severity"),
    subtitle: t("monitoring.serviceIntelligence.correlation.columnSub.severity"),
    key: "severityText",
    width: 120,
    sorter: (a, b) => a.severityNumber - b.severityNumber,
    render: (row) =>
      h(TfoBadge, { variant: severityType(row) }, { default: () => row.severityText || t("common.unknown") }),
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.column.service"),
    subtitle: t("monitoring.serviceIntelligence.correlation.columnSub.service"),
    key: "serviceName",
    width: 180,
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.column.message"),
    subtitle: t("monitoring.serviceIntelligence.correlation.columnSub.message"),
    key: "message",
    minWidth: 360,
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.serviceIntelligence.correlation.column.trace"),
    subtitle: t("monitoring.serviceIntelligence.correlation.columnSub.trace"),
    key: "traceId",
    width: 200,
    render(row) {
      if (!row.traceId) return h("span", { style: { color: "#475569" } }, "—");
      const label = row.traceId.length > 16 ? `${row.traceId.slice(0, 16)}…` : row.traceId;
      return h(
        TfoButton,
        { variant: "ghost", size: "sm", onClick: () => openTrace(row.traceId) },
        { default: () => label },
      );
    },
  },
  createActionColumn<ServiceCorrelatedLog>(
    [
      {
        key: "view",
        icon: "magnify",
        label: t("monitoring.serviceIntelligence.correlation.action.viewTrace"),
      },
    ],
    (_key, row) => openTrace(row.traceId),
  ),
]);
const logRowKey = (row: ServiceCorrelatedLog) =>
  `${row.timestamp}-${row.traceId ?? ""}-${row.spanId ?? ""}-${row.message.slice(0, 24)}`;
</script>

<template>
  <div class="k8s-page">
    <!-- Mandatory stat row FIRST -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.serviceIntelligence.correlation.hub.statSignals')"
        :value="signalCount"
        icon="carbon:chart-multitype"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.serviceIntelligence.correlation.hub.statStrongest')"
        :value="rankedLabel(strongest)"
        icon="carbon:arrows-horizontal"
        accent="error"
      />
      <TfoStatCard
        :label="t('monitoring.serviceIntelligence.correlation.hub.statInverse')"
        :value="rankedLabel(strongestInverse)"
        icon="carbon:arrow-down-right"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.serviceIntelligence.correlation.hub.statTraceDeps')"
        :value="stat.traceDependencies"
        icon="carbon:chart-relationship"
        accent="info"
      />
    </div>

    <!-- Controls: mode + anchor + primary/compare metric -->
    <TfoFilterPanel
      :title="t('monitoring.serviceIntelligence.correlation.hub.controlsTitle')"
      icon="filter"
      collapsible
      :filtered-count="scopedServices.length"
      :total-count="services.length"
      :apply-label="t('common.apply')"
      :refresh-label="t('common.refresh')"
      @apply="onApply"
      @reset="onReset"
    >
      <template #actions-extra>
        <TfoSegmentedControl
          v-model="mode"
          :options="modeOptions"
          size="small"
        />
      </template>

      <div class="filter-row">
        <template v-if="mode === 'entity'">
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:namespace" />
              {{ t('monitoring.serviceIntelligence.namespaceLabel') }}
            </label>
            <TfoSelect
              v-model:value="nsFilter"
              :options="namespaceOptions"
              :placeholder="t('monitoring.serviceIntelligence.allNamespaces')"
              size="small"
              class="filter-select"
              clearable
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:deployment-pattern" />
              {{ t('monitoring.serviceIntelligence.environmentLabel') }}
            </label>
            <TfoSelect
              v-model:value="envFilter"
              :options="environmentOptions"
              :placeholder="t('monitoring.serviceIntelligence.allEnvironments')"
              size="small"
              class="filter-select"
              clearable
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:container-services" />
              {{ t('monitoring.serviceIntelligence.correlation.pickerTitle') }}
            </label>
            <TfoSelect
              v-model:value="pendingId"
              :options="serviceSelectOptions"
              filterable
              clearable
              :placeholder="t('monitoring.serviceIntelligence.correlation.pickerPlaceholder')"
              size="small"
              class="filter-select"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:chart-line" />
              {{ t('monitoring.serviceIntelligence.correlation.hub.primaryLabel') }}
            </label>
            <TfoSelect
              v-model:value="primaryKey"
              :options="primaryOptions"
              size="small"
              class="filter-select"
            />
          </div>
        </template>

        <template v-else>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:chart-line" />
              {{ t('monitoring.serviceIntelligence.correlation.hub.crossSignalLabel') }}
            </label>
            <TfoSelect
              v-model:value="crossSignalKey"
              :options="crossSignalOptions"
              size="small"
              class="filter-select"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:container-services" />
              {{ t('monitoring.serviceIntelligence.correlation.hub.primaryLabel') }}
            </label>
            <TfoSelect
              v-model:value="primaryKey"
              :options="primaryOptions"
              size="small"
              class="filter-select"
            />
          </div>
        </template>
      </div>
    </TfoFilterPanel>

    <template v-if="hasEntity">
      <template v-if="hasSignals">
        <!-- Ranked: what moves with the primary metric -->
        <TfoSectionCard
          :title="t('monitoring.serviceIntelligence.correlation.hub.rankedTitle')"
          icon="carbon:ranking"
        >
          <TfoDataTable
            :title="t('monitoring.serviceIntelligence.correlation.hub.rankedTitle')"
            :subtitle="t('monitoring.serviceIntelligence.correlation.hub.rankedSubtitle')"
            icon="carbon:ranking"
            show-count
            :count-label="t('monitoring.serviceIntelligence.correlation.hub.rankedCountLabel')"
            searchable
            :search-placeholder="t('monitoring.serviceIntelligence.correlation.hub.rankedSearch')"
            exportable
            :export-filename="getExportFilename('service-correlation-ranked')"
            :columns="rankedColumns"
            :data="ranked"
            :loading="busy"
            :row-key="rankedRowKey"
            :scroll-x="940"
            size="small"
          />
        </TfoSectionCard>

        <!-- Full pairwise correlation matrix -->
        <TfoSectionCard
          :title="t('monitoring.serviceIntelligence.correlation.hub.matrixTitle')"
          icon="carbon:choropleth-map"
        >
          <template #actions>
            <span class="section-badge badge-info">
              <span class="badge-number">{{ matrixSignals.length }}</span>
              {{ t('monitoring.serviceIntelligence.correlation.hub.signals') }}
            </span>
          </template>
          <TfoCorrelationMatrix
            :signals="matrixSignals"
            :cells="matrix"
            :primary-key="primaryKey"
            @select-primary="(k) => (primaryKey = k)"
          />
        </TfoSectionCard>

        <!-- Normalized overlay board -->
        <CorrelationOverlaySection
          :series="overlay"
          :primary-key="primaryKey"
          :loading="busy"
        />
      </template>

      <TfoSectionCard
        v-else
        :title="t('monitoring.serviceIntelligence.correlation.hub.matrixTitle')"
        icon="carbon:choropleth-map"
      >
        <TfoEmptyState
          icon="carbon:chart-multitype"
          :title="t('monitoring.serviceIntelligence.correlation.hub.noSignals.title')"
          :description="t('monitoring.serviceIntelligence.correlation.hub.noSignals.description')"
        />
      </TfoSectionCard>

      <!-- Entity-only: log severity summary + trace subgraph + correlated logs -->
      <template v-if="mode === 'entity' && selectedService">
        <SinCorrelationCharts
          :logs="logs"
          :loading="loading"
        />

        <TfoSectionCard
          :title="t('monitoring.serviceIntelligence.correlation.graphTitle')"
          icon="carbon:chart-relationship"
        >
          <template #actions>
            <TfoIcon
              icon="carbon:network-4"
              style="font-size: 16px; opacity: 0.6"
            />
          </template>
          <ServiceNodeGraph
            v-if="hasGraph"
            :services="graph.nodes"
            :dependencies="graph.edges"
          />
          <TfoEmptyState
            v-else
            icon="carbon:chart-relationship"
            :title="t('monitoring.serviceIntelligence.correlation.noGraph.title')"
            :description="t('monitoring.serviceIntelligence.correlation.noGraph.description')"
          />
        </TfoSectionCard>

        <TfoSectionCard
          :title="t('monitoring.serviceIntelligence.correlation.logsTitle')"
          icon="carbon:catalog"
        >
          <TfoDataTable
            v-if="logs.length > 0"
            :title="t('monitoring.serviceIntelligence.correlation.tableTitle')"
            :subtitle="t('monitoring.serviceIntelligence.correlation.tableSubtitle')"
            icon="carbon:catalog"
            show-count
            :count-label="t('monitoring.serviceIntelligence.correlation.tableCountLabel')"
            searchable
            :search-placeholder="t('monitoring.serviceIntelligence.correlation.searchPlaceholder')"
            exportable
            :export-filename="getExportFilename('service-correlated-logs')"
            :columns="logColumns"
            :data="logs"
            :loading="loading"
            :row-key="logRowKey"
            :scroll-x="1100"
            size="small"
          />
          <TfoEmptyState
            v-else
            icon="carbon:catalog"
            :title="t('monitoring.serviceIntelligence.correlation.noLogs.title')"
            :description="t('monitoring.serviceIntelligence.correlation.noLogs.description')"
          />
        </TfoSectionCard>
      </template>
    </template>

    <!-- No entity selected (entity mode) -->
    <TfoEmptyState
      v-else
      icon="carbon:chart-relationship"
      :title="t('monitoring.serviceIntelligence.correlation.empty.title')"
      :description="t('monitoring.serviceIntelligence.correlation.hub.empty.description')"
    />
  </div>
</template>
