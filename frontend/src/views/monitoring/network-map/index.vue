<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoFilterSection, TfoSectionCard, TfoSelect, TfoBadge, createActionColumn } from "@/platform";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
/**
 * Network Map — Datadog-style 5-tab layout
 * Tabs: Overview | Analytics | Map | DNS | Network Path
 */

import { h, onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  NButton,
  NButtonGroup,
  NTabs,
  NTabPane,
  NTag,
  NInput,
  NSpin,
  NEmpty,
  NSwitch,
} from 'naive-ui';
import { useStatPanelsFromRegistry } from '@/composables/useStatPanelsFromRegistry';
import {} from '@/components/charts';
import type { DataTableColumns, SelectOption } from 'naive-ui';
import { networkMapApi } from '@/api/network-map';
import type { NetworkNode, NetworkConnection, NetworkTopology, NodeStatus, NodeType } from '@/api/network-map';
import { exportToCSV, exportToJSON, getExportFilename } from '@/utils/export';
import { TagBadge } from '@/components/common';
import NodeDetailPanel from './components/NodeDetailPanel.vue';
import NetworkNodeGraph from './components/NetworkNodeGraph.vue';
import NetworkAnalytics from './components/NetworkAnalytics.vue';
import NetworkPathView from './components/NetworkPathView.vue';
import NetworkDNS from './components/NetworkDNS.vue';

const { t } = useI18n();

// ── Tabs ──────────────────────────────────────────────────────────────────
type TabId = 'overview' | 'analytics' | 'map' | 'k8s' | 'dns' | 'network-path';
const activeTab = ref<TabId>('map');

// ── Map tab state ─────────────────────────────────────────────────────────
const mapViewDimension = ref('service');
const mapMetric = ref('volumeSent');
const mapFilterNodes = ref('');
const mapHighlightTop = ref(true);
const mapViewOptions = computed<SelectOption[]>(() => [
  { label: t('monitoring.networkMap.view.service'), value: 'service' },
  { label: t('monitoring.networkMap.view.container'), value: 'container' },
  { label: t('monitoring.networkMap.view.host'), value: 'host' },
  { label: t('monitoring.networkMap.view.region'), value: 'region' },
  { label: t('monitoring.networkMap.view.availabilityZone'), value: 'availability-zone' },
  { label: t('monitoring.networkMap.view.pod'), value: 'pod' },
]);
const mapMetricOptions = computed<SelectOption[]>(() => [
  { label: t('monitoring.networkMap.metric.volumeSent'), value: 'volumeSent' },
  { label: t('monitoring.networkMap.metric.volumeReceived'), value: 'volumeReceived' },
  { label: t('monitoring.networkMap.metric.latency'), value: 'latency' },
  { label: t('monitoring.networkMap.metric.packetLoss'), value: 'packetLoss' },
  { label: t('monitoring.networkMap.metric.connections'), value: 'connections' },
]);
const mapViewLabel = computed(() => mapViewOptions.value.find((o) => o.value === mapViewDimension.value)?.label ?? t('monitoring.networkMap.view.service'));
const mapMetricLabel = computed(() => mapMetricOptions.value.find((o) => o.value === mapMetric.value)?.label ?? t('monitoring.networkMap.metric.volumeSent'));

// ── K8S tab state ─────────────────────────────────────────────────────────
const k8sDataSource = ref<'infra' | 'k8s'>('k8s');
const k8sFilter = ref<string[]>([]);
const k8sSearchQuery = ref('');
const k8sFilterOptions = computed<SelectOption[]>(() => [
  { label: t('monitoring.networkMap.k8sFilter.pods'), value: 'pod' },
  { label: t('monitoring.networkMap.k8sFilter.services'), value: 'service' },
  { label: t('monitoring.networkMap.k8sFilter.ingresses'), value: 'ingress' },
  { label: t('monitoring.networkMap.k8sFilter.nodes'), value: 'server' },
  { label: t('monitoring.networkMap.k8sFilter.deployments'), value: 'deployment' },
]);

