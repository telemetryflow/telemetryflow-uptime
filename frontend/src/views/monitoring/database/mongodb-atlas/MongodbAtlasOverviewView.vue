<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NGrid,
  NGi,
  NButton,
  NSpace,
  NStatistic,
  NTag,
  NText,
  useMessage,
} from "naive-ui";
import { TfoIcon, TfoPageHeader, TfoTableActionMenu, TfoHealthDonut, TfoSectionCard , TfoCard} from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import { useDbMongodbAtlasStore } from "@/store/db-monitoring-mongodb-atlas";
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from "@/composables/useDbEngineInstances";
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring';
import { timeCell } from '@/platform';

const router = useRouter();
const store = useDbMongodbAtlasStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('mongodb-atlas');
const message = useMessage();
const { t } = useI18n();

const firstInstanceId = computed(() =>
  store.connections[0]?.id || '',
);
const collapsedMetrics = ref(false);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const healthSegments = computed(() => [
  { label: t('monitoring.database.shared.status.healthy'), value: store.overviewStats?.healthyClusters ?? 0, color: '#18a058' },
  { label: t('monitoring.database.shared.status.warning'), value: store.overviewStats?.warningClusters ?? 0, color: '#f0a020' },
  { label: t('monitoring.database.shared.status.critical'), value: store.overviewStats?.criticalClusters ?? 0, color: '#d03050' },
]);

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.connections;
  const useEnv = list.some((i: any) => i.environment);
  const field = useEnv ? 'environment' : 'provider';
  const counts = new Map<string, number>();
  for (const inst of list) {
    const key = String((inst as any)[field] || '—');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value], idx) => ({
    label,
    value,
    color: ENV_COLORS[idx % ENV_COLORS.length],
  }));
});

