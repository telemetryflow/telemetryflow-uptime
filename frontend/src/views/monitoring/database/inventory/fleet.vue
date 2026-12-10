<script setup lang="ts">
import { h, ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import type { EChartsOption } from "echarts";
import { TfoIcon, TfoPageHeader, TfoSectionCard, TfoFilterSection, TfoBadge, TfoSelect, TfoTextInput, TfoStatCard, timeCell } from '@/platform'
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import {
  NButton,
  NButtonGroup,
  NSpace,
  NTag,
  NTooltip,
  NSpin,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbInventoryStore } from "@/store/db-monitoring-inventory";
import type { DatabaseInstance } from "@/types/db-monitoring-inventory";
import { InstanceStatusBadge } from "@/components/db-monitoring";
import { formatDateTime } from "@/utils/format";

const router = useRouter();
const store = useDbInventoryStore();
const { t } = useI18n();

const viewMode = ref<"grid" | "table">("grid");
const groupBy = ref<"type" | "provider" | "environment" | "none">("type");
const search = ref("");

const groupOptions = computed(() => [
  { label: t("monitoring.database.inventory.fleetGroupByType"), value: "type" },
  { label: t("monitoring.database.inventory.fleetGroupByProvider"), value: "provider" },
  { label: t("monitoring.database.inventory.fleetGroupByEnvironment"), value: "environment" },
  { label: t("monitoring.database.inventory.fleetUngrouped"), value: "none" },
]);

const statusColors: Record<string, string> = {
  online: "#18a058",
  offline: "#d03050",
  degraded: "#f0a020",
  unknown: "#8b8b8b",
  maintenance: "#2080f0",
};

const stats = computed(() => ({
  total: store.fleetStats?.total ?? store.instances.length,
  online: store.fleetStats?.online ?? store.instances.filter((i) => i.status === "online").length,
  offline: store.fleetStats?.offline ?? store.instances.filter((i) => i.status === "offline").length,
  degraded: store.fleetStats?.degraded ?? store.instances.filter((i) => i.status === "degraded").length,
  maintenance: store.fleetStats?.maintenance ?? store.instances.filter((i) => i.status === "maintenance").length,
  unknown: store.fleetStats?.unknown ?? store.instances.filter((i) => i.status === "unknown").length,
  typeCount: store.fleetStats?.typeCount ?? new Set(store.instances.map((i) => i.type)).size,
  providerCount: store.fleetStats?.providerCount ?? new Set(store.instances.map((i) => i.provider)).size,
}));

const filteredInstances = computed(() => {
  const q = search.value.toLowerCase().trim();
  if (!q) return store.instances;
  return store.instances.filter(
    (i) =>
      i.name.toLowerCase().includes(q) ||
      i.host.toLowerCase().includes(q) ||
      i.type.toLowerCase().includes(q) ||
      (i.displayName ?? "").toLowerCase().includes(q),
  );
});

const groupedInstances = computed(() => {
  if (groupBy.value === "none") return { All: filteredInstances.value };
  const groups: Record<string, DatabaseInstance[]> = {};
  for (const inst of filteredInstances.value) {
    const key = (inst as any)[groupBy.value] ?? "unknown";
    if (!groups[key]) groups[key] = [];
    groups[key].push(inst);
  }
  return groups;
});

function statusCount(instances: DatabaseInstance[], status: string): number {
  return instances.filter((i) => i.status === status).length;
}

// ── Distribution graph (BarChart after filter): instances by type × status ────
const FLEET_STATUS_SERIES = [
  { key: "online", labelKey: "monitoring.database.shared.online" },
  { key: "degraded", labelKey: "monitoring.database.shared.status.degraded" },
  { key: "offline", labelKey: "monitoring.database.shared.offline" },
  { key: "maintenance", labelKey: "monitoring.database.shared.maintenance" },
  { key: "unknown", labelKey: "monitoring.database.shared.unknown" },
];
const fleetChartOption = computed<EChartsOption>(() => {
  const types = [...new Set(filteredInstances.value.map((i) => i.type).filter(Boolean))];
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: types,
      axisLabel: { fontSize: 10, interval: 0, rotate: types.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: FLEET_STATUS_SERIES.map((s) => ({
      name: t(s.labelKey),
      type: "bar",
      stack: "instances",
      itemStyle: { color: statusColors[s.key] },
      data: types.map(
        (ty) => filteredInstances.value.filter((i) => i.type === ty && i.status === s.key).length,
      ),
    })),
  };
});

const columns = computed<DataTableColumns<DatabaseInstance>>(() => [
  {
    title: "",
    key: "icon",
    width: 40,
    render: () =>
      h(TfoIcon, { icon: "carbon:data-base", width: 18, style: "color: var(--n-text-color-3)" }),
  },
  {
    title: t("monitoring.database.shared.name"),
    subtitle: t('monitoring.database.inventory.sub.name'),
    key: "name",
    minWidth: 220,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (row) =>
      h(
        "span",
        {
          class: "cursor-pointer",
          style: "color: var(--n-primary-color); font-weight: 500",
          onClick: () => router.push(`/db-monitoring/inventory/${row.id}`),
        },
        row.displayName || row.name,
      ),
  },
  {
    title: t("monitoring.database.shared.type"),
    subtitle: t('monitoring.database.inventory.sub.type'),
    key: "type",
    width: 120,
    sorter: (a, b) => a.type.localeCompare(b.type),
    render: (row) =>
      h(NTag, { size: "small", type: "info", bordered: false }, { default: () => row.type }),
  },
  {
    title: t("monitoring.database.inventory.hostColonPort"),
    subtitle: t('monitoring.database.inventory.sub.hostPort'),
    key: "host",
    width: 180,
    render: (row) => `${row.host}:${row.port}`,
  },
  {
    title: t("monitoring.database.shared.status"),
    subtitle: t('monitoring.database.inventory.sub.status'),
    key: "status",
    width: 120,
    sorter: (a, b) => a.status.localeCompare(b.status),
    render: (row) => h(InstanceStatusBadge, { status: row.status }),
  },
  {
    title: t("monitoring.database.shared.provider"),
    subtitle: t('monitoring.database.inventory.sub.provider'),
    key: "provider",
    width: 130,
    sorter: (a, b) => a.provider.localeCompare(b.provider),
    render: (row) =>
      h(NTag, { size: "small", bordered: false }, { default: () => row.provider }),
  },
  {
    title: t("monitoring.database.inventory.environment"),
    subtitle: t('monitoring.database.inventory.sub.env'),
    key: "environment",
    width: 120,
    render: (row) => row.environment || "-",
  },
  {
    title: t("monitoring.database.shared.version"),
    subtitle: t('monitoring.database.inventory.sub.version'),
    key: "version",
    width: 110,
    render: (row) => row.version || "-",
  },
  {
    title: t("monitoring.database.shared.lastSeen"),
    subtitle: t('monitoring.database.inventory.sub.lastSeen'),
    key: "lastSeenAt",
    width: 160,
    sorter: (a, b) => {
      const av = a.lastSeenAt ? new Date(a.lastSeenAt).getTime() : 0;
      const bv = b.lastSeenAt ? new Date(b.lastSeenAt).getTime() : 0;
      return av - bv;
    },
    render: (row) =>
      row.lastSeenAt ? timeCell(row.lastSeenAt) : "-",
  },
  {
    title: t("monitoring.database.inventory.colTags"),
    subtitle: t('monitoring.database.inventory.sub.tags'),
    key: "tags",
    width: 200,
    render: (row) => {
      const tags = Array.isArray(row.tags) ? row.tags : [];
      if (!tags.length)
        return h("span", { style: "color: var(--n-text-color-3)" }, "--");
      return h(
        NSpace,
        { size: 4 },
        () =>
          tags.slice(0, 3).map((t: any) =>
            h(
              NTag,
              { size: "small", type: "info", bordered: false },
              () => `${t.key}=${t.value}`,
            ),
          ),
      );
    },
  },
  {
    title: t("monitoring.database.shared.actions"),
    subtitle: t('monitoring.database.inventory.sub.actions'),
    key: "actions",
    width: 90,
    fixed: "right" as const,
    render: (row) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.database.inventory.actionView") }],
        onAction: () => router.push(`/db-monitoring/inventory/${row.id}`),
      }),
  },
]);

