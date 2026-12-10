<script setup lang="ts">
/**
 * SIN Backends Section — Phase 6 "Backends (DB / Cache / Queue)".
 *
 * Self-contained tab section: a mandatory stat row (SIN20025-28), a service
 * picker, and a datatable (SIN30006) of the backing datastores/brokers the
 * service depends on. Backing stores are the service's trace-derived
 * dependency edges typed database/cache/queue — every value is REAL
 * (trace-derived); deep-monitoring columns stay "—" where no monitored
 * instance is matched (no fabrication). Honest empty state when the service
 * has no such dependency.
 */
import { computed, h, ref, watch } from "vue";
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
  TfoBadge,
  createActionColumn,
} from "@/platform";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { getExportFilename } from "@/utils/export";
import SinBackendCharts from "./SinBackendCharts.vue";
import type {
  ServiceNode,
  ServiceBackend,
  ServiceBackendStat,
} from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  selectedService: ServiceNode | null;
  backends: ServiceBackend[];
  stat: ServiceBackendStat;
  loading: boolean;
}>();

const emit = defineEmits<{ "select-service": [service: ServiceNode | null] }>();

const { t } = useI18n();

// ── Stat row (SIN20025-28) ────────────────────────────────────────────────────
const statCards = useStatPanelsFromRegistry(
  ["SIN20025", "SIN20026", "SIN20027", "SIN20028"],
  {
    SIN20025: computed(() => props.stat.databases),
    SIN20026: computed(() => props.stat.caches),
    SIN20027: computed(() => props.stat.queues),
    SIN20028: computed(() => props.stat.unhealthy),
  },
  undefined,
  { sizeOverride: "default" },
);

// ── Filter region (Namespace + Environment scope → Service picker + Apply) ─────
const nsFilter = ref<string | null>(null);
const envFilter = ref<string | null>(null);
const pendingId = ref<string | null>(props.selectedService?.id ?? null);

// Keep the pending selection in sync with an externally-driven selected prop.
watch(
  () => props.selectedService?.id ?? null,
  (id) => {
    pendingId.value = id;
  },
);

function uniqueOptions(values: (string | null | undefined)[]): SelectOption[] {
  const seen = Array.from(
    new Set(values.filter((v): v is string => !!v && v.trim().length > 0)),
  ).sort((a, b) => a.localeCompare(b));
  return seen.map((v) => ({ label: v, value: v }));
}

const namespaceOptions = computed<SelectOption[]>(() =>
  uniqueOptions(props.services.map((s) => s.namespace)),
);
const environmentOptions = computed<SelectOption[]>(() =>
  uniqueOptions(props.services.map((s) => s.environment)),
);