const STAT_PANEL_IDS = ['DBM20701', 'DBM20702', 'DBM20703', 'DBM20704', 'DBM20705'];
const statValueMap: StatPanelValueMap = {
  DBM20701: computed(() => store.overviewStats?.totalConnections ?? 0),
  DBM20702: computed(() => store.overviewStats?.activeConnections ?? 0),
  DBM20703: computed(() => store.overviewStats?.totalClusters ?? 0),
  DBM20704: computed(() => store.overviewStats?.healthyClusters ?? 0),
  DBM20705: computed(() => store.overviewStats?.openAlerts ?? 0),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

onMounted(async () => {
  await Promise.all([store.fetchOverview(), store.fetchConnections()]);
});

function goToConnections() {
  router.push({ name: "DbMongodbAtlasInstances" });
}

function goToConnectionDetail(id: string) {
  router.push({ name: "DbInventoryDetail", params: { id } });
}

function goToCreateConnection() {
  router.push({ name: "DbMongodbAtlasInstanceCreate" });
}

async function handleDelete(id: string) {
  await store.deleteConnection(id);
  message.success(t("monitoring.database.mongodbAtlas.msg.connectionDeleted"));
}

async function handleSync(id: string) {
  await store.syncClusters(id);
  if (store.syncResult) {
    message.success(t("monitoring.database.mongodbAtlas.msg.clustersSynced", { count: store.syncResult.synced }));
  }
}

function handleRowAction(key: string, row: any) {
  if (key === "qan") {
    qanDrawerInstance.value = row;
    qanDrawerShow.value = true;
  } else if (key === "view") {
    goToConnectionDetail(row.id);
  } else if (key === "sync") {
    handleSync(row.id);
  } else if (key === "delete") {
    handleDelete(row.id);
  }
}

const connectionColumns = computed(() => [
  { title: t("monitoring.database.mongodbAtlas.columns.name"), subtitle: t("monitoring.database.mongodbAtlas.colSub.name"), key: "name", minWidth: 220, ellipsis: { tooltip: true } },
  { title: t("monitoring.database.mongodbAtlas.columns.projectId"), subtitle: t("monitoring.database.mongodbAtlas.colSub.atlasGroupId"), key: "atlasGroupId", width: 200, ellipsis: { tooltip: true } },
  {
    title: t("monitoring.database.mongodbAtlas.columns.clusters"),
    subtitle: t("monitoring.database.mongodbAtlas.colSub.clusterCount"),
    key: "clusterCount",
    width: 120,
    align: "center" as const,
    render: (row: any) => row.clusterCount ?? 0,
  },
  {
    title: t("monitoring.database.mongodbAtlas.columns.status"),
    subtitle: t("monitoring.database.mongodbAtlas.colSub.status"),
    key: "status",
    width: 120,
    render(row: any) {
      const typeMap: Record<string, 'success' | 'error' | 'warning' | 'info' | 'default'> = {
        active: "success",
        error: "error",
        disabled: "default",
      };
      return h(
        NTag,
        { type: typeMap[row.status] || "default", size: "small" },
        { default: () => row.status },
      );
    },
  },
  {
    title: t("monitoring.database.mongodbAtlas.columns.lastSync"),
    subtitle: t("monitoring.database.mongodbAtlas.colSub.lastSyncAt"),
    key: "lastSyncAt",
    width: 180,
    render: (row: any) =>
      row.lastSyncAt
        ? timeCell(row.lastSyncAt)
        : t("monitoring.database.shared.never"),
  },
  {
    title: t("monitoring.database.mongodbAtlas.columns.action"),
    key: "actions",
    align: "center" as const,
    width: 100,
    render(row: any) {
      return h(TfoTableActionMenu, {
        actions: [
          { key: "qan", label: t("monitoring.database.mongodbAtlas.actions.qan"), icon: "carbon:search" },
          { key: "view", label: t("monitoring.database.shared.view"), icon: "carbon:magnify" },
          { key: "sync", label: t("monitoring.database.mongodbAtlas.actions.sync"), icon: "carbon:renew" },
          { type: "divider" },
          { key: "delete", label: t("monitoring.database.shared.delete"), icon: "carbon:trash-can", danger: true },
        ],
        onAction: (key: string) => handleRowAction(key, row),
      });
    },
  },
]);
</script>

<template>
  <div>
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:cloud"
      :title="t('monitoring.database.mongodbAtlas.overview.emptyTitle')"
      :subtitle="t('monitoring.database.mongodbAtlas.overview.emptySubtitle')"
      :action-label="t('monitoring.database.mongodbAtlas.overview.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <div
      v-else
      class="page"
    >
      <TfoPageHeader
        :title="t('monitoring.database.mongodbAtlas.overview.pageTitle')"
        icon="cloud"
      >
        <template #actions>
          <n-space>
            <n-button @click="goToConnections">
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('monitoring.database.mongodbAtlas.overview.allConnections') }}
            </n-button>
            <n-button
              type="primary"
              @click="goToCreateConnection"
            >
              <template #icon>
                <TfoIcon icon="carbon:add" />
              </template>
              {{ t('monitoring.database.mongodbAtlas.addConnection') }}
            </n-button>
          </n-space>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="panel.color === 'purple' ? 'primary' : (panel.color ?? 'primary')"
          :unit="panel.unit"
        />
        <TfoStatCard
          :label="t('monitoring.database.mongodbAtlas.overview.stat.warningClusters')"
          :value="store.overviewStats?.warningClusters ?? 0"
          icon="carbon:warning"
          accent="warning"
        />
        <TfoStatCard
          :label="t('monitoring.database.mongodbAtlas.overview.stat.criticalClusters')"
          :value="store.overviewStats?.criticalClusters ?? 0"
          icon="carbon:warning-alt"
          accent="error"
        />
        <TfoStatCard
          :label="t('monitoring.database.mongodbAtlas.overview.stat.inactiveConnections')"
          :value="Math.max((store.overviewStats?.totalConnections ?? 0) - (store.overviewStats?.activeConnections ?? 0), 0)"
          icon="carbon:connection-signal-off"
          accent="primary"
        />
      </div>

      <DbInstanceFilter engine-type="mongodb-atlas" />

      <TfoSectionCard
        :title="t('monitoring.database.mongodbAtlas.overview.atlasConnections')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.connections.length }}</span> {{ t('monitoring.database.mongodbAtlas.overview.connectionsSuffix') }}</span>
          <n-button
            type="primary"
            @click="goToCreateConnection"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.mongodbAtlas.addConnection') }}
          </n-button>
        </template>
        <div class="table-content">
          <TfoDataTable
            :scroll-x="940"
            :columns="connectionColumns"
            :data="store.connections"
            :row-key="(row: any) => row.id"
            :loading="store.loading"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.mongodbAtlas.overview.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.mongodbAtlas.overview.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.mongodbAtlas.overview.clustersLabel')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.mongodbAtlas.overview.clustersLabel')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.mongodbAtlas.overview.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">40</span> {{ t('monitoring.database.mongodbAtlas.overview.chartsSuffix') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="mongodb-atlas"
        />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.mongodbAtlas.overview.clusterDetails')"
        icon="carbon:chart-line"
      >
        <div class="charts-grid-3">
            <tfo-card :title="t('monitoring.database.mongodbAtlas.overview.clusterHealth')">
              <n-space vertical>
                <n-text>{{ t('monitoring.database.shared.status.healthy') }}: {{ store.overviewStats?.healthyClusters ?? 0 }}</n-text>
                <n-text type="warning">
                  {{ t('monitoring.database.shared.status.warning') }}: {{ store.overviewStats?.warningClusters ?? 0 }}
                </n-text>
                <n-text type="error">
                  {{ t('monitoring.database.shared.status.critical') }}: {{ store.overviewStats?.criticalClusters ?? 0 }}
                </n-text>
              </n-space>
            </tfo-card>
            <tfo-card :title="t('monitoring.database.mongodbAtlas.overview.collectionSettings')">
              <n-space vertical>
                <n-text>{{ t('monitoring.database.mongodbAtlas.overview.defaultInterval') }}</n-text>
                <n-text>{{ t('monitoring.database.mongodbAtlas.overview.provider') }}</n-text>
                <n-text>{{ t('monitoring.database.mongodbAtlas.overview.auth') }}</n-text>
              </n-space>
            </tfo-card>
            <tfo-card :title="t('monitoring.database.mongodbAtlas.overview.quickActions')">
              <n-space vertical>
                <n-button
                  text
                  type="info"
                  @click="goToConnections"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:data-base" />
                  </template>
                  {{ t('monitoring.database.mongodbAtlas.overview.viewAllConnections') }}
                </n-button>
              </n-space>
            </tfo-card>
        </div>
      </TfoSectionCard>
    </div>
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mongodb-atlas/MongodbAtlasOverviewView.scss"></style>