onMounted(async () => {
  await Promise.all([store.loadInstances(), store.loadStats()]);
});
</script>

<template>
  <div class="page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.database.inventory.fleetView')"
      :subtitle="t('monitoring.database.inventory.fleetSubtitle')"
    >
      <template #actions>
        <NSpace align="center">
          <NButton @click="router.push('/db-monitoring/inventory')">
            <template #icon>
              <TfoIcon icon="carbon:list" />
            </template>
            {{ t('monitoring.database.inventory.inventory') }}
          </NButton>
          <NButton
            type="primary"
            @click="router.push('/db-monitoring/inventory/add')"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.inventory.addDatasource') }}
          </NButton>
        </NSpace>
      </template>
    </TfoPageHeader>

    <!-- Stat Panels -->
    <div class="stats-panel-grid">
      <TfoStatCard
        :label="t('monitoring.database.inventory.statTotalInstances')"
        :value="stats.total"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.online')"
        :value="stats.online"
        icon="carbon:checkmark-filled"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.offline')"
        :value="stats.offline"
        icon="carbon:close-filled"
        accent="error"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.degraded')"
        :value="stats.degraded"
        icon="carbon:warning-filled"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.maintenance')"
        :value="stats.maintenance"
        icon="carbon:settings"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.unknown')"
        :value="stats.unknown"
        icon="carbon:help"
        accent="default"
      />
      <TfoStatCard
        :label="t('monitoring.database.inventory.statDbTypes')"
        :value="stats.typeCount"
        icon="carbon:category"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.inventory.statProviders')"
        :value="stats.providerCount"
        icon="carbon:cloud"
        accent="info"
      />
    </div>

    <!-- Filter + View Toggle Section -->
    <TfoFilterSection
      :title="t('monitoring.database.shared.filters')"
      icon="carbon:filter"
    >
      <template #actions>
        <NButtonGroup>
          <NButton
            :type="viewMode === 'grid' ? 'primary' : 'default'"
            size="small"
            @click="viewMode = 'grid'"
          >
            <template #icon>
              <TfoIcon icon="carbon:grid" />
            </template>
            {{ t('common.grid') }}
          </NButton>
          <NButton
            :type="viewMode === 'table' ? 'primary' : 'default'"
            size="small"
            @click="viewMode = 'table'"
          >
            <template #icon>
              <TfoIcon icon="carbon:table" />
            </template>
            {{ t('common.table') }}
          </NButton>
        </NButtonGroup>
        <TfoBadge :variant="filteredInstances.length > 0 ? 'info' : 'default'">
          <span class="badge-number">{{ filteredInstances.length }}</span>
          / {{ store.instances.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="store.loadInstances(); store.loadStats()"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            @click="store.loadInstances(); store.loadStats()"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
          <TfoTextInput
            v-model:value="search"
            :placeholder="t('monitoring.database.inventory.searchByNameHostType')"
            clearable
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:group-objects" /> {{ t('monitoring.database.inventory.groupBy') }}</label>
          <TfoSelect
            v-model:value="groupBy"
            :options="groupOptions"
            class="filter-select"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.chart.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="DBM10850"
        signal="events"
        icon="chart-bar"
        unit="instances"
        chart-type="bar"
        :title="t('monitoring.database.inventory.chart.title')"
        :subtitle="t('monitoring.database.inventory.chart.subtitle')"
        :description="t('monitoring.database.inventory.chart.subtitle')"
        :option="fleetChartOption"
        :loading="store.loadingInstances"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Loading State -->
    <div
      v-if="store.loadingInstances && store.instances.length === 0"
      class="section"
    >
      <div class="section-content">
        <div class="loading-state">
          <NSpin size="medium" />
          <span class="loading-text">{{ t('monitoring.database.inventory.loadingInstances') }}</span>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div
      v-else-if="!store.loadingInstances && filteredInstances.length === 0"
      class="section"
    >
      <div class="section-content">
        <div class="empty-state">
          <TfoIcon
            icon="carbon:cloud-monitoring"
            width="48"
            class="empty-icon"
          />
          <h3 class="empty-title">
            {{
              store.instances.length === 0
                ? t('monitoring.database.inventory.emptyNoInstances')
                : t('monitoring.database.inventory.emptyNoMatchSearch')
            }}
          </h3>
          <p class="empty-subtitle">
            {{
              store.instances.length === 0
                ? t('monitoring.database.inventory.emptyConnectShort')
                : t('monitoring.database.inventory.emptyAdjustSearch')
            }}
          </p>
          <NButton
            v-if="store.instances.length === 0"
            type="primary"
            @click="router.push('/db-monitoring/inventory/add')"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.inventory.addFirstDatabase') }}
          </NButton>
        </div>
      </div>
    </div>

    <!-- Grid View -->
    <template v-else-if="viewMode === 'grid'">
      <TfoSectionCard
        v-for="(instances, group) in groupedInstances"
        :key="group"
        :title="String(group)"
        icon="carbon:folder"
      >
        <template #actions>
          <span class="section-badge badge-success">
            {{ statusCount(instances, "online") }} {{ t('monitoring.database.inventory.badgeOnline') }}
          </span>
          <span
            v-if="statusCount(instances, 'offline') > 0"
            class="section-badge badge-error"
          >
            {{ statusCount(instances, "offline") }} {{ t('monitoring.database.inventory.badgeOffline') }}
          </span>
          <span
            v-if="statusCount(instances, 'degraded') > 0"
            class="section-badge badge-warning"
          >
            {{ statusCount(instances, "degraded") }} {{ t('monitoring.database.inventory.badgeDegraded') }}
          </span>
          <span class="section-badge badge-info">
            <span class="badge-number">{{ instances.length }}</span> {{ t('monitoring.database.inventory.badgeTotal') }}
          </span>
        </template>
        <div>
          <div class="health-grid">
            <NTooltip
              v-for="inst in instances"
              :key="inst.id"
            >
              <template #trigger>
                <div
                  class="health-card"
                  :style="{ '--status-color': statusColors[inst.status] ?? '#8b8b8b' }"
                  @click="router.push(`/db-monitoring/inventory/${inst.id}`)"
                >
                  <div class="health-card-status-bar" />
                  <div class="health-card-body">
                    <TfoIcon
                      icon="carbon:data-base"
                      width="20"
                      class="health-card-icon"
                    />
                    <span class="health-card-name">{{ inst.displayName || inst.name }}</span>
                    <span class="health-card-type">{{ inst.type }}</span>
                  </div>
                </div>
              </template>
              <div>
                <div style="font-weight: 600">
                  {{ inst.displayName || inst.name }}
                </div>
                <div>{{ inst.type }} &middot; {{ inst.status }}</div>
                <div>{{ inst.host }}:{{ inst.port }}</div>
                <div v-if="inst.provider">
                  {{ inst.provider }}
                </div>
                <div v-if="inst.lastSeenAt">
                  {{ t('monitoring.database.inventory.lastSeenPrefix') }} {{ formatDateTime(inst.lastSeenAt) }}
                </div>
              </div>
            </NTooltip>
          </div>
        </div>
      </TfoSectionCard>
    </template>

    <!-- Table View -->
    <TfoSectionCard
      v-else
      :title="t('monitoring.database.inventory.instanceTable')"
      icon="carbon:data-table"
    >
      <template #actions>
        <span class="section-badge badge-info">
          <span class="badge-number">{{ filteredInstances.length }}</span> {{ t('monitoring.database.inventory.rows') }}
        </span>
      </template>
      <div class="table-content">
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="inventory-fleet"
          :columns="columns"
          :data="filteredInstances"
          :loading="store.loadingInstances"
          :row-key="(row: DatabaseInstance) => row.id"
          :scroll-x="1490"
        />
      </div>
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/inventory/fleet.scss"></style>
