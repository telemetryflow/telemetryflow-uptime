<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  NCard,
  NSpace,
  NButton,
  NModal,
  NText,
  useMessage,
} from 'naive-ui';
import { TfoStatCard, TfoHealthDonut, TfoSectionCard , TfoForm,TfoFormItem,TfoTextInput,TfoSelect} from '@/platform'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoCard from '@/platform/components/cards/TfoCard.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const router = useRouter();
const { t } = useI18n();
const message = useMessage();
const store = useDbAwsRdsAuroraStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances(['aurora-mysql', 'aurora-postgresql']);

const firstInstanceId = computed(() =>
  store.clusters[0]?.id || '',
);
const collapsedMetrics = ref(false);

const healthSegments = computed(() => [
  { label: t('monitoring.database.awsRdsAurora.overview.healthy'), value: store.healthyClusterCount, color: '#18a058' },
  { label: t('monitoring.database.awsRdsAurora.overview.warning'), value: store.warningClusterCount, color: '#f0a020' },
  { label: t('monitoring.database.awsRdsAurora.overview.critical'), value: store.criticalClusterCount, color: '#d03050' },
]);

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.clusters;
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

const engineFilter = ref('');
const statusFilter = ref('');

const STAT_PANEL_IDS = ['DBM20501', 'DBM20503', 'DBM20504', 'DBM20505'];
const statValueMap: StatPanelValueMap = {
  DBM20501: computed(() => store.overview?.totalInstances ?? store.clusters.length),
  DBM20503: computed(() => store.healthyClusterCount),
  DBM20504: computed(() => store.warningClusterCount),
  DBM20505: computed(() => store.criticalClusterCount),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const showRegisterModal = ref(false);
const registerForm = ref({
  clusterIdentifier: '',
  region: 'us-east-1',
  engineType: 'aurora-mysql',
});

const engineOptions = computed(() => [
  { label: t('monitoring.database.shared.allEngines'), value: '' },
  { label: 'Aurora MySQL', value: 'aurora-mysql' },
  { label: 'Aurora PostgreSQL', value: 'aurora-postgresql' },
]);

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.allStatus'), value: '' },
  { label: t('monitoring.database.shared.available'), value: 'available' },
  { label: t('monitoring.database.shared.modifying'), value: 'modifying' },
  { label: t('monitoring.database.shared.failed'), value: 'failed' },
]);

const regionOptions = [
  { label: 'US East (N. Virginia)', value: 'us-east-1' },
  { label: 'US West (Oregon)', value: 'us-west-2' },
  { label: 'EU (Ireland)', value: 'eu-west-1' },
  { label: 'EU (Frankfurt)', value: 'eu-central-1' },
  { label: 'AP (Singapore)', value: 'ap-southeast-3' },
  { label: 'AP (Tokyo)', value: 'ap-northeast-1' },
];

const engineTypeOptions = [
  { label: 'Aurora MySQL', value: 'aurora-mysql' },
  { label: 'Aurora PostgreSQL', value: 'aurora-postgresql' },
];

const filteredClusters = computed(() => {
  return store.clusters.filter(c => {
    if (engineFilter.value && c.engineType !== engineFilter.value) return false;
    if (statusFilter.value && c.clusterStatus !== statusFilter.value) return false;
    return true;
  });
});