const k8sFilteredNodes = computed(() => {
  let filtered = k8sDataSource.value === 'k8s'
    ? nodes.value.filter(
        (n: NetworkNode) => n.metadata?.source === 'kubernetes' || (n as any).kubernetesResourceType,
      )
    : nodes.value;
  if (k8sFilter.value.length) {
    filtered = filtered.filter((n: NetworkNode) => k8sFilter.value.includes(n.type));
  }
  if (k8sSearchQuery.value) {
    const q = k8sSearchQuery.value.toLowerCase();
    filtered = filtered.filter((n: NetworkNode) =>
      n.name.toLowerCase().includes(q) ||
      (n.namespace || '').toLowerCase().includes(q) ||
      (n.ipAddress || '').includes(q),
    );
  }
  return filtered;
});

const k8sFilteredConnections = computed(() => {
  const nodeIds = new Set(k8sFilteredNodes.value.map((n: NetworkNode) => n.id));
  return connections.value.filter(
    (c: NetworkConnection) => nodeIds.has(c.sourceNodeId) || nodeIds.has(c.targetNodeId),
  );
});

const k8sSummary = computed(() => {
  const all = nodes.value.filter(
    (n: NetworkNode) => n.metadata?.source === 'kubernetes' || (n as any).kubernetesResourceType,
  );
  return {
    pods: all.filter((n: NetworkNode) => n.type === 'pod').length,
    services: all.filter((n: NetworkNode) => n.type === 'service').length,
    ingresses: all.filter((n: NetworkNode) => n.type === 'ingress').length,
    nodes: all.filter((n: NetworkNode) => n.type === 'server' && n.metadata?.source === 'kubernetes').length,
  };
});

// ── Overview / nodes state ────────────────────────────────────────────────
const loading = ref(false);
const topology = ref<NetworkTopology | null>(null);
const nodes = ref<NetworkNode[]>([]);
const connections = ref<NetworkConnection[]>([]);
const selectedNode = ref<NetworkNode | null>(null);
const showDetailPanel = ref(false);
const searchQuery = ref('');
const filterRegion = ref<string[]>([]);
const filterStatus = ref<NodeStatus[]>([]);
const filterType = ref<NodeType[]>([]);
const viewMode = ref<'grid' | 'table' | 'graph'>('table');
const page = ref(1);
const pageSize = ref(10);

// ── Section collapse state ─────────────────────────────────────────────────
const collapsedNodes = ref(false);
const collapsedTopology = ref(false);
const collapsedK8sSource = ref(false);

// ── Computed ──────────────────────────────────────────────────────────────
const filteredNodes = computed(() => {
  let result = nodes.value;
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    result = result.filter(
      (n) => n.name.toLowerCase().includes(q) || n.hostname.toLowerCase().includes(q) || n.ipAddress.includes(q),
    );
  }
  if (filterRegion.value.length) result = result.filter((n) => filterRegion.value.includes(n.region));
  if (filterStatus.value.length) result = result.filter((n) => filterStatus.value.includes(n.status));
  if (filterType.value.length > 0) result = result.filter((n) => filterType.value.includes(n.type));
  return result;
});

// Topology tab: the "filter nodes" input scopes BOTH the graph nodes and the
// connections drawn between them (previously the input was wired to v-model
// but nothing consumed it — typing had zero effect).
const topologyNodes = computed(() => {
  const q = mapFilterNodes.value.toLowerCase().trim();
  if (!q) return filteredNodes.value;
  return filteredNodes.value.filter(
    (n) =>
      n.name.toLowerCase().includes(q) ||
      n.hostname.toLowerCase().includes(q) ||
      n.ipAddress.includes(q),
  );
});

const topologyConnections = computed(() => {
  const visible = new Set(topologyNodes.value.map((n) => n.id));
  return connections.value.filter(
    (c) => visible.has(c.sourceNodeId) && visible.has(c.targetNodeId),
  );
});

const paginatedNodes = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filteredNodes.value.slice(start, start + pageSize.value);
});

const stats = computed(() => topology.value?.summary ?? {
  totalNodes: 0, healthyNodes: 0, degradedNodes: 0, downNodes: 0,
  totalConnections: 0, activeConnections: 0, avgLatency: 0, avgPacketLoss: 0,
});

const regionOptions = computed<SelectOption[]>(() => {
  const regions = new Set(nodes.value.map((n) => n.region));
  return Array.from(regions).map((r) => ({ label: r, value: r }));
});

