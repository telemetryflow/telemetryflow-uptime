<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon, TfoCard, TfoTextInput, TfoSelect, TfoStatCard, timeCell } from '@/platform'
import {
  NSpace,
  NTag,
  NButton,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useDbAwsDynamodbStore } from '@/store/db-monitoring-aws-dynamodb';
import type { DynamoDBTable } from '@/types/db-monitoring-aws-dynamodb';

const { t } = useI18n();
const router = useRouter();
const store = useDbAwsDynamodbStore();

// Filters
const regionFilter = ref<string | null>(null);
const billingModeFilter = ref<string | null>(null);
const searchText = ref('');

const regionOptions = computed(() => {
  const regions = new Set(store.tables.map((t) => t.region));
  return [
    { label: t('monitoring.database.awsDynamodb.filters.allRegions'), value: '' },
    ...Array.from(regions).map((r) => ({ label: r, value: r })),
  ];
});

const billingModeOptions = computed(() => [
  { label: t('monitoring.database.awsDynamodb.filters.allBillingModes'), value: '' },
  { label: t('monitoring.database.awsDynamodb.billingMode.payPerRequest'), value: 'PAY_PER_REQUEST' },
  { label: t('monitoring.database.awsDynamodb.billingMode.provisioned'), value: 'PROVISIONED' },
]);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

// Stat row (real-data derived from the list)
const totalTables = computed(() => store.tables.length);
const activeTables = computed(
  () => store.tables.filter((t) => t.tableStatus === 'ACTIVE').length,
);
const throttledTables = computed(
  () => store.tables.filter((t) => (t.throttleCount24h ?? 0) > 0).length,
);
const totalSizeBytes = computed(() =>
  store.tables.reduce((sum, t) => sum + (t.sizeBytes ?? 0), 0),
);

const tableColumns = computed<DataTableColumns<DynamoDBTable>>(() => [
  {
    title: t('monitoring.database.awsDynamodb.columns.name'),
    subtitle: t('monitoring.database.awsDynamodb.columns.tableNameSub'),
    key: 'name',
    minWidth: 220,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (row) =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          onClick: () =>
            router.push({
              name: 'DbInventoryDetail',
              params: { id: row.id },
            }),
        },
        () => row.name,
      ),
  },
  {
    title: t('monitoring.database.shared.region'),
    subtitle: t('monitoring.database.awsDynamodb.columns.regionSub'),
    key: 'region',
    width: 130,
    render: (row) =>
      h(NTag, { size: 'small', type: 'info' }, () => row.region),
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.billingMode'),
    subtitle: t('monitoring.database.awsDynamodb.columns.billingModeSub'),
    key: 'billingMode',
    width: 160,
    render: (row) => {
      const mode = row.billingMode;
      const label =
        mode === 'PAY_PER_REQUEST'
          ? t('monitoring.database.awsDynamodb.billingMode.payPerRequest')
          : t('monitoring.database.awsDynamodb.billingMode.provisioned');
      const type = mode === 'PAY_PER_REQUEST' ? 'info' as const : 'default' as const;
      return h(NTag, { size: 'small', type }, () => label);
    },
  },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.awsDynamodb.columns.statusSub'),
    key: 'tableStatus',
    width: 110,
    render: (row) => {
      const status = row.tableStatus;
      const type: 'success' | 'warning' | 'error' | 'default' =
        status === 'ACTIVE'
          ? 'success'
          : status === 'CREATING' || status === 'UPDATING'
            ? 'warning'
            : status === 'DELETING' || status === 'ARCHIVED'
              ? 'error'
              : 'default';
      return h(NTag, { type, size: 'small' }, () => status);
    },
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.items'),
    subtitle: t('monitoring.database.awsDynamodb.columns.itemsSub'),
    key: 'itemCount',
    width: 110,
    sorter: (a, b) => (a.itemCount ?? 0) - (b.itemCount ?? 0),
    render: (row) => formatNumber(row.itemCount ?? 0),
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.size'),
    subtitle: t('monitoring.database.awsDynamodb.columns.sizeSub'),
    key: 'sizeBytes',
    width: 110,
    sorter: (a, b) => (a.sizeBytes ?? 0) - (b.sizeBytes ?? 0),
    render: (row) => formatBytes(row.sizeBytes ?? 0),
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.throttles24h'),
    subtitle: t('monitoring.database.awsDynamodb.columns.throttles24hSub'),
    key: 'throttleCount24h',
    width: 140,
    sorter: (a, b) =>
      (a.throttleCount24h ?? 0) - (b.throttleCount24h ?? 0),
    render: (row) => {
      const count = row.throttleCount24h ?? 0;
      return h(
        NTag,
        { type: count > 0 ? 'error' : 'success', size: 'small' },
        () => count.toString(),
      );
    },
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.lastSeen'),
    subtitle: t('monitoring.database.awsDynamodb.columns.lastSeenSub'),
    key: 'lastSeenAt',
    width: 160,
    render: (row) => (row.lastSeenAt ? timeCell(row.lastSeenAt) : '-'),
  },
]);

