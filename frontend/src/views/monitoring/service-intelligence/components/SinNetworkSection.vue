<script setup lang="ts">
/**
 * SIN Network Section — Phase 5 "Network correlation".
 *
 * Self-contained tab section: a mandatory stat row (SIN20021-24), a service
 * picker, the namespace-scoped Network Monitoring subgraph (reusing
 * ServiceNodeGraph wrapped in a TfoSectionCard) and a network-flows datatable
 * (SIN30005). A service maps to network data by NAMESPACE only; every value is
 * REAL (topology namespace resolve + NWM network map). When the service has no
 * namespace or no NWM nodes an honest empty state is rendered — no fabricated
 * flows.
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
import ServiceNodeGraph from "@/views/monitoring/service-map/components/ServiceNodeGraph.vue";
import type {
  ServiceNode,
  ServiceNetworkGraph,
  ServiceNetworkFlow,
  ServiceNetworkStat,
} from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  selectedService: ServiceNode | null;
  graph: ServiceNetworkGraph;
  flows: ServiceNetworkFlow[];
  stat: ServiceNetworkStat;
  loading: boolean;
}>();

const emit = defineEmits<{ "select-service": [service: ServiceNode | null] }>();

const { t } = useI18n();

// ── Stat row (SIN20021-24) ────────────────────────────────────────────────────
const statCards = useStatPanelsFromRegistry(
  ["SIN20021", "SIN20022", "SIN20023", "SIN20024"],
  {
    SIN20021: computed(() => props.stat.connectedNodes),
    SIN20022: computed<number | string>(() =>
      props.stat.ingressBytesPerSec ?? "—",
    ),
    SIN20023: computed<number | string>(() =>
      props.stat.egressBytesPerSec ?? "—",
    ),
    SIN20024: computed(() => props.stat.activeFlows),
  },
  undefined,
  { sizeOverride: "default" },
);

// ── Service filter panel (namespace + environment + service) ──────────────────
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

const hasGraph = computed(() => props.graph.nodes.length > 0);

// ── Cell formatters (null → "—", never fabricated) ────────────────────────────
function fmtBandwidth(v: number | null): string {
  if (v === null || v === undefined) return "—";
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)} MB/s`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(2)} KB/s`;
  return `${v.toFixed(0)} B/s`;
}
function fmtLatency(v: number | null): string {
  return v === null || v === undefined ? "—" : `${v.toFixed(1)} ms`;
}
function fmtPacketLoss(v: number | null): string {
  return v === null || v === undefined ? "—" : `${v.toFixed(2)} %`;
}

function statusType(status: string): "error" | "warning" | "success" | "default" {
  const s = status.toLowerCase();
  if (s === "healthy" || s === "active" || s === "up") return "success";
  if (s === "degraded" || s === "warning") return "warning";
  if (s === "unhealthy" || s === "down" || s === "error") return "error";
  return "default";
}

// ── Network flows datatable (SIN30005) ────────────────────────────────────────
const columns = computed<DataTableColumns<ServiceNetworkFlow>>(() => [
  {
    title: t("monitoring.serviceIntelligence.network.column.source"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.source"),
    key: "source",
    width: 200,
    sorter: (a, b) => a.source.localeCompare(b.source),
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.target"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.target"),
    key: "target",
    width: 200,
    sorter: (a, b) => a.target.localeCompare(b.target),
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.protocol"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.protocol"),
    key: "protocol",
    width: 120,
    render(row) {
      if (!row.protocol) return h("span", { style: { color: "#475569" } }, "—");
      return h(
        TfoBadge,
        { variant: "info" },
        { default: () => row.protocol },
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.type"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.type"),
    key: "type",
    width: 120,
    ellipsis: { tooltip: true },
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.bandwidth"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.bandwidth"),
    key: "bandwidth",
    width: 130,
    sorter: (a, b) => (a.bandwidth ?? -1) - (b.bandwidth ?? -1),
    render: (row) => fmtBandwidth(row.bandwidth),
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.latency"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.latency"),
    key: "latency",
    width: 110,
    sorter: (a, b) => (a.latency ?? -1) - (b.latency ?? -1),
    render: (row) => fmtLatency(row.latency),
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.packetLoss"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.packetLoss"),
    key: "packetLoss",
    width: 120,
    sorter: (a, b) => (a.packetLoss ?? -1) - (b.packetLoss ?? -1),
    render: (row) => fmtPacketLoss(row.packetLoss),
  },
  {
    title: t("monitoring.serviceIntelligence.network.column.status"),
    subtitle: t("monitoring.serviceIntelligence.network.columnSub.status"),
    key: "status",
    width: 110,
    render(row) {
      return h(
        TfoBadge,
        { variant: statusType(row.status) },
        { default: () => row.status || t("common.unknown") },
      );
    },
  },
  createActionColumn<ServiceNetworkFlow>(
    [
      {
        key: "view",
        icon: "magnify",
        label: t("monitoring.serviceIntelligence.network.action.inspect"),
      },
    ],
    () => {},
  ),
]);

const flowRowKey = (row: ServiceNetworkFlow) => row.id;
</script>

<template>
  <div class="k8s-page">
    <!-- Mandatory stat row FIRST -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(config, index) in statCards"
        :key="`sin-network-stat-${index}`"
        v-bind="config"
      />
    </div>

    <!-- Service filter panel -->
    <TfoFilterPanel
      :title="t('monitoring.serviceIntelligence.network.pickerTitle')"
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
            <TfoIcon icon="carbon:container-services" />
            {{ t('monitoring.serviceIntelligence.network.pickerTitle') }}
          </label>
          <TfoSelect
            v-model:value="pendingId"
            :options="serviceSelectOptions"
            filterable
            clearable
            :placeholder="t('monitoring.serviceIntelligence.network.pickerPlaceholder')"
            size="small"
            class="filter-select"
          />
        </div>
      </div>
    </TfoFilterPanel>

    <template v-if="selectedService">
      <!-- Namespace-scoped network subgraph -->
      <TfoSectionCard
        :title="t('monitoring.serviceIntelligence.network.graphTitle')"
        icon="carbon:network-4"
      >
        <template #actions>
          <TfoIcon
            icon="carbon:chart-relationship"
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
          icon="carbon:network-4"
          :title="t('monitoring.serviceIntelligence.network.noGraph.title')"
          :description="t('monitoring.serviceIntelligence.network.noGraph.description')"
        />
      </TfoSectionCard>

      <!-- Network flows -->
      <TfoSectionCard
        :title="t('monitoring.serviceIntelligence.network.flowsTitle')"
        icon="carbon:flow"
      >
        <TfoDataTable
          v-if="flows.length > 0"
          :title="t('monitoring.serviceIntelligence.network.tableTitle')"
          :subtitle="t('monitoring.serviceIntelligence.network.tableSubtitle')"
          icon="carbon:flow"
          show-count
          :count-label="t('monitoring.serviceIntelligence.network.tableCountLabel')"
          searchable
          :search-placeholder="t('monitoring.serviceIntelligence.network.searchPlaceholder')"
          exportable
          :export-filename="getExportFilename('service-network-flows')"
          :columns="columns"
          :data="flows"
          :loading="loading"
          :row-key="flowRowKey"
          :scroll-x="1200"
          size="small"
        />
        <TfoEmptyState
          v-else
          icon="carbon:flow"
          :title="t('monitoring.serviceIntelligence.network.noFlows.title')"
          :description="t('monitoring.serviceIntelligence.network.noFlows.description')"
        />
      </TfoSectionCard>
    </template>

    <!-- No service selected -->
    <TfoEmptyState
      v-else
      icon="carbon:network-4"
      :title="t('monitoring.serviceIntelligence.network.empty.title')"
      :description="t('monitoring.serviceIntelligence.network.empty.description')"
    />
  </div>
</template>