const statusOptions = computed<SelectOption[]>(() => [
  { label: t('monitoring.networkMap.status.healthy'), value: 'healthy' }, { label: t('monitoring.networkMap.status.degraded'), value: 'degraded' },
  { label: t('monitoring.networkMap.status.down'), value: 'down' }, { label: t('monitoring.networkMap.status.maintenance'), value: 'maintenance' },
  { label: t('monitoring.networkMap.status.unknown'), value: 'unknown' },
]);

const typeOptions = computed<SelectOption[]>(() => [
  { label: t('monitoring.networkMap.type.server'), value: 'server' }, { label: t('monitoring.networkMap.type.container'), value: 'container' },
  { label: t('monitoring.networkMap.type.pod'), value: 'pod' }, { label: t('monitoring.networkMap.type.vm'), value: 'vm' },
  { label: t('monitoring.networkMap.type.router'), value: 'router' }, { label: t('monitoring.networkMap.type.switch'), value: 'switch' },
  { label: t('monitoring.networkMap.type.firewall'), value: 'firewall' }, { label: t('monitoring.networkMap.type.loadBalancer'), value: 'load_balancer' },
  { label: t('monitoring.networkMap.type.database'), value: 'database' }, { label: t('monitoring.networkMap.type.cache'), value: 'cache' },
  { label: t('monitoring.networkMap.type.cdn'), value: 'cdn' }, { label: t('monitoring.networkMap.type.dns'), value: 'dns' },
  { label: t('monitoring.networkMap.type.gateway'), value: 'gateway' }, { label: t('monitoring.networkMap.type.external'), value: 'external' },
]);

// ── Stat panels ───────────────────────────────────────────────────────────
const statCardsRow1 = useStatPanelsFromRegistry(
  ['NWM20001', 'NWM20002', 'NWM20003', 'NWM20004'],
  {
    NWM20001: computed(() => stats.value.totalNodes),
    NWM20002: computed(() => stats.value.healthyNodes),
    NWM20003: computed(() => stats.value.degradedNodes),
    NWM20004: computed(() => stats.value.downNodes),
  },
  undefined,
  { sizeOverride: 'default' },
);

const statCardsRow2 = useStatPanelsFromRegistry(
  ['NWM20005', 'NWM20006', 'NWM20007', 'NWM20008'],
  {
    NWM20005: computed(() => stats.value.totalConnections),
    NWM20006: computed(() => `${stats.value.avgLatency}`),
    NWM20007: computed(() => nodes.value.filter((n) => n.status === 'healthy').length),
    NWM20008: computed(() => nodes.value.filter((n) => n.status === 'maintenance').length),
  },
  undefined,
  { sizeOverride: 'default' },
);

// ── Table columns ─────────────────────────────────────────────────────────
const statusTagType = (status: NodeStatus): 'success' | 'warning' | 'error' | 'info' | 'default' => {
  const map: Record<NodeStatus, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    healthy: 'success', degraded: 'warning', down: 'error', maintenance: 'info', unknown: 'default',
  };
  return map[status] || 'default';
};

