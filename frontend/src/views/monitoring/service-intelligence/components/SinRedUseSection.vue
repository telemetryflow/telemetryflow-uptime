<script setup lang="ts">
/**
 * SIN RED/USE Section — Phase 3 "RED/USE realtime".
 *
 * Self-contained tab section: a service picker, a mandatory stat row
 * (SIN20013-16: request rate / error rate / p50 / p99), the RED trend charts
 * (SIN10005-7), and an optional Top Endpoints datatable (SIN30003). Every value
 * is REAL (from GetServiceTraceMetricsQuery); when the SERVICEMAP_RED_FROM_TRACES
 * flag / L7 trace data is absent, `red.available` is false and an honest empty
 * state is rendered instead of fabricated numbers. USE lives in the Resources
 * tab; this tab focuses on RED.
 */
import { computed, h, ref, watch, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns, SelectOption } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import {
  TfoStatCard,
  TfoSelect,
  TfoDataTable,
  TfoFilterPanel,
  TfoSectionCard,
  TfoEmptyState,
} from "@/platform";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { getExportFilename } from "@/utils/export";
import SinRedCharts from "./SinRedCharts.vue";
import type {
  ServiceNode,
  ServiceRedSummary,
  ServiceRedTimeSeries,
  ServiceTopEndpoint,
} from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  selectedService: ServiceNode | null;
  red: ServiceRedSummary;
  timeSeries: ServiceRedTimeSeries;
  topEndpoints: ServiceTopEndpoint[];
  loading: boolean;
}>();

const emit = defineEmits<{ "select-service": [service: ServiceNode | null] }>();

const { t } = useI18n();

const DASH_COLOR = "#475569";
const dash = () => h("span", { style: { color: DASH_COLOR } }, "—");
const fmt = (v: number | null, suffix = ""): string =>
  v == null ? "—" : `${v}${suffix}`;

// ── Service filter (namespace + environment + service) ───────────────────────
const nsFilter = ref<string | null>(null);
const envFilter = ref<string | null>(null);
const pendingId = ref<string | null>(null);

function uniqueOptions(values: (string | null | undefined)[]): SelectOption[] {
  return Array.from(new Set(values.filter((v): v is string => !!v))).map((v) => ({
    label: v,
    value: v,
  }));
}

