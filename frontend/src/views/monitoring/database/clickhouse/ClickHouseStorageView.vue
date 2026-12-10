<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon } from '@/platform'
import {
  NButton,
  NDescriptions,
  NDescriptionsItem,
  NProgress,
  NSpace,
  NSpin,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbClickhouseStore } from "@/store/db-monitoring-clickhouse";
import type {
  TableCompressionInfo,
  StoragePolicy,
} from "@/types/db-monitoring-clickhouse";
import { SubViewHeader } from "./components";
import TfoCard from "@/platform/components/cards/TfoCard.vue";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useDbClickhouseStore();

const instanceId = computed(() => route.params.id as string);

function goBack() {
  router.push(`/db-monitoring/clickhouse/instances/${instanceId.value}`);
}

type CompressionColumn = DataTableColumns<TableCompressionInfo>[number] & { subtitle?: string };
type PolicyColumn = DataTableColumns<StoragePolicy>[number] & { subtitle?: string };

function formatBytes(bytes: number): string {
  if (bytes >= 1e12) return `${(bytes / 1e12).toFixed(2)} TB`;
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(2)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  return `${(bytes / 1e3).toFixed(0)} KB`;
}

const compressionColumns = computed<CompressionColumn[]>(() => [
  { title: t('monitoring.database.shared.database'), subtitle: t('monitoring.database.clickhouse.colSub.database'), key: "database", minWidth: 200 },
  { title: t('monitoring.database.shared.table'), subtitle: t('monitoring.database.clickhouse.colSub.table'), key: "table", width: 180 },
  {
    title: t('monitoring.database.clickhouse.storage.columns.compressed'),
    subtitle: t('monitoring.database.clickhouse.colSub.compressed'),
    key: "compressed_bytes",
    sorter: true,
    width: 120,
    render: (row) => formatBytes(row.compressed_bytes),
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.uncompressed'),
    subtitle: t('monitoring.database.clickhouse.colSub.uncompressed'),
    key: "uncompressed_bytes",
    sorter: true,
    width: 130,
    render: (row) => formatBytes(row.uncompressed_bytes),
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.ratio'),
    subtitle: t('monitoring.database.clickhouse.colSub.ratio'),
    key: "compression_ratio",
    sorter: true,
    width: 110,
    render: (row) => `${row.compression_ratio.toFixed(1)}x`,
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.marks'),
    subtitle: t('monitoring.database.clickhouse.colSub.marks'),
    key: "marks_bytes",
    width: 110,
    render: (row) => formatBytes(row.marks_bytes),
  },
]);

const policyColumns = computed<PolicyColumn[]>(() => [
  { title: t('monitoring.database.clickhouse.storage.columns.policy'), subtitle: t('monitoring.database.clickhouse.colSub.policy'), key: "policy_name", minWidth: 200 },
  {
    title: t('monitoring.database.clickhouse.storage.columns.volumes'),
    subtitle: t('monitoring.database.clickhouse.colSub.volumes'),
    key: "volumes",
    width: 200,
    render: (row) => row.volumes.map((v) => v.volume_name).join(", "),
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.disks'),
    subtitle: t('monitoring.database.clickhouse.colSub.disks'),
    key: "disks",
    width: 200,
    render: (row) => row.volumes.flatMap((v) => v.disks).join(", "),
  },
]);

const diskCount = computed(() => store.storage?.disks?.length ?? 0);
const totalSpace = computed(() =>
  (store.storage?.disks ?? []).reduce((sum, d) => sum + (d.total_space ?? 0), 0),
);
const freeSpace = computed(() =>
  (store.storage?.disks ?? []).reduce((sum, d) => sum + (d.free_space ?? 0), 0),
);
const compressedTableCount = computed(
  () => store.storage?.table_compression?.length ?? 0,
);

onMounted(async () => {
  await store.fetchStorage(instanceId.value);
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.clickhouse.storagePage.title')"
      :subtitle="t('monitoring.database.clickhouse.storagePage.subtitle')"
      icon="carbon:data-vis-1"
    />

    <SubViewHeader
      :title="t('monitoring.database.clickhouse.storage.title')"
      icon="carbon:save"
      @back="goBack"
    >
      <template #actions>
        <NButton
          :loading="store.loadingStorage"
          @click="store.fetchStorage(instanceId)"
        >
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>
        </NButton>
      </template>
    </SubViewHeader>

    <NSpin
      v-if="store.loadingStorage"
      size="large"
      class="flex justify-center py-20"
    />

    <template v-else-if="store.storage">
      <div class="grid grid--stats">
        <TfoStatCard
          :label="t('monitoring.database.clickhouse.storage.stats.disks')"
          :value="diskCount"
          icon="carbon:save"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.clickhouse.storage.stats.totalSpace')"
          :value="formatBytes(totalSpace)"
          icon="carbon:data-base"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.clickhouse.storage.stats.freeSpace')"
          :value="formatBytes(freeSpace)"
          icon="carbon:cloud"
          accent="success"
        />
        <TfoStatCard
          :label="t('monitoring.database.clickhouse.storage.stats.compressedTables')"
          :value="compressedTableCount"
          icon="carbon:data-table"
          accent="primary"
        />
      </div>

      <TfoCard :title="t('monitoring.database.clickhouse.storage.disks')">
        <div
          v-for="disk in store.storage.disks"
          :key="disk.name"
          class="mb-4"
        >
          <NDescriptions
            label-placement="left"
            :column="2"
          >
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskName')">
              {{ disk.name }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskType')">
              {{ disk.type }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskPath')">
              {{ disk.path }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskUsed')">
              <NSpace align="center">
                <NProgress
                  type="line"
                  :percentage="disk.used_percent"
                  :status="
                    disk.used_percent > 90
                      ? 'error'
                      : disk.used_percent > 80
                        ? 'warning'
                        : 'success'
                  "
                  style="width: 120px"
                />
                <span class="text-sm">{{ disk.used_percent.toFixed(1) }}%</span>
              </NSpace>
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskFree')">
              {{
                formatBytes(disk.free_space)
              }}
            </NDescriptionsItem>
            <NDescriptionsItem :label="t('monitoring.database.clickhouse.storage.diskTotal')">
              {{
                formatBytes(disk.total_space)
              }}
            </NDescriptionsItem>
          </NDescriptions>
        </div>
        <div
          v-if="store.storage.disks.length === 0"
          class="text-gray-400 text-sm text-center py-4 table-content"
        >
          {{ t('monitoring.database.clickhouse.storage.noDiskInfo') }}
        </div>
      </TfoCard>

      <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-storage-view"
        :title="t('monitoring.database.clickhouse.storage.tableCompression')"
        icon="carbon:data-table"
        :columns="compressionColumns"
        :scroll-x="850"
        :data="store.storage.table_compression"
        :row-key="(row: TableCompressionInfo) => `${row.database}.${row.table}`"
      />

      <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-storage-view"
        :title="t('monitoring.database.clickhouse.storage.storagePolicies')"
        icon="carbon:save"
        :columns="policyColumns"
        :scroll-x="600"
        :data="store.storage.policies"
        :row-key="(row: StoragePolicy) => row.policy_name"
      />
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseStorageView.scss"></style>

