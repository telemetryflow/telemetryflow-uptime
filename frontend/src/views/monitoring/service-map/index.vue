<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoFilterSection, TfoSectionCard, TfoSelect, TfoBadge, TfoInput, TfoButton, TfoSegmentedControl, createActionColumn } from "@/platform";
import type { TfoSegmentOption } from "@/platform";
import { useRoute, useRouter } from "vue-router";
import ApplicationsTable from "./components/ApplicationsTable.vue";
import ApplicationDetailPanel from "./components/ApplicationDetailPanel.vue";
import type { ApplicationRow } from "@/api/service-map";
/**
 * Service Map - Service Dependency Visualization
 * Displays service dependencies, health metrics, and interactions
 */

import { h, onMounted, onUnmounted, ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import {
  NButton,
  NButtonGroup,
  NTag,
  NSpin,
  NEmpty,
} from "naive-ui";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import type { DataTableColumns, SelectOption } from "naive-ui";
import { serviceMapApi } from "@/api/service-map";
import type {
  ServiceNode,
  ServiceDependency,
  ServiceTopology,
  ServiceStatus,
  ServiceType,
} from "@/api/service-map";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";
import { getServiceIcon, getServiceColor } from "@/utils/serviceIcons";
import { TagBadge } from "@/components/common";
import ServiceDetailPanel from "./components/ServiceDetailPanel.vue";
import ServiceNodeGraph from "./components/ServiceNodeGraph.vue";
import DependencyDetailPanel from "./components/DependencyDetailPanel.vue";
import {
  HttpStatPanels,
  HttpMapFilters,
  HttpServiceGraph,
  HttpDependencyTable,
  useHttpMapData,
} from "./http-map-components";
import { useServiceMapPolling } from "@/composables/useServiceMapPolling";

const { t } = useI18n();

// ==================== Tab (Map | Applications) — URL-synced ====================
const route = useRoute();
const router = useRouter();

type PageTab = "map" | "applications" | "http";
function resolveTab(val: unknown): PageTab {
  return val === "applications" ? "applications" : val === "http" ? "http" : "map";
}
const activeTab = ref<PageTab>(resolveTab(route.query.tab));

const tabOptions = computed<TfoSegmentOption[]>(() => [
  { value: "map", label: t("monitoring.serviceMap.tab.map"), icon: "carbon:network-4" },
  { value: "applications", label: t("monitoring.serviceMap.tab.applications"), icon: "carbon:application" },
  { value: "http", label: t("monitoring.serviceMap.tab.httpServiceMap"), icon: "carbon:api" },
]);

watch(activeTab, (val) => {
  const query = { ...route.query };
  if (val === "map") delete query.tab;
  else query.tab = val;
  router.replace({ query });
});

// Keep tab in sync with back/forward navigation.
watch(
  () => route.query.tab,
  (val) => {
    activeTab.value = resolveTab(val);
  },
);

function handleApplicationRowClick(row: ApplicationRow) {
  selectedApplication.value = row;
  showAppDetailPanel.value = true;
}

// View mode
const viewMode = ref<"grid" | "table" | "graph">("table");
const collapsedServices = ref(false);

// ==================== State ====================

const loading = ref(false);
const topology = ref<ServiceTopology | null>(null);
const services = ref<ServiceNode[]>([]);
const dependencies = ref<ServiceDependency[]>([]);
const selectedService = ref<ServiceNode | null>(null);
const showDetailPanel = ref(false);
const searchQuery = ref("");
const debouncedSearch = ref("");
// Multi-select categorical filters (empty array = all).
const filterProvider = ref<string[]>([]);
const filterRegion = ref<string[]>([]);
const filterCluster = ref<string[]>([]);
const filterServiceIdentity = ref<string[]>([]);
const filterStatus = ref<ServiceStatus[]>([]);
const filterType = ref<ServiceType[]>([]);
const filterEnvironment = ref<string[]>([]);
const filterNamespace = ref<string[]>([]);
const selectedDependency = ref<ServiceDependency | null>(null);
const showDependencyPanel = ref(false);
const selectedApplication = ref<ApplicationRow | null>(null);
const showAppDetailPanel = ref(false);

// Debounce search (300ms)
let searchTimer: ReturnType<typeof setTimeout> | null = null;
watch(searchQuery, (val) => {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { debouncedSearch.value = val; }, 300);
});