// Services scoped by the chosen namespace + environment (both optional).
const scopedServices = computed<ServiceNode[]>(() =>
  props.services.filter((s) => {
    if (nsFilter.value && s.namespace !== nsFilter.value) return false;
    if (envFilter.value && s.environment !== envFilter.value) return false;
    return true;
  }),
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

const hasBackends = computed(() => props.backends.length > 0);

// ── Cell formatters (null → "—", never fabricated) ────────────────────────────
function fmtNum(v: number | null, suffix = ""): string {
  return v === null || v === undefined ? "—" : `${v}${suffix}`;
}
function fmtLatency(v: number | null): string {
  return v === null || v === undefined ? "—" : `${v.toFixed(1)} ms`;
}
function fmtError(v: number | null): string {
  return v === null || v === undefined ? "—" : `${v.toFixed(2)} %`;
}

const KIND_TYPE: Record<string, "info" | "success" | "warning"> = {
  database: "info",
  cache: "success",
  queue: "warning",
};
const KIND_ICON: Record<string, string> = {
  database: "carbon:data-base",
  cache: "carbon:data-share",
  queue: "carbon:queued",
};

function healthType(h: string): "error" | "warning" | "success" | "default" {
  if (h === "healthy") return "success";
  if (h === "degraded") return "warning";
  if (h === "unhealthy") return "error";
  return "default";
}

// ── Backends datatable (SIN30006) ─────────────────────────────────────────────
const columns = computed<DataTableColumns<ServiceBackend>>(() => [
  {
    title: t("monitoring.serviceIntelligence.backends.column.name"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.name"),
    key: "name",
    width: 220,
    sorter: (a, b) => a.name.localeCompare(b.name),
    ellipsis: { tooltip: true },
    render(row) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        h(TfoIcon, { icon: KIND_ICON[row.kind] || "carbon:data-base", style: { fontSize: "16px", flexShrink: 0, color: "#64748b" } }),
        h("span", { style: { fontWeight: 600, fontSize: "13px" } }, row.name),
      ]);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.kind"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.kind"),
    key: "kind",
    width: 120,
    render(row) {
      return h(
        TfoBadge,
        { variant: KIND_TYPE[row.kind] || "default" },
        { default: () => t(`monitoring.serviceIntelligence.backends.kind.${row.kind}`) },
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.engine"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.engine"),
    key: "engine",
    width: 150,
    ellipsis: { tooltip: true },
    render: (row) => (row.engine ? row.engine : h("span", { style: { color: "#475569" } }, "—")),
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.protocol"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.protocol"),
    key: "protocol",
    width: 130,
    render(row) {
      if (!row.protocol) return h("span", { style: { color: "#475569" } }, "—");
      return h(TfoBadge, { variant: "default" }, { default: () => row.protocol });
    },
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.requestRate"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.requestRate"),
    key: "requestRate",
    width: 120,
    align: "right",
    sorter: (a, b) => (a.requestRate ?? -1) - (b.requestRate ?? -1),
    render: (row) => fmtNum(row.requestRate),
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.latency"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.latency"),
    key: "latency",
    width: 110,
    align: "right",
    sorter: (a, b) => (a.latency ?? -1) - (b.latency ?? -1),
    render: (row) => fmtLatency(row.latency),
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.errorRate"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.errorRate"),
    key: "errorRate",
    width: 110,
    align: "right",
    sorter: (a, b) => (a.errorRate ?? -1) - (b.errorRate ?? -1),
    render(row) {
      if (row.errorRate === null || row.errorRate === undefined) return h("span", { style: { color: "#475569" } }, "—");
      const c = row.errorRate > 10 ? "#ef4444" : row.errorRate > 1 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color: c, fontWeight: 600 } }, fmtError(row.errorRate));
    },
  },
  {
    title: t("monitoring.serviceIntelligence.backends.column.health"),
    subtitle: t("monitoring.serviceIntelligence.backends.columnSub.health"),
    key: "health",
    width: 110,
    render(row) {
      return h(
        TfoBadge,
        { variant: healthType(row.health) },
        { default: () => t(`monitoring.serviceIntelligence.backends.health.${row.health}`) },
      );
    },
  },
  createActionColumn<ServiceBackend>(
    [
      {
        key: "view",
        icon: "magnify",
        label: t("monitoring.serviceIntelligence.backends.action.inspect"),
      },
    ],
    () => {},
    { title: t("monitoring.serviceIntelligence.action") },
  ),
]);

const rowKey = (row: ServiceBackend) => row.id;
</script>

<template>
  <div class="k8s-page">
    <!-- Mandatory stat row FIRST -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(config, index) in statCards"
        :key="`sin-backends-stat-${index}`"
        v-bind="config"
      />
    </div>

    <!-- Filter panel — Namespace + Environment scope → Service picker + Apply -->
    <TfoFilterPanel
      :title="t('monitoring.serviceIntelligence.filtersTitle')"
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
            <TfoIcon icon="carbon:choropleth-map" />
            {{ t('monitoring.serviceIntelligence.backends.pickerTitle') }}
          </label>
          <TfoSelect
            v-model:value="pendingId"
            :options="serviceSelectOptions"
            filterable
            clearable
            :placeholder="t('monitoring.serviceIntelligence.backends.pickerPlaceholder')"
            size="small"
            class="filter-select"
          />
        </div>
      </div>
    </TfoFilterPanel>

    <template v-if="selectedService">
      <!-- Charts (SIN10016-17) -->
      <div>
        <SinBackendCharts
          :backends="backends"
          :loading="loading"
        />
      </div>

      <TfoSectionCard
        :title="t('monitoring.serviceIntelligence.backends.tableTitle')"
        :subtitle="t('monitoring.serviceIntelligence.backends.tableSubtitle')"
        icon="carbon:data-base"
      >
        <TfoDataTable
          v-if="hasBackends"
          show-count
          :count-label="t('monitoring.serviceIntelligence.backends.tableCountLabel')"
          searchable
          :search-placeholder="t('monitoring.serviceIntelligence.backends.searchPlaceholder')"
          exportable
          :export-filename="getExportFilename('service-backends')"
          :columns="columns"
          :data="backends"
          :loading="loading"
          :row-key="rowKey"
          :scroll-x="1290"
          size="small"
        />
        <TfoEmptyState
          v-else
          icon="carbon:data-base"
          :title="t('monitoring.serviceIntelligence.backends.noBackends.title')"
          :description="t('monitoring.serviceIntelligence.backends.noBackends.description')"
        />
      </TfoSectionCard>
    </template>

    <!-- No service selected -->
    <TfoEmptyState
      v-else
      icon="carbon:data-base"
      :title="t('monitoring.serviceIntelligence.backends.empty.title')"
      :description="t('monitoring.serviceIntelligence.backends.empty.description')"
    />
  </div>
</template>