const columns = computed<DataTableColumns<NetworkNode>>(() => [
  {
    title: t('monitoring.networkMap.column.name'), subtitle: t('monitoring.networkMap.columnSub.name'), key: 'name', width: 180, sorter: 'default',
    render: (row) => h('div', { class: 'node-name-cell' }, [
      h(TfoIcon, { icon: 'carbon:network-4', class: 'node-icon' }),
      h('span', row.name),
    ]),
  },
  {
    title: t('monitoring.networkMap.column.status'), subtitle: t('monitoring.networkMap.columnSub.status'), key: 'status', width: 110, sorter: 'default',
    render: (row) => h(NTag, { type: statusTagType(row.status), size: 'small', round: true }, () => row.status),
  },
  { title: t('monitoring.networkMap.column.type'), subtitle: t('monitoring.networkMap.columnSub.type'), key: 'type', width: 120, sorter: 'default' },
  {
    title: t('monitoring.networkMap.column.source'), subtitle: t('monitoring.networkMap.columnSub.source'), key: 'discoveredFrom', width: 120,
    render: (row) => {
      const src = row.discoveredFrom ?? 'unknown';
      const map: Record<string, { icon: string; color: string }> = {
        'otel-traces': { icon: 'carbon:chart-line', color: '#6366f1' },
        'snmp': { icon: 'carbon:network-enterprise', color: '#f59e0b' },
        'snmp-arp': { icon: 'carbon:network-4', color: '#f97316' },
        'ebpf': { icon: 'carbon:chip', color: '#06b6d4' },
        'seed': { icon: 'carbon:database', color: '#64748b' },
      };
      const cfg = map[src] ?? { icon: 'carbon:unknown', color: '#94a3b8' };
      return h(NTag, { size: 'small', round: true, style: { background: cfg.color + '22', color: cfg.color, border: `1px solid ${cfg.color}44` } }, {
        icon: () => h(TfoIcon, { icon: cfg.icon, style: { fontSize: '12px' } }),
        default: () => src,
      });
    },
  },
  { title: t('monitoring.networkMap.column.ipAddress'), subtitle: t('monitoring.networkMap.columnSub.ipAddress'), key: 'ipAddress', width: 130, sorter: 'default' },
  { title: t('monitoring.networkMap.column.region'), subtitle: t('monitoring.networkMap.columnSub.region'), key: 'region', width: 150, sorter: 'default' },
  {
    title: t('monitoring.networkMap.column.cpuPct'), subtitle: t('monitoring.networkMap.columnSub.cpuPct'), key: 'metrics.cpuUsage', width: 80,
    sorter: (a, b) => (a.metrics?.cpuUsage ?? 0) - (b.metrics?.cpuUsage ?? 0),
    render: (row) => {
      const c = row.metrics?.cpuUsage ?? 0;
      return h('span', { style: { color: c > 80 ? '#ef4444' : c > 60 ? '#f59e0b' : '#10b981', fontWeight: 600 } }, `${c}%`);
    },
  },
  {
    title: t('monitoring.networkMap.column.memoryPct'), subtitle: t('monitoring.networkMap.columnSub.memoryPct'), key: 'metrics.memoryUsage', width: 90,
    sorter: (a, b) => (a.metrics?.memoryUsage ?? 0) - (b.metrics?.memoryUsage ?? 0),
    render: (row) => {
      const m = row.metrics?.memoryUsage ?? 0;
      return h('span', { style: { color: m > 80 ? '#ef4444' : m > 60 ? '#f59e0b' : '#10b981', fontWeight: 600 } }, `${m}%`);
    },
  },
  {
    title: t('monitoring.networkMap.column.latency'), subtitle: t('monitoring.networkMap.columnSub.latency'), key: 'metrics.latency', width: 90,
    sorter: (a, b) => (a.metrics?.latency ?? 0) - (b.metrics?.latency ?? 0),
    render: (row) => h('span', `${row.metrics?.latency ?? 0}ms`),
  },
  { title: t('monitoring.networkMap.column.connections'), subtitle: t('monitoring.networkMap.columnSub.connections'), key: 'metrics.connections', width: 100, align: 'center', sorter: (a, b) => (a.metrics?.connections ?? 0) - (b.metrics?.connections ?? 0) },
  // Standard right-pinned Action column (opaque bg, fixed:right) via the global
  // builder instead of a hand-rolled h(TfoTableActions).
  createActionColumn<NetworkNode>(
    [{ key: 'view', icon: 'carbon:magnify', label: t('monitoring.networkMap.action.view') }],
    (key, row) => {
      if (key === 'view') handleRowClick(row);
    },
    { title: t('monitoring.networkMap.column.action') },
  ),
]);

// ── Methods ───────────────────────────────────────────────────────────────
async function fetchTopology() {
  loading.value = true;
  try {
    const result = await networkMapApi.getTopology();
    topology.value = result;
    nodes.value = result?.nodes ?? [];
    connections.value = result?.connections ?? [];
  } catch (err: any) {
    console.error('[NetworkMap] fetchTopology error:', err?.message ?? err);
    nodes.value = [];
    connections.value = [];
  } finally {
    loading.value = false;
  }
}

function handleResetFilters() {
  searchQuery.value = '';
  filterRegion.value = [];
  filterStatus.value = [];
  filterType.value = [];
}

function handleRowClick(row: NetworkNode) {
  selectedNode.value = row;
  showDetailPanel.value = true;
}

