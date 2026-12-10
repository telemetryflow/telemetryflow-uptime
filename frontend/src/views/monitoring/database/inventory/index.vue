<script setup lang="ts">
import { h, ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import type { EChartsOption } from "echarts";
import { TfoIcon, TfoStatCard, TfoPageHeader, TfoBadge, TfoSectionCard, TfoFilterSection, TfoSelect, TfoTextInput, timeCell } from '@/platform'
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import {
  NButton, NSpace, NTag, NSpin,
  useMessage, useDialog,
} from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import { useDbInventoryStore } from '@/store/db-monitoring-inventory'
import type { DatabaseInstance } from '@/types/db-monitoring-inventory'
import { InstanceStatusBadge, BulkActionDropdown } from '@/components/db-monitoring'

const router = useRouter()
const message = useMessage()
const dialog = useDialog()
const store = useDbInventoryStore()
const { t } = useI18n()

const collapsedTable = ref(false)

const search = ref('')
const pendingSearch = ref('')
const typeFilter = ref<string[]>([])
const pendingTypeFilter = ref<string[]>([])
const statusFilter = ref<string[]>([])
const pendingStatusFilter = ref<string[]>([])
const providerFilter = ref<string[]>([])
const pendingProviderFilter = ref<string[]>([])
const envFilter = ref<string[]>([])
const pendingEnvFilter = ref<string[]>([])
const selectedIds = ref<string[]>([])

const columns = computed<DataTableColumns<DatabaseInstance>>(() => [
  { type: 'selection' },
  {
    title: '',
    key: 'icon',
    width: 40,
    render: () => h(TfoIcon, { icon: 'carbon:data-base', width: 18, style: 'color: var(--n-text-color-3)' }),
  },
  {
    title: t('monitoring.database.inventory.colName'),
    subtitle: t('monitoring.database.inventory.sub.name'),
    key: 'name',
    minWidth: 220,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (row) =>
      h('span', {
        class: 'cursor-pointer',
        style: 'color: var(--n-primary-color)',
        onClick: () => router.push(`/db-monitoring/inventory/${row.id}`),
      }, row.displayName || row.name),
  },
  {
    title: t('monitoring.database.inventory.colType'),
    subtitle: t('monitoring.database.inventory.sub.type'),
    key: 'type',
    width: 110,
    render: (row) => h(NTag, { size: 'small', type: 'info', bordered: false }, () => row.type),
  },
  {
    title: t('monitoring.database.inventory.colHostPort'),
    subtitle: t('monitoring.database.inventory.sub.hostPort'),
    key: 'host',
    width: 160,
    render: (row) => `${row.host}:${row.port}`,
  },
  { title: t('monitoring.database.inventory.colDatabase'), subtitle: t('monitoring.database.inventory.sub.database'), key: 'databaseName', width: 150, render: (row) => row.databaseName || '-' },
  { title: t('monitoring.database.inventory.colVersion'), subtitle: t('monitoring.database.inventory.sub.version'), key: 'version', width: 110, render: (row) => row.version || '-' },
  {
    title: t('monitoring.database.inventory.colStatus'),
    subtitle: t('monitoring.database.inventory.sub.status'),
    key: 'status',
    width: 120,
    render: (row) => h(InstanceStatusBadge, { status: row.status }),
  },
  {
    title: t('monitoring.database.inventory.colProvider'),
    subtitle: t('monitoring.database.inventory.sub.provider'),
    key: 'provider',
    width: 130,
    render: (row) => h(NTag, { size: 'small', bordered: false }, () => row.provider),
  },
  { title: t('monitoring.database.inventory.colEnv'), subtitle: t('monitoring.database.inventory.sub.env'), key: 'environment', width: 120, render: (row) => row.environment || '-' },
  {
    title: t('monitoring.database.inventory.colLastSeen'),
    subtitle: t('monitoring.database.inventory.sub.lastSeen'),
    key: 'lastSeenAt',
    width: 150,
    render: (row) => row.lastSeenAt ? timeCell(row.lastSeenAt) : '-',
  },
  {
    title: t('monitoring.database.inventory.colTags'),
    subtitle: t('monitoring.database.inventory.sub.tags'),
    key: 'tags',
    width: 200,
    render: (row) => {
      const tags = Array.isArray(row.tags) ? row.tags : []
      if (!tags.length) return h('span', { style: 'color: var(--n-text-color-3)' }, '--')
      return h(NSpace, { size: 4 }, () =>
        tags.slice(0, 3).map((t: any) =>
          h(NTag, { size: 'small', type: 'info', bordered: false }, () => `${t.key}=${t.value}`),
        ),
      )
    },
  },
  {
    title: t('monitoring.database.inventory.colActions'),
    subtitle: t('monitoring.database.inventory.sub.actions'),
    key: 'actions',
    width: 100,
    fixed: "right" as const,
    align: "center" as const,
    render: (row) =>
      h(TfoTableActions, {
        actions: [{ key: 'view', icon: 'magnify', label: t('monitoring.database.inventory.actionView') }],
        onAction: () => router.push(`/db-monitoring/inventory/${row.id}`),
      }),
  },
])

const filteredInstances = computed(() => {
  return store.instances.filter((i) => {
    const q = search.value.toLowerCase()
    if (q && !i.name.toLowerCase().includes(q) && !i.host.toLowerCase().includes(q)) return false
    if (typeFilter.value.length && !typeFilter.value.includes(i.type)) return false
    if (statusFilter.value.length && !statusFilter.value.includes(i.status)) return false
    if (providerFilter.value.length && !providerFilter.value.includes(i.provider)) return false
    if (envFilter.value.length && i.environment && !envFilter.value.includes(i.environment)) return false
    if (envFilter.value.length && !i.environment) return false
    return true
  })
})

const stats = computed(() => ({
  total: store.fleetStats?.total ?? store.instances.length,
  online: store.fleetStats?.online ?? store.instances.filter(i => i.status === 'online').length,
  unknown: store.fleetStats?.unknown ?? store.instances.filter(i => i.status === 'unknown').length,
  offline: store.fleetStats?.offline ?? store.instances.filter(i => i.status === 'offline').length,
  degraded: store.fleetStats?.degraded ?? store.instances.filter(i => i.status === 'degraded').length,
  maintenance: store.fleetStats?.maintenance ?? store.instances.filter(i => i.status === 'maintenance').length,
  typeCount: store.fleetStats?.typeCount ?? new Set(store.instances.map(i => i.type)).size,
  providerCount: store.fleetStats?.providerCount ?? new Set(store.instances.map(i => i.provider)).size,
  activeRules: store.fleetStats?.activeRules ?? 0,
}))

// ── Distribution graph (BarChart after filter): instances by environment × status ──
const INV_STATUS_SERIES = [
  { key: "online", labelKey: "monitoring.database.shared.online", color: "#18a058" },
  { key: "degraded", labelKey: "monitoring.database.shared.status.degraded", color: "#f0a020" },
  { key: "offline", labelKey: "monitoring.database.shared.offline", color: "#d03050" },
  { key: "maintenance", labelKey: "monitoring.database.shared.maintenance", color: "#2080f0" },
  { key: "unknown", labelKey: "monitoring.database.shared.unknown", color: "#8b8b8b" },
]
const inventoryChartOption = computed<EChartsOption>(() => {
  const envs = [...new Set(filteredInstances.value.map((i) => i.environment || "—"))]
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: envs,
      axisLabel: { fontSize: 10, interval: 0, rotate: envs.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: INV_STATUS_SERIES.map((s) => ({
      name: t(s.labelKey),
      type: "bar",
      stack: "instances",
      itemStyle: { color: s.color },
      data: envs.map(
        (e) => filteredInstances.value.filter((i) => (i.environment || "—") === e && i.status === s.key).length,
      ),
    })),
  }
})

const typeOptions = computed(() =>
  [...new Set(store.instances.map(i => i.type))].map(t => ({ label: t, value: t })),
)

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.online'), value: 'online' },
  { label: t('monitoring.database.shared.offline'), value: 'offline' },
  { label: t('monitoring.database.shared.status.degraded'), value: 'degraded' },
  { label: t('monitoring.database.shared.maintenance'), value: 'maintenance' },
  { label: t('monitoring.database.shared.unknown'), value: 'unknown' },
])