const namespaceOptions = computed<SelectOption[]>(() =>
  uniqueOptions(props.services.map((s) => s.namespace)),
);
const environmentOptions = computed<SelectOption[]>(() =>
  uniqueOptions(props.services.map((s) => s.environment)),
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

watch(
  () => props.selectedService,
  (svc) => {
    pendingId.value = svc?.id ?? null;
  },
);
onMounted(() => {
  pendingId.value = props.selectedService?.id ?? null;
});

// ── Stat row (SIN20013-16) — "—" when RED unavailable ─────────────────────────
const statCards = useStatPanelsFromRegistry(
  ["SIN20013", "SIN20014", "SIN20015", "SIN20016"],
  {
    SIN20013: computed(() => fmt(props.red.requestRate)),
    SIN20014: computed(() => fmt(props.red.errorRate)),
    SIN20015: computed(() => fmt(props.red.p50)),
    SIN20016: computed(() => fmt(props.red.p99)),
  },
  undefined,
  { sizeOverride: "default" },
);

// ── Top Endpoints datatable (SIN30003) ────────────────────────────────────────
const columns = computed<DataTableColumns<ServiceTopEndpoint>>(() => [
  {
    title: t("monitoring.serviceIntelligence.redUse.column.endpoint"),
    subtitle: t("monitoring.serviceIntelligence.redUse.columnSub.endpoint"),
    key: "endpoint",
    width: 320,
    sorter: (a, b) => a.path.localeCompare(b.path),
    render(row) {
      return h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "8px" } },
        [
          h(TfoIcon, {
            icon: "carbon:api",
            style: { fontSize: "15px", flexShrink: 0, color: "#3b82f6" },
          }),
          h("div", { style: { minWidth: 0 } }, [
            h(
              "div",
              { style: { fontWeight: 600, fontSize: "13px", lineHeight: "18px" } },
              row.path,
            ),
            h(
              "div",
              { style: { fontSize: "11px", color: "#94a3b8", lineHeight: "16px" } },
              row.method,
            ),
          ]),
        ],
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.redUse.column.requestRate"),
    subtitle: t("monitoring.serviceIntelligence.redUse.columnSub.requestRate"),
    key: "requestRate",
    width: 120,
    sorter: (a, b) => a.requestRate - b.requestRate,
    render(row) {
      return h("span", `${row.requestRate}`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.redUse.column.errorRate"),
    subtitle: t("monitoring.serviceIntelligence.redUse.columnSub.errorRate"),
    key: "errorRate",
    width: 110,
    sorter: (a, b) => a.errorRate - b.errorRate,
    render(row) {
      const color = row.errorRate > 0 ? "#ef4444" : DASH_COLOR;
      return h("span", { style: { color, fontWeight: 600 } }, `${row.errorRate}%`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.redUse.column.p50"),
    subtitle: t("monitoring.serviceIntelligence.redUse.columnSub.p50"),
    key: "p50Latency",
    width: 100,
    sorter: (a, b) => a.p50Latency - b.p50Latency,
    render(row) {
      return row.p50Latency == null ? dash() : h("span", `${row.p50Latency} ms`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.redUse.column.p99"),
    subtitle: t("monitoring.serviceIntelligence.redUse.columnSub.p99"),
    key: "p99Latency",
    width: 100,
    sorter: (a, b) => a.p99Latency - b.p99Latency,
    render(row) {
      return row.p99Latency == null ? dash() : h("span", `${row.p99Latency} ms`);
    },
  },
]);

const endpointRowKey = (row: ServiceTopEndpoint) => `${row.method}-${row.path}`;
</script>

<template>
  <div class="grid">
    <!-- Mandatory stat row FIRST -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(config, index) in statCards"
        :key="`sin-reduse-stat-${index}`"
        v-bind="config"
      />
    </div>

    <!-- Service filter -->
    <TfoFilterPanel
      :title="t('monitoring.serviceIntelligence.redUse.pickerTitle')"
      icon="filter"
      collapsible
      :filtered-count="scopedServices.length"
      :total-count="services.length"
      :apply-label="t('common.apply')"
      :refresh-label="t('common.refresh')"
      @apply="onApply"
      @reset="onReset"
    >
      <div class="filter-row">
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
            <TfoIcon icon="carbon:meter" />
            {{ t('monitoring.serviceIntelligence.redUse.pickerTitle') }}
          </label>
          <TfoSelect
            v-model:value="pendingId"
            :options="serviceSelectOptions"
            filterable
            clearable
            size="small"
            class="filter-select"
            :placeholder="t('monitoring.serviceIntelligence.redUse.pickerPlaceholder')"
          />
        </div>
      </div>
    </TfoFilterPanel>

    <template v-if="selectedService">
      <!-- RED available → charts + top endpoints -->
      <template v-if="red.available">
        <SinRedCharts
          :time-series="timeSeries"
          :loading="loading"
        />

        <!-- Top Endpoints datatable grouped in ONE TfoSectionCard -->
        <TfoSectionCard
          :title="t('monitoring.serviceIntelligence.redUse.tableTitle')"
          icon="carbon:api"
        >
          <TfoDataTable
            v-if="topEndpoints.length > 0"
            :title="t('monitoring.serviceIntelligence.redUse.tableTitle')"
            :subtitle="t('monitoring.serviceIntelligence.redUse.tableSubtitle')"
            icon="carbon:api"
            show-count
            :count-label="t('monitoring.serviceIntelligence.redUse.tableCountLabel')"
            searchable
            :search-placeholder="t('monitoring.serviceIntelligence.redUse.searchPlaceholder')"
            exportable
            :export-filename="getExportFilename('service-red-endpoints')"
            :columns="columns"
            :data="topEndpoints"
            :loading="loading"
            :row-key="endpointRowKey"
            :scroll-x="750"
            size="small"
          />
          <TfoEmptyState
            v-else
            icon="carbon:api"
            :title="t('monitoring.serviceIntelligence.redUse.noEndpoints.title')"
            :description="t('monitoring.serviceIntelligence.redUse.noEndpoints.description')"
          />
        </TfoSectionCard>
      </template>

      <!-- RED unavailable (flag off / no L7 trace data) → honest empty state -->
      <TfoEmptyState
        v-else
        icon="carbon:meter"
        :title="t('monitoring.serviceIntelligence.redUse.noRed.title')"
        :description="t('monitoring.serviceIntelligence.redUse.noRed.description')"
      />
    </template>

    <!-- No service selected -->
    <TfoEmptyState
      v-else
      icon="carbon:meter"
      :title="t('monitoring.serviceIntelligence.redUse.empty.title')"
      :description="t('monitoring.serviceIntelligence.redUse.empty.description')"
    />
  </div>
</template>