// Pagination
const page = ref(1);
const pageSize = ref(10);

// ==================== Computed ====================

const filteredServices = computed(() => {
  let result = services.value;

  if (debouncedSearch.value) {
    const q = debouncedSearch.value.toLowerCase();
    result = result.filter(
      (s: ServiceNode) =>
        s.name.toLowerCase().includes(q) ||
        s.namespace.toLowerCase().includes(q),
    );
  }

  if (filterProvider.value.length) {
    result = result.filter((s: ServiceNode) => !!s.provider && filterProvider.value.includes(s.provider));
  }

  if (filterRegion.value.length) {
    result = result.filter((s: ServiceNode) => !!s.region && filterRegion.value.includes(s.region));
  }

  if (filterCluster.value.length) {
    result = result.filter((s: ServiceNode) => !!s.cluster && filterCluster.value.includes(s.cluster));
  }

  if (filterServiceIdentity.value.length) {
    result = result.filter((s: ServiceNode) => !!s.serviceIdentity && filterServiceIdentity.value.includes(s.serviceIdentity));
  }

  if (filterStatus.value.length) {
    result = result.filter((s: ServiceNode) => filterStatus.value.includes(s.status));
  }

  if (filterType.value.length > 0) {
    result = result.filter((s: ServiceNode) => filterType.value.includes(s.type));
  }

  if (filterEnvironment.value.length) {
    result = result.filter((s: ServiceNode) => !!s.environment && filterEnvironment.value.includes(s.environment));
  }

  if (filterNamespace.value.length) {
    result = result.filter((s: ServiceNode) => filterNamespace.value.includes(s.namespace));
  }

  return result;
});

// Dependency edge filtering: only show deps where both endpoints are in filtered list
const filteredDependencies = computed(() => {
  const serviceIds = new Set(filteredServices.value.map((s: ServiceNode) => s.id));
  return dependencies.value.filter(
    (d: ServiceDependency) =>
      serviceIds.has(d.sourceServiceId) && serviceIds.has(d.targetServiceId),
  );
});

// ==================== HTTP Service Map tab ====================
const {
  searchQuery: httpSearch,
  filterStatus: httpStatus,
  filterNamespace: httpNamespace,
  statusOptions: httpStatusOptions,
  namespaceOptions: httpNamespaceOptions,
  filteredHttpServices,
  filteredHttpDependencies,
  serviceNameById: httpServiceNameById,
  httpServicesCount,
  httpDependenciesCount,
  avgHttpErrorRate,
  avgHttpP99,
} = useHttpMapData(services, dependencies);

// Paginated services
const paginatedServices = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return filteredServices.value.slice(start, end);
});

const stats = computed(() => {
  const summary = topology.value?.summary;
  if (!summary) {
    return {
      totalServices: 0,
      healthyServices: 0,
      degradedServices: 0,
      unhealthyServices: 0,
      totalDependencies: 0,
      avgLatency: 0,
      avgErrorRate: 0,
    };
  }
  return summary;
});

const providerOptions = computed<SelectOption[]>(() => {
  const set = new Set(
    services.value
      .map((s: ServiceNode) => s.provider)
      .filter((v): v is string => !!v && v.trim() !== ""),
  );
  return Array.from(set).sort().map((v: string) => ({ label: v, value: v }));
});

const regionOptions = computed<SelectOption[]>(() => {
  const set = new Set(
    services.value
      .map((s: ServiceNode) => s.region)
      .filter((v): v is string => !!v && v.trim() !== ""),
  );
  return Array.from(set).sort().map((v: string) => ({ label: v, value: v }));
});

const clusterOptions = computed<SelectOption[]>(() => {
  const set = new Set(
    services.value
      .map((s: ServiceNode) => s.cluster)
      .filter((v): v is string => !!v && v.trim() !== ""),
  );
  return Array.from(set).sort().map((v: string) => ({ label: v, value: v }));
});

const serviceIdentityOptions = computed<SelectOption[]>(() => {
  const set = new Set(
    services.value
      .map((s: ServiceNode) => s.serviceIdentity)
      .filter((v): v is string => !!v && v.trim() !== ""),
  );
  return Array.from(set).sort().map((v: string) => ({ label: v, value: v }));
});

const statusOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.serviceMap.status.healthy"), value: "healthy" },
  { label: t("monitoring.serviceMap.status.degraded"), value: "degraded" },
  { label: t("monitoring.serviceMap.status.unhealthy"), value: "unhealthy" },
  { label: t("monitoring.serviceMap.status.unknown"), value: "unknown" },
]);

const typeOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.serviceMap.type.api"), value: "api" },
  { label: t("monitoring.serviceMap.type.worker"), value: "worker" },
  { label: t("monitoring.serviceMap.type.database"), value: "database" },
  { label: t("monitoring.serviceMap.type.cache"), value: "cache" },
  { label: t("monitoring.serviceMap.type.queue"), value: "queue" },
  { label: t("monitoring.serviceMap.type.gateway"), value: "gateway" },
  { label: t("monitoring.serviceMap.type.external"), value: "external" },
  { label: t("monitoring.serviceMap.type.frontend"), value: "frontend" },
  { label: t("monitoring.serviceMap.type.storage"), value: "storage" },
]);

const environmentOptions = computed<SelectOption[]>(() => {
  const envs = new Set(services.value.map((s: ServiceNode) => s.environment));
  return Array.from(envs).map((e: string) => ({ label: e, value: e }));
});

const namespaceOptions = computed<SelectOption[]>(() => {
  const nss = new Set(services.value.map((s: ServiceNode) => s.namespace));
  return Array.from(nss).sort().map((n: string) => ({ label: n, value: n }));
});

// ==================== Stats Cards (2 Rows via Registry) ====================

const statCardsRow1 = useStatPanelsFromRegistry(
  ["SVM20001", "SVM20002", "SVM20003", "SVM20004"],
  {
    SVM20001: computed(() => stats.value.totalServices),
    SVM20002: computed(() => stats.value.healthyServices),
    SVM20003: computed(() => stats.value.degradedServices),
    SVM20004: computed(() => stats.value.unhealthyServices),
  },
  undefined,
  { sizeOverride: "default" },
);

const statCardsRow2 = useStatPanelsFromRegistry(
  ["SVM20005", "SVM20006", "SVM20007", "SVM20008"],
  {
    SVM20005: computed(() => stats.value.totalDependencies),
    SVM20006: computed(() => `${stats.value.avgErrorRate}`),
    SVM20007: computed(() => services.value.filter(s => s.status === 'healthy').length),
    SVM20008: computed(() => `${stats.value.avgLatency || 0}`),
  },
  undefined,
  { sizeOverride: "default" },
);

// ==================== Table Columns ====================

const statusTagType = (status: ServiceStatus): "success" | "warning" | "error" | "default" => {
  const map: Record<ServiceStatus, "success" | "warning" | "error" | "default"> = {
    healthy: "success",
    degraded: "warning",
    unhealthy: "error",
    unknown: "default",
  };
  return map[status] || "default";
};

