<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon, TfoSectionCard , TfoSelect} from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import {
  NSpace,
  NSpin,
  NTag,
  NDescriptions,
  NDescriptionsItem,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbPostgresqlStore } from "@/store/db-monitoring-postgresql";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import ReplicationLagChart from "./components/ReplicationLagChart.vue";
import ReplicationTopology from "./components/ReplicationTopology.vue";
import type {
  ReplicationStandby,
  ReplicationSlot,
} from "@/types/db-monitoring-postgresql";

const { t } = useI18n();
const router = useRouter();
const store = useDbPostgresqlStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();

const selectedInstanceId = ref<string>("");
const instanceOptions = computed(() =>
  store.instances.map((inst) => ({
    label: inst.displayName || inst.name,
    value: inst.id,
  })),
);

const replicationStatus = computed(() => store.replicationStatus);

function lagSeverity(lagSec: number): "success" | "warning" | "error" {
  if (lagSec < 1) return "success";
  if (lagSec < 5) return "warning";
  return "error";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

const standbyColumns = computed<DataTableColumns<ReplicationStandby>>(() => [
  { title: t('monitoring.database.postgresql.replication.colApplication'), key: "applicationName", minWidth: 220 },
  { title: t('monitoring.database.postgresql.replication.colAddress'), key: "clientAddr", width: 150 },
  {
    title: t('monitoring.database.postgresql.replication.colState'),
    key: "state",
    width: 120,
    render: (row) =>
      h(
        NTag,
        {
          type: row.state === "streaming" ? "success" : "warning",
          size: "small",
        },
        () => row.state,
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.colWriteLag'),
    key: "writeLagSec",
    width: 110,
    render: (row) =>
      h(
        NTag,
        { type: lagSeverity(row.writeLagSec), size: "small" },
        () => `${row.writeLagSec.toFixed(3)}s`,
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.colFlushLag'),
    key: "flushLagSec",
    width: 110,
    render: (row) =>
      h(
        NTag,
        { type: lagSeverity(row.flushLagSec), size: "small" },
        () => `${row.flushLagSec.toFixed(3)}s`,
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.colReplayLag'),
    key: "replayLagSec",
    width: 110,
    render: (row) =>
      h(
        NTag,
        { type: lagSeverity(row.replayLagSec), size: "small" },
        () => `${row.replayLagSec.toFixed(3)}s`,
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.colLagBytes'),
    key: "lagBytes",
    width: 120,
    render: (row) => formatBytes(row.lagBytes),
  },
]);

const slotColumns = computed<DataTableColumns<ReplicationSlot>>(() => [
  { title: t('monitoring.database.postgresql.replication.slotName'), key: "slotName", minWidth: 220 },
  {
    title: t('monitoring.database.shared.type'),
    key: "slotType",
    width: 110,
    render: (row) =>
      h(
        NTag,
        {
          type: row.slotType === "physical" ? "info" : "warning",
          size: "small",
        },
        () => row.slotType,
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.active'),
    key: "active",
    width: 110,
    render: (row) =>
      h(NTag, { type: row.active ? "success" : "error", size: "small" }, () =>
        row.active ? t('monitoring.database.postgresql.replication.active') : t('monitoring.database.postgresql.replication.inactive'),
      ),
  },
  {
    title: t('monitoring.database.postgresql.replication.colRetainedBytes'),
    key: "retainedBytes",
    width: 140,
    render: (row) => {
      const bytes = row.retainedBytes;
      if (bytes === 0)
        return h(NTag, { type: "success", size: "small" }, () => "0 B");
      if (bytes > 1024 * 1024 * 1024)
        return h(NTag, { type: "error", size: "small" }, () =>
          formatBytes(bytes),
        );
      return h(NTag, { type: "warning", size: "small" }, () =>
        formatBytes(bytes),
      );
    },
  },
]);

async function loadReplication() {
  if (!selectedInstanceId.value) return;
  await store.fetchReplication(selectedInstanceId.value);
}

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    selectedInstanceId.value = store.instances[0].id;
    await loadReplication();
  }
});

onTimeRangeChange(() => {
  loadReplication();
});
</script>

<template>
  <div class="dbm-page">
    <TfoPageHeader
      :title="t('monitoring.database.postgresql.replicationPage.title')"
      :subtitle="t('monitoring.database.postgresql.replicationPage.subtitle')"
      icon="carbon:replicate"
    />

    <TfoSectionCard
      :title="t('monitoring.database.postgresql.detail.tabReplication')"
      icon="carbon:replicate"
    >
      <template #actions>
        <TfoSelect
          v-model:value="selectedInstanceId"
          :options="instanceOptions"
          style="width: 250px"
          @update:value="loadReplication"
        />
      </template>
    </TfoSectionCard>

    <NSpin
      v-if="store.loadingReplication"
      size="large"
      class="flex justify-center py-20"
    />

    <template v-else-if="replicationStatus">
      <TfoSectionCard
        :title="t('monitoring.database.postgresql.replication.replicationTopology')"
        icon="carbon:network-topology"
      >
        <ReplicationTopology :replication="replicationStatus" />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.replication.replicationLag')"
        icon="carbon:chart-line-data"
      >
        <ReplicationLagChart :instance-id="selectedInstanceId" />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.replication.slotStatus')"
        icon="carbon:plug"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ replicationStatus.slots.length }}</span> {{ t('monitoring.database.postgresql.replication.slotsLower') }}</span>
        </template>
          <div class="slot-grid">
            <div
              v-for="slot in replicationStatus.slots"
              :key="slot.slotName"
              class="slot-card"
            >
              <NSpace
                align="center"
                justify="space-between"
              >
                <span class="font-medium text-sm">{{ slot.slotName }}</span>
                <NTag
                  :type="slot.active ? 'success' : 'error'"
                  size="small"
                >
                  {{ slot.active ? t('monitoring.database.postgresql.replication.active') : t('monitoring.database.postgresql.replication.inactive') }}
                </NTag>
              </NSpace>
              <NSpace
                size="small"
                class="mt-2"
              >
                <NTag
                  :type="slot.slotType === 'physical' ? 'info' : 'warning'"
                  size="small"
                >
                  {{ slot.slotType }}
                </NTag>
                <NTag
                  :type="
                    slot.retainedBytes > 1024 * 1024 * 1024
                      ? 'error'
                      : slot.retainedBytes > 0
                        ? 'warning'
                        : 'success'
                  "
                  size="small"
                >
                  {{ formatBytes(slot.retainedBytes) }}
                </NTag>
              </NSpace>
            </div>
          </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.replication.standbyServers')"
        icon="carbon:server-proxy"
      >
        <div
          v-if="replicationStatus.standbys.length === 0"
          class="text-center text-gray-400 py-8 table-content"
        >
          {{ t('monitoring.database.postgresql.replication.noStandbyServers') }}
        </div>
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'postgresql-replication-view'"
          v-else
          :scroll-x="940"
          :columns="standbyColumns"
          :data="replicationStatus.standbys"
          :row-key="(row: ReplicationStandby) => row.applicationName"
          size="small"
        />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.postgresql.replication.replicationSlots')"
        icon="carbon:plug"
      >
        <div class="table-content">
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'postgresql-replication-view'"
            :scroll-x="580"
            :columns="slotColumns"
            :data="replicationStatus.slots"
            :row-key="(row: ReplicationSlot) => row.slotName"
            size="small"
          />
        </div>
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/ReplicationView.scss"></style>