function handleExportCSV() {
  const data = filteredNodes.value.map((n) => ({
    name: n.name, hostname: n.hostname, status: n.status, type: n.type,
    ipAddress: n.ipAddress, region: n.region,
    cpuUsage: n.metrics?.cpuUsage ?? 0, memoryUsage: n.metrics?.memoryUsage ?? 0,
    latency: n.metrics?.latency ?? 0, connections: n.metrics?.connections ?? 0,
  }));
  exportToCSV(data, getExportFilename('network-map'), [
    { key: 'name', title: 'Name' }, { key: 'hostname', title: 'Hostname' },
    { key: 'status', title: 'Status' }, { key: 'type', title: 'Type' },
    { key: 'ipAddress', title: 'IP Address' }, { key: 'region', title: 'Region' },
    { key: 'cpuUsage', title: 'CPU %' }, { key: 'memoryUsage', title: 'Memory %' },
    { key: 'latency', title: 'Latency (ms)' }, { key: 'connections', title: 'Connections' },
  ]);
}

function handleExportJSON() {
  exportToJSON(filteredNodes.value, getExportFilename('network-map'));
}

const appStore = useAppStore();

let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(fetchTopology, appStore.refreshInterval);
  }
}

onMounted(() => { fetchTopology(); startRefreshTimer(); });

watch(() => appStore.globalTimeRange, () => { fetchTopology(); }, { deep: true });
watch(() => appStore.refreshInterval, () => startRefreshTimer());

onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
</script>