function statusTagType(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading', 'restoring'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

function engineTagType(engine: string): 'info' | 'success' {
  return engine === 'aurora-mysql' ? 'info' : 'success';
}

function goToCluster(id: string) {
  router.push({ name: 'DbInventoryDetail', params: { id } });
}

function goToInstanceList() {
  router.push('/db-monitoring/aws-rds-aurora/clusters');
}

async function handleRegister() {
  if (!registerForm.value.clusterIdentifier) {
    message.warning(t('monitoring.database.awsRdsAurora.overview.identifierRequired'));
    return;
  }
  try {
    await store.registerCluster({
      clusterIdentifier: registerForm.value.clusterIdentifier,
      region: registerForm.value.region,
      engineType: registerForm.value.engineType,
      organizationId: 'a0000000-0000-0000-0000-000000000001',
    });
    message.success(t('monitoring.database.awsRdsAurora.overview.registrationInitiated'));
    showRegisterModal.value = false;
    registerForm.value.clusterIdentifier = '';
    await store.fetchClusters();
  } catch {
    message.error(t('monitoring.database.awsRdsAurora.overview.registrationFailed'));
  }
}

onMounted(async () => {
  await Promise.all([
    store.fetchOverview(),
    store.fetchClusters(),
  ]);
});
</script>

<template>
  <div class="page">
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:cloud"
      :title="t('monitoring.database.awsRdsAurora.overview.emptyTitle')"
      :subtitle="t('monitoring.database.awsRdsAurora.overview.emptySubtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader :title="t('monitoring.database.awsRdsAurora.overview.pageTitle')">
        <template #actions>
          <NSpace>
            <NButton
              type="primary"
              @click="showRegisterModal = true"
            >
              <template #icon>
                <TfoIcon icon="carbon:add-alt" />
              </template>
              {{ t('monitoring.database.awsRdsAurora.overview.registerCluster') }}
            </NButton>
            <NButton @click="goToInstanceList">
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('monitoring.database.awsRdsAurora.overview.allClusters') }}
            </NButton>
          </NSpace>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'primary'"
          :unit="panel.unit"
        />
      </div>

      <DbInstanceFilter :engine-type="['aurora-mysql', 'aurora-postgresql']" />

      <!-- Filters -->
      <TfoCard
        :title="t('monitoring.database.shared.filters')"
        icon="carbon:filter"
      >
        <template #actions>
          <NSpace :size="16">
            <NText
              depth="3"
              class="text-xs"
            >
              {{ t('monitoring.database.shared.serverless') }}: <strong>{{ store.serverlessClusterCount }}</strong>
            </NText>
            <NText
              depth="3"
              class="text-xs"
            >
              {{ t('monitoring.database.shared.global') }}: <strong>{{ store.globalClusterCount }}</strong>
            </NText>
            <NText
              depth="3"
              class="text-xs"
            >
              {{ t('monitoring.database.awsRdsAurora.overview.totalInstances') }}: <strong>{{ store.totalInstanceCount }}</strong>
            </NText>
          </NSpace>
        </template>
        <NSpace
          align="center"
          :size="12"
        >
          <NText
            depth="3"
            class="text-sm"
          >
            {{ t('monitoring.database.awsRdsAurora.overview.filterLabel') }}
          </NText>
          <TfoSelect
            v-model:value="engineFilter"
            :options="engineOptions"
            style="width: 160px"
          />
          <TfoSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            style="width: 140px"
          />
        </NSpace>
      </TfoCard>

      <!-- Fleet Health Grid -->
      <TfoSectionCard
        :title="t('monitoring.database.shared.clusters')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ filteredClusters.length }}</span> {{ t('monitoring.database.shared.clustersLower') }}</span>
        </template>
          <div
            v-if="filteredClusters.length > 0"
            class="fleet-grid"
          >
            <TfoCard
              v-for="cluster in filteredClusters"
              :key="cluster.id"
              hoverable
              class="cluster-card"
              @click="goToCluster(cluster.id)"
            >
              <NSpace
                vertical
                :size="10"
              >
                <NSpace
                  justify="space-between"
                  align="center"
                >
                  <NSpace
                    align="center"
                    :size="8"
                  >
                    <TfoIcon
                      :icon="cluster.engineType === 'aurora-mysql' ? 'carbon:data-base' : 'carbon:data-base'"
                      width="20"
                    />
                    <span class="cluster-name">{{ cluster.clusterIdentifier }}</span>
                  </NSpace>
                  <TfoBadge
                    :variant="statusTagType(cluster.clusterStatus)"
                  >
                    {{ cluster.clusterStatus }}
                  </TfoBadge>
                </NSpace>

                <NSpace :size="6">
                  <TfoBadge
                    :variant="engineTagType(cluster.engineType)"
                  >
                    {{ cluster.engineType === 'aurora-mysql' ? 'MySQL' : 'PostgreSQL' }}
                  </TfoBadge>
                  <TfoBadge
                    v-if="cluster.isServerlessV2"
                    variant="warning"
                  >
                    {{ t('monitoring.database.shared.serverless') }}
                  </TfoBadge>
                  <TfoBadge
                    v-if="cluster.isGlobalDatabase"
                    variant="info"
                  >
                    {{ t('monitoring.database.shared.global') }}
                  </TfoBadge>
                </NSpace>

                <NSpace :size="16">
                  <div class="cluster-stat">
                    <span class="cluster-stat-label">{{ t('monitoring.database.shared.region') }}</span>
                    <span class="cluster-stat-value">{{ cluster.availabilityZones[0]?.replace(/[a-z]$/, '') || '--' }}</span>
                  </div>
                  <div class="cluster-stat">
                    <span class="cluster-stat-label">{{ t('monitoring.database.shared.instances') }}</span>
                    <span class="cluster-stat-value">{{ cluster.instanceCount }}</span>
                  </div>
                  <div class="cluster-stat">
                    <span class="cluster-stat-label">{{ t('monitoring.database.shared.version') }}</span>
                    <span class="cluster-stat-value cluster-stat-version">{{ cluster.engineVersion }}</span>
                  </div>
                </NSpace>
              </NSpace>
            </TfoCard>
          </div>
          <TfoCard v-else>
            <div class="text-center py-8 text-gray-400">
              {{ t('monitoring.database.awsRdsAurora.overview.noClustersMatch') }}
            </div>
          </TfoCard>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.shared.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.shared.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.clusters')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.clusters')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.awsRdsAurora.overview.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">60</span> {{ t('monitoring.database.shared.charts') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="aurora-mysql"
        />
      </TfoSectionCard>

      <!-- Register Modal -->
      <NModal
        v-model:show="showRegisterModal"
        preset="dialog"
        :title="t('monitoring.database.awsRdsAurora.overview.registerModalTitle')"
        :positive-text="t('monitoring.database.awsRdsAurora.overview.register')"
        :negative-text="t('common.cancel')"
        :loading="store.submitting"
        @positive-click="handleRegister"
      >
        <TfoForm
          label-placement="left"
          label-width="140"
        >
          <TfoFormItem :label="t('monitoring.database.awsRdsAurora.overview.clusterIdentifier')">
            <TfoTextInput
              v-model:value="registerForm.clusterIdentifier"
              :placeholder="t('monitoring.database.awsRdsAurora.overview.clusterIdentifierPlaceholder')"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.shared.region')">
            <TfoSelect
              v-model:value="registerForm.region"
              :options="regionOptions"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('monitoring.database.awsRdsAurora.overview.engineTypeLabel')">
            <TfoSelect
              v-model:value="registerForm.engineType"
              :options="engineTypeOptions"
            />
          </TfoFormItem>
        </TfoForm>
      </NModal>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/OverviewView.scss"></style>