const providerOptions = computed(() =>
  [...new Set(store.instances.map(i => i.provider))].filter(Boolean).map(p => ({ label: p, value: p })),
)

const envOptions = computed(() =>
  [...new Set(store.instances.map(i => i.environment))].filter(Boolean).map(e => ({ label: e, value: e })),
)

const activeFilterCount = computed(() => {
  let c = 0
  if (search.value) c++
  if (typeFilter.value.length) c++
  if (statusFilter.value.length) c++
  if (providerFilter.value.length) c++
  if (envFilter.value.length) c++
  return c
})

function handleApply() {
  search.value = pendingSearch.value
  typeFilter.value = [...pendingTypeFilter.value]
  statusFilter.value = [...pendingStatusFilter.value]
  providerFilter.value = [...pendingProviderFilter.value]
  envFilter.value = [...pendingEnvFilter.value]
}

function handleReset() {
  pendingSearch.value = ''
  pendingTypeFilter.value = []
  pendingStatusFilter.value = []
  pendingProviderFilter.value = []
  pendingEnvFilter.value = []
  search.value = ''
  typeFilter.value = []
  statusFilter.value = []
  providerFilter.value = []
  envFilter.value = []
}

async function handleBulkAction(action: string, payload: Record<string, unknown>) {
  const ids = payload.instanceIds as string[]
  if (action === 'delete') {
    dialog.warning({
      title: t('monitoring.database.inventory.deleteSelectedTitle'),
      content: t('monitoring.database.inventory.deleteSelectedContent', { n: ids.length }),
      positiveText: t('monitoring.database.shared.delete'),
      onPositiveClick: async () => {
        await store.bulkOperate({ operation: 'delete' as any, instance_ids: ids, payload: {} })
        selectedIds.value = []
        message.success(t('monitoring.database.inventory.instancesDeleted', { n: ids.length }))
        store.loadInstances()
        store.loadStats()
      },
    })
  } else {
    await store.bulkOperate({ operation: action as any, instance_ids: ids, payload })
    selectedIds.value = []
    message.success(t('monitoring.database.inventory.bulkApplied', { action, n: ids.length }))
  }
}

