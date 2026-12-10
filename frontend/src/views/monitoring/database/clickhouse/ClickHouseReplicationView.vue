<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon } from '@/platform'
import {
  NButton,
  NTag,
  NSpin,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbClickhouseStore } from "@/store/db-monitoring-clickhouse";
import type { ReplicaStatusInfo } from "@/types/db-monitoring-clickhouse";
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

type ReplicaColumn = DataTableColumns<ReplicaStatusInfo>[number] & { subtitle?: string };

const healthColor = (h: string) => {
  if (h === "healthy") return "success";
  if (h === "lagging") return "warning";
  if (h === "readonly" || h === "expired") return "error";
  return "default";
};

const columns = computed<ReplicaColumn[]>(() => [
  { title: t('monitoring.database.shared.database'), subtitle: t('monitoring.database.clickhouse.colSub.database'), key: "database", minWidth: 200 },
  { title: t('monitoring.database.shared.table'), subtitle: t('monitoring.database.clickhouse.colSub.table'), key: "table", width: 180 },
  { title: t('monitoring.database.clickhouse.replication.columns.replica'), subtitle: t('monitoring.database.clickhouse.colSub.replica'), key: "replica_name", width: 130 },
  {
    title: t('monitoring.database.clickhouse.replication.columns.leader'),
    subtitle: t('monitoring.database.clickhouse.colSub.leader'),
    key: "is_leader",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: row.is_leader ? "success" : "default", size: "small" },
        () => (row.is_leader ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')),
      ),
  },
  {
    title: t('monitoring.database.clickhouse.replication.columns.readonly'),
    subtitle: t('monitoring.database.clickhouse.colSub.readonly'),
    key: "is_readonly",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: row.is_readonly ? "error" : "default", size: "small" },
        () => (row.is_readonly ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')),
      ),
  },
  {
    title: t('monitoring.database.clickhouse.replication.columns.delay'),
    subtitle: t('monitoring.database.clickhouse.colSub.delay'),
    key: "absolute_delay",
    sorter: true,
    width: 110,
    render: (row) => `${row.absolute_delay.toFixed(1)}s`,
  },
  { title: t('monitoring.database.clickhouse.replication.columns.queue'), subtitle: t('monitoring.database.clickhouse.colSub.queue'), key: "queue_size", sorter: true, width: 110 },
  { title: t('monitoring.database.clickhouse.replication.columns.inserts'), subtitle: t('monitoring.database.clickhouse.colSub.inserts'), key: "inserts_in_queue", width: 110 },
  { title: t('monitoring.database.clickhouse.replication.columns.merges'), subtitle: t('monitoring.database.clickhouse.colSub.merges'), key: "merges_in_queue", width: 110 },
  { title: t('monitoring.database.clickhouse.replication.columns.future'), subtitle: t('monitoring.database.clickhouse.colSub.future'), key: "future_parts", width: 110 },
  {
    title: t('monitoring.database.clickhouse.replication.columns.totalActive'),
    subtitle: t('monitoring.database.clickhouse.colSub.totalActive'),
    key: "replicas",
    width: 130,
    render: (row) => `${row.active_replicas}/${row.total_replicas}`,
  },
  {
    title: t('monitoring.database.clickhouse.replication.columns.health'),
    subtitle: t('monitoring.database.clickhouse.colSub.health'),
    key: "health",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: healthColor(row.health), size: "small" },
        () => row.health,
      ),
  },
]);

const unhealthyCount = computed(
  () =>
    (store.replication?.replicas ?? []).filter((r) => r.health !== "healthy")
      .length,
);
const totalReplicas = computed(
  () => (store.replication?.replicas ?? []).length,
);
const maxLag = computed(() => {
  const replicas = store.replication?.replicas ?? [];
  if (replicas.length === 0) return 0;
  return Math.max(...replicas.map((r) => r.absolute_delay));
});

onMounted(async () => {
  await Promise.all([
    store.fetchReplication(instanceId.value),
    store.fetchCluster(instanceId.value),
  ]);
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.clickhouse.replicationPage.title')"
      :subtitle="t('monitoring.database.clickhouse.replicationPage.subtitle')"
      icon="carbon:replicate"
    />

    <SubViewHeader
      :title="t('monitoring.database.clickhouse.replication.title')"
      icon="carbon:replicate"
      @back="goBack"
    >
      <template #actions>
        <NButton
          :loading="store.loadingReplication"
          @click="store.fetchReplication(instanceId)"
        >
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>
        </NButton>
      </template>
    </SubViewHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.replication.totalReplicas')"
        :value="totalReplicas"
        icon="carbon:replicate"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.replication.healthy')"
        :value="Math.max(totalReplicas - unhealthyCount, 0)"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.replication.unhealthy')"
        :value="unhealthyCount"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.replication.maxLag')"
        :value="maxLag.toFixed(1)"
        unit="s"
        icon="carbon:time"
        accent="error"
      />
    </div>

    <NSpin
      v-if="store.loadingReplication"
      size="large"
      class="flex justify-center py-20"
    />

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-replication-view"
      v-else
      :title="t('monitoring.database.clickhouse.replication.queueStatus')"
      icon="carbon:replicate"
      :columns="columns"
      :scroll-x="1550"
      :data="store.replication?.replicas ?? []"
      :row-key="(row: ReplicaStatusInfo) => `${row.database}.${row.table}.${row.replica_name}`"
    />

    <TfoCard
      v-if="store.cluster"
      :title="t('monitoring.database.clickhouse.replication.clusterTopology')"
    >
      <NSpin
        v-if="store.loadingCluster"
        size="small"
      />
      <template v-else>
        <div
          v-for="shard in store.cluster.shards"
          :key="shard.shard_num"
          class="mb-4"
        >
          <div class="text-sm font-medium mb-2 table-content">
            {{ t('monitoring.database.clickhouse.replication.shard', { num: shard.shard_num, weight: shard.shard_weight }) }}
          </div>
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-replication-view"
            :columns="([
              { title: t('monitoring.database.clickhouse.replication.columns.replicaNum'), subtitle: t('monitoring.database.clickhouse.colSub.replicaNum'), key: 'replica_num', width: 110 },
              { title: t('monitoring.database.shared.host'), subtitle: t('monitoring.database.clickhouse.colSub.host'), key: 'host_name', minWidth: 200 },
              { title: t('monitoring.database.clickhouse.replication.columns.address'), subtitle: t('monitoring.database.clickhouse.colSub.address'), key: 'host_address', width: 150 },
              { title: t('monitoring.database.clickhouse.replication.columns.port'), subtitle: t('monitoring.database.clickhouse.colSub.port'), key: 'port', width: 110 },
              {
                title: t('monitoring.database.clickhouse.replication.columns.local'),
                subtitle: t('monitoring.database.clickhouse.colSub.local'),
                key: 'is_local',
                width: 120,
                render: (r: any) =>
                  h(
                    NTag,
                    { type: r.is_local ? 'success' : 'default', size: 'small' },
                    () => (r.is_local ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')),
                  ),
              },
              { title: t('monitoring.database.clickhouse.replication.columns.errors'), subtitle: t('monitoring.database.clickhouse.colSub.errors'), key: 'errors_count', width: 120 },
            ] as any)"
            :data="shard.replicas"
            :row-key="(r: any) => `${shard.shard_num}-${r.replica_num}`"
            :scroll-x="810"
          />
        </div>
      </template>
    </TfoCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseReplicationView.scss"></style>