const columns = computed<DataTableColumns<ServiceNode>>(() => [
  {
    title: t("monitoring.serviceMap.column.service"),
    subtitle: t("monitoring.serviceMap.columnSub.service"),
    key: "name",
    width: 200,
    sorter: "default",
    render(row: ServiceNode) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        h(TfoIcon, { icon: getServiceIcon(row.name, row.type), style: { fontSize: "16px", flexShrink: 0, color: getServiceColor(row.name, row.type) } }),
        h("div", { style: { minWidth: 0 } }, [
          h("div", { style: { fontWeight: 600, fontSize: "13px", lineHeight: "18px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.displayName || row.name),
          h("div", { style: { fontSize: "11px", color: "#94a3b8", lineHeight: "16px" } }, `${row.type} · ${row.namespace}`),
        ]),
      ]);
    },
  },
  {
    title: t("monitoring.serviceMap.statusLabel"),
    subtitle: t("monitoring.serviceMap.columnSub.status"),
    key: "status",
    width: 110,
    sorter: "default",
    render(row: ServiceNode) {
      return h(
        NTag,
        { type: statusTagType(row.status), size: "small", round: true },
        { default: () => row.status },
      );
    },
  },
  {
    title: t("monitoring.serviceMap.typeLabel"),
    subtitle: t("monitoring.serviceMap.columnSub.type"),
    key: "type",
    width: 120,
    sorter: "default",
    render(row: ServiceNode) {
      const color = getServiceColor(row.name, row.type);
      return h("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
        h(TfoIcon, { icon: getServiceIcon(row.name, row.type), style: { fontSize: "14px", color, flexShrink: 0 } }),
        h("span", { style: { fontSize: "13px" } }, row.type),
      ]);
    },
  },
  {
    title: t("monitoring.serviceMap.column.environment"),
    subtitle: t("monitoring.serviceMap.columnSub.environment"),
    key: "environment",
    width: 120,
    sorter: "default",
  },
  {
    title: t("monitoring.serviceMap.column.reqMin"),
    subtitle: t("monitoring.serviceMap.columnSub.reqMin"),
    key: "metrics.requestRate",
    width: 90,
    sorter: (a: ServiceNode, b: ServiceNode) => a.metrics.requestRate - b.metrics.requestRate,
    render(row: ServiceNode) {
      const isInfra = row.namespace === "infrastructure" || row.namespace === "platform";
      if (isInfra) return h("span", { style: { color: "#475569" } }, "—");
      const rate = row.metrics.requestRate;
      if (!rate) return h("span", { style: { color: "#475569" } }, "—");
      return h("span", `${rate}`);
    },
  },
  {
    title: t("monitoring.serviceMap.column.errorPct"),
    subtitle: t("monitoring.serviceMap.columnSub.errorPct"),
    key: "metrics.errorRate",
    width: 80,
    sorter: (a: ServiceNode, b: ServiceNode) => a.metrics.errorRate - b.metrics.errorRate,
    render(row: ServiceNode) {
      const isInfra = row.namespace === "infrastructure" || row.namespace === "platform";
      if (isInfra) return h("span", { style: { color: "#475569" } }, "—");
      const rate = row.metrics.errorRate;
      const color = rate > 5 ? "#ef4444" : rate > 1 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${rate}%`);
    },
  },
  {
    title: t("monitoring.serviceMap.column.p50"),
    subtitle: t("monitoring.serviceMap.columnSub.p50"),
    key: "metrics.p50Latency",
    width: 90,
    sorter: (a: ServiceNode, b: ServiceNode) => a.metrics.p50Latency - b.metrics.p50Latency,
    render(row: ServiceNode) {
      const v = row.metrics.p50Latency;
      if (!v) return h("span", { style: { color: "#475569" } }, "—");
      return h("span", `${v}`);
    },
  },
  {
    title: t("monitoring.serviceMap.column.p99"),
    subtitle: t("monitoring.serviceMap.columnSub.p99"),
    key: "metrics.p99Latency",
    width: 90,
    sorter: (a: ServiceNode, b: ServiceNode) => a.metrics.p99Latency - b.metrics.p99Latency,
    render(row: ServiceNode) {
      const p99 = row.metrics.p99Latency;
      if (!p99) return h("span", { style: { color: "#475569" } }, "—");
      const color = p99 > 500 ? "#ef4444" : p99 > 200 ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${p99}`);
    },
  },
  {
    title: t("monitoring.serviceMap.column.instances"),
    subtitle: t("monitoring.serviceMap.columnSub.instances"),
    key: "instances",
    width: 90,
    sorter: "default",
  },
  createActionColumn<ServiceNode>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.serviceMap.viewDetails") }],
    (key: string, row: ServiceNode) => {
      if (key === "view") handleRowClick(row);
    },
    { title: t("monitoring.serviceMap.action") },
  ),
]);

// ==================== Methods ====================

async function fetchTopology() {
  loading.value = true;
  try {
    const result = await serviceMapApi.getTopology();
    topology.value = result;
    services.value = result?.services ?? [];
    dependencies.value = result?.dependencies ?? [];
  } catch (err: any) {
    console.error("[ServiceMap] fetchTopology error:", err?.response?.data ?? err?.message ?? err);
    services.value = [];
    dependencies.value = [];
  } finally {
    loading.value = false;
  }
}

function handleDependencyClick(dep: ServiceDependency) {
  selectedDependency.value = dep;
  showDependencyPanel.value = true;
}

function handleRowClick(row: ServiceNode) {
  selectedService.value = row;
  showDetailPanel.value = true;
}

// ==================== Export ====================

const exportColumns = computed(() => [
  { key: "name", title: t("monitoring.serviceMap.column.service") },
  { key: "namespace", title: t("monitoring.serviceMap.column.namespace") },
  { key: "status", title: t("monitoring.serviceMap.statusLabel") },
  { key: "type", title: t("monitoring.serviceMap.typeLabel") },
  { key: "environment", title: t("monitoring.serviceMap.column.environment") },
  { key: "instances", title: t("monitoring.serviceMap.column.instances") },
]);

