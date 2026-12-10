<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NSpace,
  NText,
} from "naive-ui";
import { TfoIcon, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import DbMetricsRenderer from "@/components/db-monitoring/DbMetricsRenderer.vue";
import { useDbMongodbCommunityStore } from "@/store/db-monitoring-mongodb-community";
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from "@/composables/useDbEngineInstances";
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbMongodbCommunityStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('mongodb');

const STAT_PANEL_IDS = ['DBM20801', 'DBM20802', 'DBM20803', 'DBM20804'];
const statValueMap: StatPanelValueMap = {
  DBM20801: computed(() => store.summary?.totalInstances ?? 0),
  DBM20802: computed(() => store.summary?.healthyInstances ?? 0),
  DBM20803: computed(() => store.summary?.warningInstances ?? 0),
  DBM20804: computed(() => store.summary?.criticalInstances ?? 0),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const firstInstanceId = computed(() => store.instances[0]?.id || '');
const collapsedMetrics = ref(false);

const healthSegments = computed(() => [
  { label: t('monitoring.database.mongodbCommunity.healthy'), value: store.summary?.healthyInstances ?? 0, color: '#18a058' },
  { label: t('monitoring.database.mongodbCommunity.warning'), value: store.summary?.warningInstances ?? 0, color: '#f0a020' },
  { label: t('monitoring.database.mongodbCommunity.critical'), value: store.summary?.criticalInstances ?? 0, color: '#d03050' },
]);

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.instances;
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

onMounted(async () => {
  await store.fetchSummary();
});

function goToInstances() {
  router.push({ name: "DbMongodbCommunityInstances" });
}

function goToReplicaSets() {
  router.push({ name: "DbMongodbCommunityReplicaSet" });
}

function goToQueryAnalytics() {
  router.push({ name: "DbMongodbCommunityQueryAnalytics" });
}

function goToCollections() {
  router.push({ name: "DbMongodbCommunityCollections" });
}

function goToInstance(id: string) {
  router.push({ name: "DbInventoryDetail", params: { id } });
}

const instanceColumns = computed<any[]>(() => [
  { title: t("monitoring.database.mongodbCommunity.colAddress"), subtitle: t("monitoring.database.mongodbCommunity.colSub.instanceAddress"), key: "instanceAddress", minWidth: 220, ellipsis: { tooltip: true } },
  { title: t("monitoring.database.mongodbCommunity.colReplicaSet"), subtitle: t("monitoring.database.mongodbCommunity.colSub.replicaSet"), key: "replicaSet", width: 150 },
  { title: t("monitoring.database.mongodbCommunity.colState"), subtitle: t("monitoring.database.mongodbCommunity.colSub.memberState"), key: "memberState", width: 130 },
  { title: t("monitoring.database.mongodbCommunity.colVersion"), subtitle: t("monitoring.database.mongodbCommunity.colSub.mongodbVersion"), key: "mongodbVersion", width: 150 },
  {
    title: t("monitoring.database.mongodbCommunity.colStatus"),
    subtitle: t("monitoring.database.mongodbCommunity.colSub.status"),
    key: "status",
    width: 130,
    render(row: any) {
      const type =
        row.status === "healthy"
          ? "success"
          : row.status === "warning"
            ? "warning"
            : "error";
      return h(TfoBadge, { variant: type }, { default: () => row.status });
    },
  },
]);

import { h } from "vue";
</script>

<template>
  <div>
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:data-base"
      :title="t('monitoring.database.mongodbCommunity.emptyTitle')"
      :subtitle="t('monitoring.database.mongodbCommunity.emptySubtitle')"
      :action-label="t('monitoring.database.mongodbCommunity.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <div
      v-else
      class="page"
    >
      <TfoPageHeader :title="t('monitoring.database.mongodbCommunity.pageTitle')">
        <template #actions>
          <n-space>
          <n-button @click="goToReplicaSets">
            <template #icon>
              <TfoIcon icon="carbon:replicate" />
            </template>
            {{ t('monitoring.database.mongodbCommunity.replicaSets') }}
          </n-button>
          <n-button @click="goToQueryAnalytics">
            <template #icon>
              <TfoIcon icon="carbon:query" />
            </template>
            {{ t('monitoring.database.mongodbCommunity.queryAnalytics') }}
          </n-button>
          <n-button @click="goToCollections">
            <template #icon>
              <TfoIcon icon="carbon:table" />
            </template>
            {{ t('monitoring.database.mongodbCommunity.collections') }}
          </n-button>
          <n-button
            type="primary"
            @click="goToInstances"
          >
            <template #icon>
              <TfoIcon icon="carbon:data-base" />
            </template>
            {{ t('monitoring.database.mongodbCommunity.viewInstances') }}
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
      </div>

      <DbInstanceFilter engine-type="mongodb" />

      <TfoSectionCard
        :title="t('monitoring.database.mongodbCommunity.tableInstances')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.mongodbCommunity.instancesLower') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
            :scroll-x="780"
            :columns="instanceColumns"
            :data="store.instances"
            clickable
            @row-click="(row: any) => goToInstance(row.id)"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.mongodbCommunity.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.mongodbCommunity.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="loading"
            :total-label="t('monitoring.database.mongodbCommunity.tableInstances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.mongodbCommunity.tableInstances')"
          />
        </div>
      </TfoSectionCard>

      <TfoCard
        :title="t('monitoring.database.mongodbCommunity.clusterInfo')"
        icon="carbon:replicate"
      >
        <div class="charts-grid-2">
          <tfo-card :title="t('monitoring.database.mongodbCommunity.replicaSets')">
            <n-space vertical>
              <n-text>{{ t('monitoring.database.mongodbCommunity.total') }}: {{ store.summary?.totalReplicaSets ?? 0 }}</n-text>
              <n-text type="success">
                {{ t('monitoring.database.mongodbCommunity.healthyLabel') }}: {{ store.summary?.healthyReplicaSets ?? 0 }}
              </n-text>
            </n-space>
          </tfo-card>
          <tfo-card :title="t('monitoring.database.mongodbCommunity.quickStats')">
            <n-space vertical>
              <n-text>{{ t('monitoring.database.mongodbCommunity.engine') }}: WiredTiger</n-text>
              <n-text>{{ t('monitoring.database.mongodbCommunity.versionRange') }}: 7.0.x</n-text>
            </n-space>
          </tfo-card>
        </div>
      </TfoCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.mongodbCommunity.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">45</span> {{ t('monitoring.database.mongodbCommunity.chartsLower') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          :db-type="'mongodb'"
        />
      </TfoSectionCard>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mongodb-community/MongodbCommunityOverviewView.scss"></style>
