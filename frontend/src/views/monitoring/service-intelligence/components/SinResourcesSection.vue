<script setup lang="ts">
/**
 * SIN Resources Section — Phase 2 "Resources of a Service".
 *
 * Self-contained tab section: a service picker, a mandatory stat row
 * (SIN20009-12), the resources datatable (SIN30002), and the USE trend charts
 * (SIN10001-4). All values are REAL (from GetServiceApplicationsQuery /
 * GetServiceApplicationTrendsQuery); missing values render as "—".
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
  TfoBadge,
  TfoEmptyState,
  createActionColumn,
} from "@/platform";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { getServiceIcon, getServiceColor } from "@/utils/serviceIcons";
import { getExportFilename } from "@/utils/export";
import SinResourceUseCharts from "./SinResourceUseCharts.vue";
import type {
  ServiceNode,
  ServiceResourceRow,
  ServiceResourceTrends,
  ServiceResourceStat,
} from "@/api/service-intelligence";

const props = defineProps<{
  services: ServiceNode[];
  selectedService: ServiceNode | null;
  resources: ServiceResourceRow[];
  trends: ServiceResourceTrends;
  stat: ServiceResourceStat;
  loading: boolean;
}>();

const emit = defineEmits<{ "select-service": [service: ServiceNode | null] }>();

const { t } = useI18n();

const DASH_COLOR = "#475569";
const dash = () => h("span", { style: { color: DASH_COLOR } }, "—");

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

// ── Stat row (SIN20009-12) ──────────────────────────────────────────────────
const statCards = useStatPanelsFromRegistry(
  ["SIN20009", "SIN20010", "SIN20011", "SIN20012"],
  {
    SIN20009: computed(() => `${props.stat.podsReady}/${props.stat.podsTotal}`),
    SIN20010: computed(() =>
      props.stat.cpuUsedMilli == null ? "—" : `${props.stat.cpuUsedMilli}`,
    ),
    SIN20011: computed(() =>
      props.stat.memUsedMi == null ? "—" : `${props.stat.memUsedMi}`,
    ),
    SIN20012: computed(() => props.stat.restarts),
  },
  undefined,
  { sizeOverride: "default" },
);

// ── Formatting helpers ──────────────────────────────────────────────────────
function statusTagType(
  status: ServiceResourceRow["status"],
): "success" | "warning" | "error" | "default" {
  const map: Record<ServiceResourceRow["status"], "success" | "warning" | "error" | "default"> = {
    healthy: "success",
    degraded: "warning",
    unhealthy: "error",
    unknown: "default",
  };
  return map[status] || "default";
}

function formatBytesPerSec(v: number | null): string {
  if (v == null) return "—";
  if (v < 1024) return `${Math.round(v)} B/s`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB/s`;
  return `${(v / 1024 / 1024).toFixed(1)} MB/s`;
}

// ── Resources datatable (SIN30002) ──────────────────────────────────────────
const columns = computed<DataTableColumns<ServiceResourceRow>>(() => [
  {
    title: t("monitoring.serviceIntelligence.resources.column.name"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.name"),
    key: "name",
    width: 220,
    sorter: "default",
    render(row) {
      return h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: "8px" } },
        [
          h(TfoIcon, {
            icon: getServiceIcon(row.name, row.type),
            style: { fontSize: "16px", flexShrink: 0, color: getServiceColor(row.name, row.type) },
          }),
          h("div", { style: { minWidth: 0 } }, [
            h(
              "div",
              { style: { fontWeight: 600, fontSize: "13px", lineHeight: "18px" } },
              row.name,
            ),
            h(
              "div",
              { style: { fontSize: "11px", color: "#94a3b8", lineHeight: "16px" } },
              `${row.type} · ${row.namespace}`,
            ),
          ]),
        ],
      );
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.namespace"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.namespace"),
    key: "namespace",
    width: 150,
    sorter: "default",
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.node"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.node"),
    key: "node",
    width: 160,
    render(row) {
      return row.node ? h("span", row.node) : dash();
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.ready"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.ready"),
    key: "ready",
    width: 100,
    sorter: (a, b) => a.instances.ready - b.instances.ready,
    render(row) {
      return h("span", `${row.instances.ready}/${row.instances.total}`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.cpu"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.cpu"),
    key: "cpu",
    width: 110,
    sorter: (a, b) => (a.cpu.usageMilli ?? -1) - (b.cpu.usageMilli ?? -1),
    render(row) {
      return row.cpu.usageMilli == null ? dash() : h("span", `${row.cpu.usageMilli} m`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.memory"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.memory"),
    key: "memory",
    width: 120,
    sorter: (a, b) => (a.memory.usageMi ?? -1) - (b.memory.usageMi ?? -1),
    render(row) {
      return row.memory.usageMi == null ? dash() : h("span", `${row.memory.usageMi} Mi`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.disk"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.disk"),
    key: "disk",
    width: 110,
    sorter: (a, b) => (a.disk.usedMi ?? -1) - (b.disk.usedMi ?? -1),
    render(row) {
      return row.disk.usedMi == null ? dash() : h("span", `${row.disk.usedMi} Mi`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.network"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.network"),
    key: "network",
    width: 120,
    sorter: (a, b) => (a.network.ioBytesPerSec ?? -1) - (b.network.ioBytesPerSec ?? -1),
    render(row) {
      return row.network.ioBytesPerSec == null
        ? dash()
        : h("span", formatBytesPerSec(row.network.ioBytesPerSec));
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.restarts"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.restarts"),
    key: "restarts",
    width: 100,
    sorter: (a, b) => a.restarts - b.restarts,
    render(row) {
      const color = row.restarts > 0 ? "#f59e0b" : DASH_COLOR;
      return h("span", { style: { color, fontWeight: 600 } }, `${row.restarts}`);
    },
  },
  {
    title: t("monitoring.serviceIntelligence.resources.column.status"),
    subtitle: t("monitoring.serviceIntelligence.resources.columnSub.status"),
    key: "status",
    width: 110,
    sorter: "default",
    render(row) {
      return h(
        TfoBadge,
        { variant: statusTagType(row.status) },
        { default: () => row.status },
      );
    },
  },
  createActionColumn<ServiceResourceRow>(
    [
      {
        key: "inspect",
        icon: "carbon:magnify",
        label: t("monitoring.serviceIntelligence.resources.inspect"),
      },
    ],
    () => {
      /* inspect placeholder — detail drilldown lands in a later phase */
    },
    { title: t("monitoring.serviceIntelligence.action") },
  ),
]);
</script>