function handleExportCSV() {
  const data = filteredServices.value.map((s: ServiceNode) => ({
    name: s.displayName,
    namespace: s.namespace,
    status: s.status,
    type: s.type,
    environment: s.environment,
    requestRate: s.metrics.requestRate,
    errorRate: s.metrics.errorRate,
    p50Latency: s.metrics.p50Latency,
    p99Latency: s.metrics.p99Latency,
    instances: s.instances,
  }));
  exportToCSV(data, getExportFilename("service-map"), [
    ...exportColumns.value,
    { key: "requestRate", title: t("monitoring.serviceMap.column.reqMin") },
    { key: "errorRate", title: t("monitoring.serviceMap.column.errorPct") },
    { key: "p50Latency", title: t("monitoring.serviceMap.column.p50") },
    { key: "p99Latency", title: t("monitoring.serviceMap.column.p99") },
  ]);
}

function handleExportJSON() {
  exportToJSON(filteredServices.value, getExportFilename("service-map"));
}

// ==================== Polling ====================

const { startPolling, stopPolling } = useServiceMapPolling(fetchTopology);

// ==================== Lifecycle ====================

const appStore = useAppStore();

onMounted(() => {
  fetchTopology();
  startPolling();
});

watch(() => appStore.globalTimeRange, () => { fetchTopology(); }, { deep: true });

onUnmounted(() => {
  stopPolling();
  if (searchTimer) clearTimeout(searchTimer);
});
</script>