// Filtered rows
const filteredRows = computed(() => {
  let rows = store.tables;
  if (regionFilter.value) {
    rows = rows.filter((t) => t.region === regionFilter.value);
  }
  if (billingModeFilter.value) {
    rows = rows.filter((t) => t.billingMode === billingModeFilter.value);
  }
  if (searchText.value) {
    const q = searchText.value.toLowerCase();
    rows = rows.filter((t) => t.name.toLowerCase().includes(q));
  }
  return rows.map((t) => ({ ...t, key: t.id }));
});

function onPageChange(page: number) {
  store.setPagination(page);
  store.fetchTables();
}

function onPageSizeChange(pageSize: number) {
  store.setPagination(1, pageSize);
  store.fetchTables();
}

function applyFilters() {
  store.setFilters({
    region: regionFilter.value || undefined,
    billingMode: billingModeFilter.value || undefined,
  });
  store.fetchTables();
}

function resetFilters() {
  regionFilter.value = null;
  billingModeFilter.value = null;
  searchText.value = '';
  store.setFilters({});
  store.fetchTables();
}

function handleRowClick(row: Record<string, unknown>) {
  router.push({
    name: 'DbInventoryDetail',
    params: { id: row.id as string },
  });
}

onMounted(async () => {
  await store.fetchTables();
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsDynamodb.instancesPage.title')"
      :subtitle="t('monitoring.database.awsDynamodb.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <!-- Header -->
    <NSpace
      justify="space-between"
      align="center"
    >
      <h2 class="text-xl font-semibold">
        {{ t('monitoring.database.awsDynamodb.list.title') }}
      </h2>
      <NButton @click="router.push({ name: 'DbAwsDynamodbOverview' })">
        <template #icon>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
        {{ t('monitoring.database.awsDynamodb.list.backToOverview') }}
      </NButton>
    </NSpace>

    <!-- Stat row -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.awsDynamodb.stats.totalTables')"
        :value="totalTables ?? 0"
        icon="carbon:table"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsDynamodb.stats.activeTables')"
        :value="activeTables ?? 0"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsDynamodb.stats.throttledTables')"
        :value="throttledTables ?? 0"
        icon="carbon:warning-alt"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsDynamodb.stats.totalSize')"
        :value="formatBytes(totalSizeBytes ?? 0)"
        icon="carbon:data-base"
        accent="info"
      />
    </div>

    <!-- Filters -->
    <TfoCard>
      <NSpace align="center">
        <TfoTextInput
          v-model:value="searchText"
          :placeholder="t('monitoring.database.awsDynamodb.list.searchPlaceholder')"
          clearable
          style="width: 240px"
        />
        <TfoSelect
          v-model:value="regionFilter"
          :options="regionOptions"
          :placeholder="t('monitoring.database.awsDynamodb.filters.allRegions')"
          clearable
          style="width: 180px"
        />
        <TfoSelect
          v-model:value="billingModeFilter"
          :options="billingModeOptions"
          :placeholder="t('monitoring.database.awsDynamodb.filters.allBillingModes')"
          clearable
          style="width: 180px"
        />
        <NButton
          type="primary"
          @click="applyFilters"
        >
          <template #icon>
            <TfoIcon icon="carbon:filter" />
          </template>
          {{ t('common.apply') }}
        </NButton>
        <NButton @click="resetFilters">
          {{ t('monitoring.database.awsDynamodb.filters.reset') }}
        </NButton>
      </NSpace>
    </TfoCard>

    <!-- Table List -->
    <TfoDataTable
      :columns="tableColumns"
      :data="filteredRows"
      :row-key="(row: DynamoDBTable) => row.id"
      :loading="store.loading"
      :scroll-x="1140"
      size="small"
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="aws-dynamodb-tables"
      remote
      :item-count="store.totalTables"
      :page="store.pagination.page"
      :page-size="store.pagination.pageSize"
      clickable
      @update:page="onPageChange"
      @update:page-size="onPageSizeChange"
      @row-click="(row: any) => handleRowClick(row)"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-dynamodb/InstanceListView.scss"></style>