<template>
  <div class="grid">
    <!-- Mandatory stat row FIRST -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(config, index) in statCards"
        :key="`sin-res-stat-${index}`"
        v-bind="config"
      />
    </div>

    <!-- Service filter -->
    <TfoFilterPanel
      :title="t('monitoring.serviceIntelligence.resources.pickerTitle')"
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
            {{ t('monitoring.serviceIntelligence.resources.pickerTitle') }}
          </label>
          <TfoSelect
            v-model:value="pendingId"
            :options="serviceSelectOptions"
            filterable
            clearable
            size="small"
            class="filter-select"
            :placeholder="t('monitoring.serviceIntelligence.resources.pickerPlaceholder')"
          />
        </div>
      </div>
    </TfoFilterPanel>

    <template v-if="selectedService">
      <!-- Charts FIRST (mandatory order: stat → filter → charts → datatable) -->
      <SinResourceUseCharts
        :trends="trends"
        :loading="loading"
      />

      <!-- Resources datatable grouped in ONE TfoSectionCard -->
      <TfoSectionCard
        :title="t('monitoring.serviceIntelligence.resources.tableTitle')"
        icon="carbon:container-services"
      >
        <TfoDataTable
          :title="t('monitoring.serviceIntelligence.resources.tableTitle')"
          :subtitle="t('monitoring.serviceIntelligence.resources.tableSubtitle')"
          icon="carbon:container-services"
          show-count
          :count-label="t('monitoring.serviceIntelligence.resources.tableCountLabel')"
          searchable
          :search-placeholder="t('monitoring.serviceIntelligence.resources.searchPlaceholder')"
          exportable
          :export-filename="getExportFilename('service-resources')"
          :columns="columns"
          :data="resources"
          :loading="loading"
          :row-key="(row: ServiceResourceRow) => row.id"
          :scroll-x="1390"
          size="small"
        />
      </TfoSectionCard>
    </template>

    <TfoEmptyState
      v-else
      icon="carbon:container-services"
      :title="t('monitoring.serviceIntelligence.resources.empty.title')"
      :description="t('monitoring.serviceIntelligence.resources.empty.description')"
    />
  </div>
</template>