<template>
  <div class="k8s-page">
    <!-- Page Header — Map | Applications switcher in the header actions slot
         (top-right), consistent with the Dashboard "Grid | Table" toggle. -->
    <TfoPageHeader
      :title="t('monitoring.serviceMap.title')"
      icon="carbon:network-3"
      :subtitle="t('monitoring.serviceMap.subtitle')"
    >
      <template #actions>
        <TfoSegmentedControl
          v-model="activeTab"
          :options="tabOptions"
        />
      </template>
    </TfoPageHeader>

    <!-- ============ MAP TAB ============ -->
    <template v-if="activeTab === 'map'">
      <!-- Stats Cards (2 Rows) -->
      <div class="stats-grid-2rows">
        <div class="grid grid--stats">
          <TfoStatCard
            v-for="(config, index) in statCardsRow1"
            :key="`stat-1-${index}`"
            v-bind="config"
          />
        </div>
        <div
          class="grid grid--stats"
          style="margin-top: 16px"
        >
          <TfoStatCard
            v-for="(config, index) in statCardsRow2"
            :key="`stat-2-${index}`"
            v-bind="config"
          />
        </div>
      </div>

      <!-- Filters Section -->
      <TfoFilterSection
        :title="t('monitoring.serviceMap.filtersTitle')"
        icon="filter"
        collapsible
      >
        <template #actions>
          <TfoBadge :variant="filteredServices.length > 0 ? 'success' : 'error'">
            <span class="badge-number">{{ filteredServices.length }}</span>
            / {{ services.length }}
          </TfoBadge>
          <div class="filter-buttons">
            <TfoButton
              variant="primary"
              size="sm"
              @click="page = 1"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:checkmark" :size="14" />
              </template>
              {{ t('common.apply') }}
            </TfoButton>
            <TfoButton
              variant="secondary"
              size="sm"
              :disabled="loading"
              @click="fetchTopology"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:renew" :size="14" />
              </template>
              {{ t('common.refresh') }}
            </TfoButton>
          </div>
        </template>
        <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:search" />
              {{ t('common.search') }}
            </label>
            <TfoInput
              v-model="searchQuery"
              :placeholder="t('monitoring.serviceMap.searchServicesPlaceholder')"
              icon="carbon:search"
              class="filter-select"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:cloud" />
              {{ t('monitoring.serviceMap.providerLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterProvider"
              :options="providerOptions"
              :placeholder="t('monitoring.serviceMap.allProviders')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:location" />
              {{ t('monitoring.serviceMap.regionLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterRegion"
              :options="regionOptions"
              :placeholder="t('monitoring.serviceMap.allRegions')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:kubernetes" />
              {{ t('monitoring.serviceMap.clusterLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterCluster"
              :options="clusterOptions"
              :placeholder="t('monitoring.serviceMap.allClusters')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:fingerprint" />
              {{ t('monitoring.serviceMap.serviceIdentityLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterServiceIdentity"
              :options="serviceIdentityOptions"
              :placeholder="t('monitoring.serviceMap.allServiceIdentities')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:status-change" />
              {{ t('monitoring.serviceMap.statusLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterStatus"
              :options="statusOptions"
              :placeholder="t('monitoring.serviceMap.allStatuses')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:category" />
              {{ t('monitoring.serviceMap.typeLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterType"
              :options="typeOptions"
              :placeholder="t('monitoring.serviceMap.allTypes')"
              size="small"
              class="filter-select"
              clearable
              multiple
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:deployment-pattern" />
              {{ t('monitoring.serviceMap.environmentLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterEnvironment"
              :options="environmentOptions"
              :placeholder="t('monitoring.serviceMap.allEnvironments')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:namespace" />
              {{ t('monitoring.serviceMap.namespaceLabel') }}
            </label>
            <TfoSelect
              v-model:value="filterNamespace"
              :options="namespaceOptions"
              :placeholder="t('monitoring.serviceMap.allNamespaces')"
              size="small"
              class="filter-select"
              clearable
              multiple
            />
          </div>
        </div>
      </TfoFilterSection>

      <!-- Services Data -->
      <TfoSectionCard
        v-model:collapsed="collapsedServices"
        :title="t('monitoring.serviceMap.servicesTitle')"
        icon="carbon:application"
      >
        <template #title-extra>
          <n-tag
            :bordered="false"
            size="small"
            type="info"
          >
            {{ t('monitoring.serviceMap.servicesCount', { n: filteredServices.length }) }}
          </n-tag>
        </template>
        <template #actions>
          <div class="table-view-actions">
            <n-button-group size="small">
              <n-button
                :type="viewMode === 'grid' ? 'primary' : 'default'"
                @click="viewMode = 'grid'"
              >
                <template #icon>
                  <TfoIcon icon="carbon:grid" />
                </template>
                {{ t('common.grid') }}
              </n-button>
              <n-button
                :type="viewMode === 'table' ? 'primary' : 'default'"
                @click="viewMode = 'table'"
              >
                <template #icon>
                  <TfoIcon icon="carbon:list" />
                </template>
                {{ t('common.table') }}
              </n-button>
              <n-button
                :type="viewMode === 'graph' ? 'primary' : 'default'"
                @click="viewMode = 'graph'"
              >
                <template #icon>
                  <TfoIcon icon="carbon:network-4" />
                </template>
                {{ t('monitoring.serviceMap.graphView') }}
              </n-button>
            </n-button-group>
            <n-button-group
              v-if="viewMode !== 'table'"
              size="small"
            >
              <n-button
                secondary
                @click="handleExportCSV"
              >
                <template #icon>
                  <TfoIcon icon="carbon:download" />
                </template>
                CSV
              </n-button>
              <n-button
                secondary
                @click="handleExportJSON"
              >
                <template #icon>
                  <TfoIcon icon="carbon:code" />
                </template>
                JSON
              </n-button>
            </n-button-group>
          </div>
        </template>
        <div class="table-content">
          <n-spin :show="loading">
            <!-- Table View -->
            <!-- datatableId: SVM30001 -->
            <TfoDataTable
              v-if="viewMode === 'table'"
              :title="t('monitoring.serviceMap.servicesTitle')"
              :subtitle="t('monitoring.serviceMap.servicesSubtitle')"
              icon="carbon:application"
              show-count
              :count-label="t('monitoring.serviceMap.servicesCountLabel')"
              searchable
              :search-placeholder="t('monitoring.serviceMap.searchServicesPlaceholder')"
              exportable
              :export-filename="getExportFilename('service-map')"
              :columns="columns"
              :data="filteredServices"
              :row-key="(row: ServiceNode) => row.id"
              :scroll-x="1090"
              clickable
              size="small"
              @row-click="handleRowClick"
            />

            <!-- Grid View -->
            <div
              v-else-if="viewMode === 'grid'"
              class="grid-content"
            >
              <div class="cards-grid">
                <div
                  v-for="service in paginatedServices"
                  :key="service.id"
                  class="dashboard-card"
                  @click="handleRowClick(service)"
                >
                  <div class="card-header">
                    <div
                      class="card-icon service-icon"
                      :style="{ background: `linear-gradient(135deg, ${getServiceColor(service.name, service.type)}cc, ${getServiceColor(service.name, service.type)})` }"
                    >
                      <TfoIcon :icon="getServiceIcon(service.name, service.type)" />
                    </div>
                    <NTag
                      :type="statusTagType(service.status)"
                      size="small"
                      round
                    >
                      {{ service.status }}
                    </NTag>
                  </div>
                  <div class="card-content">
                    <h3 class="card-title">
                      {{ service.displayName }}
                    </h3>
                    <p class="card-description">
                      {{ service.namespace }} &middot; {{ service.environment }}
                    </p>
                  </div>
                  <div class="card-meta">
                    <span>{{ service.metrics.requestRate }} req/min</span>
                    <span
                      :style="{ color: service.metrics.errorRate > 5 ? '#ef4444' : service.metrics.errorRate > 1 ? '#f59e0b' : '#10b981' }"
                    >{{
                      service.metrics.errorRate }}% err</span>
                  </div>
                  <div class="card-tags">
                    <TagBadge :label="service.type" />
                    <TagBadge
                      :label="`P99: ${service.metrics.p99Latency}ms`"
                      :index="1"
                    />
                    <TagBadge
                      :label="`${service.instances} inst`"
                      :index="2"
                    />
                  </div>
                </div>
              </div>
              <div
                v-if="filteredServices.length === 0 && !loading"
                class="empty-state"
              >
                <TfoIcon
                  icon="carbon:application"
                  class="empty-icon"
                />
                <p>{{ t('monitoring.serviceMap.noServicesFound') }}</p>
              </div>
            </div>

            <!-- Graph View -->
            <div
              v-else-if="viewMode === 'graph'"
              class="graph-content"
            >
              <ServiceNodeGraph
                :services="filteredServices"
                :dependencies="filteredDependencies"
                @service-selected="handleRowClick"
                @dependency-selected="handleDependencyClick"
              />
            </div>

            <n-empty
              v-if="!loading && filteredServices.length === 0"
              :description="t('monitoring.serviceMap.noServicesFound')"
            />
          </n-spin>
        </div>
      </TfoSectionCard>
    </template>

    <!-- ============ APPLICATIONS TAB ============ -->
    <ApplicationsTable
      v-if="activeTab === 'applications'"
      @row-click="handleApplicationRowClick"
    />

    <!-- ============ HTTP SERVICE MAP TAB ============ -->
    <template v-if="activeTab === 'http'">
      <!-- Stat row FIRST (mandatory) -->
      <HttpStatPanels
        :services-count="httpServicesCount"
        :dependencies-count="httpDependenciesCount"
        :avg-error-rate="avgHttpErrorRate"
        :avg-p99="avgHttpP99"
      />

      <!-- Filters -->
      <HttpMapFilters
        v-model:search="httpSearch"
        v-model:status="httpStatus"
        v-model:namespace="httpNamespace"
        :status-options="httpStatusOptions"
        :namespace-options="httpNamespaceOptions"
        :matched-count="httpServicesCount"
        :total-count="services.length"
      />

      <!-- Node graph -->
      <HttpServiceGraph
        :services="filteredHttpServices"
        :dependencies="filteredHttpDependencies"
        @service-selected="handleRowClick"
        @dependency-selected="handleDependencyClick"
      />

      <!-- Dependency (edge) datatable -->
      <HttpDependencyTable
        :dependencies="filteredHttpDependencies"
        :service-name-by-id="httpServiceNameById"
        @dependency-selected="handleDependencyClick"
      />
    </template>

    <!-- Detail Panel -->
    <ServiceDetailPanel
      :show="showDetailPanel"
      :service="selectedService"
      :dependencies="filteredDependencies"
      @update:show="showDetailPanel = $event"
    />

    <!-- Dependency Detail Panel -->
    <DependencyDetailPanel
      :show="showDependencyPanel"
      :dependency="selectedDependency"
      :services="services"
      @update:show="showDependencyPanel = $event"
    />

    <!-- Application Detail Panel (Applications tab row drilldown) -->
    <ApplicationDetailPanel
      :show="showAppDetailPanel"
      :application="selectedApplication"
      @update:show="showAppDetailPanel = $event"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/index.scss"></style>