onMounted(async () => {
  await Promise.all([store.loadInstances(), store.loadStats()])
})
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.database.inventory.pageTitle')"
      :subtitle="t('monitoring.database.inventory.pageSubtitle')"
    >
      <template #actions>
        <NSpace>
          <NButton @click="router.push('/db-monitoring/inventory/fleet')">
            <template #icon>
              <TfoIcon icon="carbon:cloud-monitoring" />
            </template>
            {{ t('monitoring.database.inventory.fleetView') }}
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
    <div class="grid grid--stats">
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
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.inventory.statProviders')"
        :value="stats.providerCount"
        icon="carbon:cloud"
        accent="info"
      />
    </div>

    <!-- Filter Section -->
    <TfoFilterSection
      :title="t('monitoring.database.shared.filters')"
      icon="carbon:filter"
    >
      <template #actions>
        <TfoBadge :variant="activeFilterCount > 0 ? 'info' : 'default'">
          <span class="badge-number">{{ filteredInstances.length }}</span>
          / {{ store.instances.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="handleApply"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="store.loadInstances(); store.loadStats()"
          >
            <template #icon>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>
      <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
            <TfoTextInput
              v-model:value="pendingSearch"
              :placeholder="t('monitoring.database.inventory.searchByNameHost')"
              clearable
              class="filter-select"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.database.inventory.dbType') }}</label>
            <TfoSelect
              v-model:value="pendingTypeFilter"
              :options="typeOptions"
              :placeholder="t('monitoring.database.inventory.allTypes')"
              class="filter-select"
              multiple
              clearable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:checkmark-outline" /> {{ t('monitoring.database.shared.status') }}</label>
            <TfoSelect
              v-model:value="pendingStatusFilter"
              :options="statusOptions"
              :placeholder="t('monitoring.database.shared.allStatus')"
              class="filter-select"
              multiple
              clearable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:cloud" /> {{ t('monitoring.database.shared.provider') }}</label>
            <TfoSelect
              v-model:value="pendingProviderFilter"
              :options="providerOptions"
              :placeholder="t('monitoring.database.inventory.allProviders')"
              class="filter-select"
              multiple
              clearable
              filterable
              max-tag-count="responsive"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label"><TfoIcon icon="carbon:globe" /> {{ t('monitoring.database.inventory.environment') }}</label>
            <TfoSelect
              v-model:value="pendingEnvFilter"
              :options="envOptions"
              :placeholder="t('monitoring.database.inventory.allEnvironments')"
              class="filter-select"
              multiple
              clearable
              filterable
              max-tag-count="responsive"
            />
          </div>
        </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
    <TfoSectionCard
      :title="t('monitoring.database.inventory.chartEnv.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="DBM10851"
        signal="events"
        icon="chart-bar"
        unit="instances"
        chart-type="bar"
        :title="t('monitoring.database.inventory.chartEnv.title')"
        :subtitle="t('monitoring.database.inventory.chartEnv.subtitle')"
        :description="t('monitoring.database.inventory.chartEnv.subtitle')"
        :option="inventoryChartOption"
        :loading="store.loadingInstances"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Instance Table Section -->
    <TfoSectionCard
      :title="t('monitoring.database.shared.instances')"
      icon="carbon:data-table"
      v-model:collapsed="collapsedTable"
    >
      <template #actions>
        <BulkActionDropdown
          :selected-ids="selectedIds"
          @bulk-action="handleBulkAction"
        />
        <span class="section-badge badge-info">
          <span class="badge-number">{{ filteredInstances.length }}</span> {{ t('monitoring.database.inventory.rows') }}
        </span>
      </template>
      <div>
        <div
          v-if="store.loadingInstances && store.instances.length === 0"
          class="loading-state"
        >
          <NSpin size="medium" />
          <span class="loading-text">{{ t('monitoring.database.inventory.loadingInstances') }}</span>
        </div>

        <div
          v-else-if="!store.loadingInstances && filteredInstances.length === 0"
          class="empty-state"
        >
          <TfoIcon
            icon="carbon:data-base"
            width="48"
            class="empty-icon"
          />
          <h3 class="empty-title">
            {{ store.instances.length === 0 ? t('monitoring.database.inventory.emptyNoInstances') : t('monitoring.database.inventory.emptyNoMatch') }}
          </h3>
          <p class="empty-subtitle">
            {{ store.instances.length === 0
              ? t('monitoring.database.inventory.emptyConnectSubtitle')
              : t('monitoring.database.inventory.emptyAdjustSubtitle') }}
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

        <div
          v-else
          class="table-content"
        >
          <TfoDataTable
            v-model:checked-row-keys="selectedIds"
            show-count
            :count-label="t('monitoring.database.shared.records')"
            exportable
            export-filename="inventory-index"
            :scroll-x="1640"
            :columns="columns"
            :data="filteredInstances"
            :loading="store.loadingInstances"
            :row-key="(row: DatabaseInstance) => row.id"
          />
        </div>
      </div>
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/inventory/index.scss"></style>