<template>
  <div class="nwm-page">
    <!-- ─── Page Header ─────────────────────────────────────────────────── -->
    <TfoPageHeader
      :title="t('monitoring.networkMap.title')"
      icon="carbon:network-3"
      :subtitle="t('monitoring.networkMap.subtitle')"
    >
      <template #actions>
        <n-button
          :loading="loading"
          @click="fetchTopology"
        >
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>
          {{ t('common.refresh') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- ─── Stat Panels (always first, above tabs) ──────────────────────── -->
    <div class="stats-grid-2rows">
      <div class="grid grid--stats">
        <TfoStatCard
          v-for="(config, i) in statCardsRow1"
          :key="`s1-${i}`"
          v-bind="config"
        />
      </div>
      <div
        class="grid grid--stats"
        style="margin-top: 16px"
      >
        <TfoStatCard
          v-for="(config, i) in statCardsRow2"
          :key="`s2-${i}`"
          v-bind="config"
        />
      </div>
    </div>

    <!-- ─── Tabs ────────────────────────────────────────────────────────── -->
    <NTabs
      v-model:value="activeTab"
      type="segment"
      animated
      class="main-tabs"
    >
      <!-- NODES ─────────────────────────────────────────────────────────── -->
      <NTabPane name="overview">
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:bare-metal-server"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.nodes') }}</span>
          </div>
        </template>
        <div class="nwm-content">
          <!-- Filters -->
          <TfoFilterSection :title="t('monitoring.networkMap.filters')" icon="filter">
            <template #actions>
              <TfoBadge :variant="filteredNodes.length > 0 ? 'success' : 'error'">
                <span class="badge-number">{{ filteredNodes.length }}</span>
                / {{ nodes.length }}
              </TfoBadge>
              <div class="filter-buttons">
                <n-button type="primary" size="small" @click="page = 1">
                  <template #icon><TfoIcon icon="carbon:checkmark" /></template>
                  {{ t('common.apply') }}
                </n-button>
                <n-button ghost size="small" class="filter-btn-ghost" :loading="loading" @click="fetchTopology">
                  <template #icon><TfoIcon icon="carbon:renew" /></template>
                  {{ t('common.refresh') }}
                </n-button>
              </div>
            </template>
            <div class="filters-content">
              <div class="filter-row filter-row-5">
                <div class="filter-item">
                  <label class="filter-label">
                    <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
                  </label>
                  <n-input
                    v-model:value="searchQuery"
                    :placeholder="t('monitoring.networkMap.searchNodesPlaceholder')"
                    size="small"
                    clearable
                  />
                </div>
                <div class="filter-item">
                  <label class="filter-label">
                    <TfoIcon icon="carbon:location" /> {{ t('monitoring.networkMap.column.region') }}
                  </label>
                  <TfoSelect
                    v-model:value="filterRegion"
                    :options="regionOptions"
                    :placeholder="t('monitoring.networkMap.allRegions')"
                    size="small"
                    clearable
                    multiple
                  />
                </div>
                <div class="filter-item">
                  <label class="filter-label">
                    <TfoIcon icon="carbon:status-change" /> {{ t('monitoring.networkMap.column.status') }}
                  </label>
                  <TfoSelect
                    v-model:value="filterStatus"
                    :options="statusOptions"
                    :placeholder="t('monitoring.networkMap.allStatuses')"
                    size="small"
                    clearable
                    multiple
                  />
                </div>
                <div class="filter-item">
                  <label class="filter-label">
                    <TfoIcon icon="carbon:category" /> {{ t('monitoring.networkMap.column.type') }}
                  </label>
                  <TfoSelect
                    v-model:value="filterType"
                    :options="typeOptions"
                    :placeholder="t('monitoring.networkMap.allTypes')"
                    size="small"
                    clearable
                    multiple
                    max-tag-count="responsive"
                  />
                </div>
                <div class="filter-item filter-action">
                  <label class="filter-label">&nbsp;</label>
                  <n-button
                    size="small"
                    ghost
                    @click="handleResetFilters"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:reset" />
                    </template>
                    {{ t('monitoring.networkMap.reset') }}
                  </n-button>
                </div>
              </div>
            </div>
          </TfoFilterSection>

          <!-- Nodes Table / Grid / Graph -->
          <TfoSectionCard
            :title="t('monitoring.networkMap.networkNodes')"
            icon="carbon:network-4"
            v-model:collapsed="collapsedNodes"
          >
            <template #title-extra>
              <n-tag
                :bordered="false"
                size="small"
                type="info"
              >
                <strong>{{ filteredNodes.length }}</strong>
                {{ t('monitoring.networkMap.nodesLabel') }}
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
                    </template> {{ t('common.grid') }}
                  </n-button>
                  <n-button
                    :type="viewMode === 'table' ? 'primary' : 'default'"
                    @click="viewMode = 'table'"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:list" />
                    </template> {{ t('common.table') }}
                  </n-button>
                  <n-button
                    :type="viewMode === 'graph' ? 'primary' : 'default'"
                    @click="viewMode = 'graph'"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:network-4" />
                    </template> {{ t('monitoring.networkMap.graph') }}
                  </n-button>
                </n-button-group>
                <n-button-group size="small">
                  <n-button
                    secondary
                    @click="handleExportCSV"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:download" />
                    </template> CSV
                  </n-button>
                  <n-button
                    secondary
                    @click="handleExportJSON"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:code" />
                    </template> JSON
                  </n-button>
                </n-button-group>
              </div>
            </template>
            <div class="table-content">
              <n-spin :show="loading">
                <TfoDataTable
                  v-if="viewMode === 'table'"
                  :columns="columns"
                  :data="paginatedNodes"
                  :row-key="(row: NetworkNode) => row.id"
                  :scroll-x="1270"
                  :page="page"
                  :page-size="pageSize"
                  :item-count="filteredNodes.length"
                  remote
                  clickable
                  size="small"
                  @row-click="handleRowClick"
                  @update:page="(p: number) => { page = p; }"
                  @update:page-size="(s: number) => { pageSize = s; page = 1; }"
                />
                <div
                  v-else-if="viewMode === 'grid'"
                  class="grid-content"
                >
                  <div class="cards-grid">
                    <div
                      v-for="node in paginatedNodes"
                      :key="node.id"
                      class="dashboard-card"
                      @click="handleRowClick(node)"
                    >
                      <div class="card-header">
                        <div class="card-icon node-icon-card">
                          <TfoIcon icon="carbon:network-4" />
                        </div>
                        <NTag
                          :type="statusTagType(node.status)"
                          size="small"
                          round
                        >
                          {{ node.status }}
                        </NTag>
                      </div>
                      <div class="card-content">
                        <h3 class="card-title">
                          {{ node.name }}
                        </h3>
                        <p class="card-description">
                          {{ node.ipAddress }} &middot; {{ node.region }}
                        </p>
                      </div>
                      <div class="card-meta">
                        <span
                          :style="{ color: (node.metrics?.cpuUsage ?? 0) > 80 ? '#ef4444' : (node.metrics?.cpuUsage ?? 0) > 60 ? '#f59e0b' : '#10b981' }"
                        >
                          {{ t('monitoring.networkMap.cpuValue', { n: node.metrics?.cpuUsage ?? 0 }) }}
                        </span>
                        <span
                          :style="{ color: (node.metrics?.memoryUsage ?? 0) > 80 ? '#ef4444' : (node.metrics?.memoryUsage ?? 0) > 60 ? '#f59e0b' : '#10b981' }"
                        >
                          {{ t('monitoring.networkMap.memValue', { n: node.metrics?.memoryUsage ?? 0 }) }}
                        </span>
                      </div>
                      <div class="card-tags">
                        <TagBadge :label="node.type" />
                        <TagBadge
                          :label="`${node.metrics?.latency ?? 0}ms`"
                          :index="1"
                        />
                        <TagBadge
                          :label="node.hostname"
                          :index="3"
                        />
                      </div>
                    </div>
                  </div>
                  <n-empty
                    v-if="filteredNodes.length === 0 && !loading"
                    :description="t('monitoring.networkMap.noNodes')"
                  />
                </div>
                <div
                  v-else-if="viewMode === 'graph'"
                  class="graph-content"
                >
                  <NetworkNodeGraph
                    :nodes="filteredNodes"
                    :connections="connections"
                  />
                </div>
                <n-empty
                  v-if="!loading && filteredNodes.length === 0"
                  :description="t('monitoring.networkMap.noNodes')"
                />
              </n-spin>
            </div>
          </TfoSectionCard>
        </div>
      </NTabPane>

      <!-- ANALYTICS ─────────────────────────────────────────────────────── -->
      <NTabPane
        name="analytics"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:chart-pie"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.analytics') }}</span>
          </div>
        </template>
        <NetworkAnalytics />
      </NTabPane>

      <!-- TOPOLOGY ──────────────────────────────────────────────────────── -->
      <NTabPane
        name="map"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:network-3--reference"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.topology') }}</span>
          </div>
        </template>
        <div class="nwm-content">
          <TfoSectionCard
            :title="t('monitoring.networkMap.networkTopology')"
            icon="carbon:network-3--reference"
            v-model:collapsed="collapsedTopology"
          >
            <template #title-extra>
              <n-tag
                :bordered="false"
                size="small"
                type="info"
              >
                <strong>{{ filteredNodes.length }}</strong> {{ t('monitoring.networkMap.nodesLabel') }}
              </n-tag>
              <n-tag
                :bordered="false"
                size="small"
                type="success"
              >
                <strong>{{ connections.length }}</strong> {{ t('monitoring.networkMap.connectionsLabel') }}
              </n-tag>
            </template>
            <template #actions>
              <div class="table-actions">
                <n-input
                  v-model:value="mapFilterNodes"
                  :placeholder="t('monitoring.networkMap.filterNodesPlaceholder')"
                  size="small"
                  clearable
                  style="width: 220px"
                >
                  <template #prefix>
                    <TfoIcon
                      icon="carbon:search"
                      style="font-size: 13px"
                    />
                  </template>
                </n-input>
                <TfoSelect
                  v-model:value="mapViewDimension"
                  :options="mapViewOptions"
                  size="small"
                  style="width: 150px"
                  :placeholder="t('monitoring.networkMap.viewBy')"
                />
                <TfoSelect
                  v-model:value="mapMetric"
                  :options="mapMetricOptions"
                  size="small"
                  style="width: 150px"
                  :placeholder="t('monitoring.networkMap.metricPlaceholder')"
                />
                <n-button
                  size="small"
                  ghost
                  :loading="loading"
                  @click="fetchTopology"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:renew" />
                  </template>
                </n-button>
              </div>
            </template>
            <div class="topology-content">
              <NetworkNodeGraph
                :nodes="topologyNodes"
                :connections="topologyConnections"
              />
            </div>
          </TfoSectionCard>
        </div>
      </NTabPane>

      <!-- K8S TOPOLOGY ──────────────────────────────────────────────────── -->
      <NTabPane
        name="k8s"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:kubernetes"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.k8sTopology') }}</span>
          </div>
        </template>
        <div class="k8s-topology-section">
          <!-- Data Source & Controls -->
          <TfoSectionCard
            :title="t('monitoring.networkMap.dataSource')"
            icon="carbon:analytics"
            v-model:collapsed="collapsedK8sSource"
          >
            <template #actions>
              <div class="table-actions">
                <n-button-group size="small">
                  <n-button
                    :type="k8sDataSource === 'infra' ? 'primary' : 'default'"
                    @click="k8sDataSource = 'infra'"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:bare-metal-server" />
                    </template>
                    {{ t('monitoring.networkMap.infrastructure') }}
                  </n-button>
                  <n-button
                    :type="k8sDataSource === 'k8s' ? 'primary' : 'default'"
                    @click="k8sDataSource = 'k8s'"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:kubernetes" />
                    </template>
                    {{ t('monitoring.networkMap.kubernetes') }}
                  </n-button>
                </n-button-group>
                <TfoSelect
                  v-model:value="k8sFilter"
                  :options="k8sFilterOptions"
                  :placeholder="t('monitoring.networkMap.filterByType')"
                  clearable
                  multiple
                  size="small"
                  style="width: 180px"
                />
                <NInput
                  v-model:value="k8sSearchQuery"
                  :placeholder="k8sDataSource === 'k8s' ? t('monitoring.networkMap.searchPodsServicesIngresses') : t('monitoring.networkMap.searchNodesPlaceholder')"
                  clearable
                  size="small"
                  style="width: 260px"
                >
                  <template #prefix>
                    <TfoIcon
                      icon="carbon:search"
                      style="font-size: 13px"
                    />
                  </template>
                </NInput>
                <n-button
                  size="small"
                  ghost
                  :loading="loading"
                  @click="fetchTopology"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:renew" />
                  </template>
                </n-button>
              </div>
            </template>
          </TfoSectionCard>
          <!-- K8S Topology Graph (reuses same component with filtered data) -->
          <div class="k8s-graph-container">
            <NetworkNodeGraph
              :nodes="k8sFilteredNodes"
              :connections="k8sFilteredConnections"
            />
          </div>
          <!-- K8S Resource Summary -->
          <div class="k8s-summary">
            <div class="k8s-summary-item">
              <TfoIcon
                icon="carbon:kubernetes-pod"
                class="k8s-icon"
                style="color: #10b981"
              />
              <span class="k8s-count">{{ k8sSummary.pods }}</span>
              <span class="k8s-label">{{ t('monitoring.networkMap.k8sFilter.pods') }}</span>
            </div>
            <div class="k8s-summary-item">
              <TfoIcon
                icon="carbon:network-3"
                class="k8s-icon"
                style="color: #6366f1"
              />
              <span class="k8s-count">{{ k8sSummary.services }}</span>
              <span class="k8s-label">{{ t('monitoring.networkMap.k8sFilter.services') }}</span>
            </div>
            <div class="k8s-summary-item">
              <TfoIcon
                icon="carbon:arrow-right"
                class="k8s-icon"
                style="color: #f59e0b"
              />
              <span class="k8s-count">{{ k8sSummary.ingresses }}</span>
              <span class="k8s-label">{{ t('monitoring.networkMap.k8sFilter.ingresses') }}</span>
            </div>
            <div class="k8s-summary-item">
              <TfoIcon
                icon="carbon:bare-metal-server"
                class="k8s-icon"
                style="color: #3b82f6"
              />
              <span class="k8s-count">{{ k8sSummary.nodes }}</span>
              <span class="k8s-label">{{ t('monitoring.networkMap.k8sFilter.nodes') }}</span>
            </div>
          </div>
        </div>
      </NTabPane>

      <!-- DNS ────────────────────────────────────────────────────────────── -->
      <NTabPane
        name="dns"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:cloud"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.dns') }}</span>
          </div>
        </template>
        <NetworkDNS />
      </NTabPane>

      <!-- NETWORK PATH ───────────────────────────────────────────────────── -->
      <NTabPane
        name="network-path"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:arrow-right"
              class="tab-icon"
            />
            <span>{{ t('monitoring.networkMap.tab.networkPath') }}</span>
          </div>
        </template>
        <NetworkPathView />
      </NTabPane>
    </NTabs>

    <!-- Node detail drawer -->
    <NodeDetailPanel
      :show="showDetailPanel"
      :node="selectedNode"
      :connections="connections"
      @update:show="showDetailPanel = $event"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/network-map/index.scss"></style>