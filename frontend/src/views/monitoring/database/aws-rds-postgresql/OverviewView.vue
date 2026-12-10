<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  NCard,
  NSpace,
  NButton,
  NText,
} from 'naive-ui';
import { TfoStatCard, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { useDbAwsRdsPostgresqlStore } from '@/store/db-monitoring-aws-rds-postgresql';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbAwsRdsPostgresqlStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('rds-postgresql');

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);
const collapsedMetrics = ref(false);

const healthSegments = computed(() => {
  const list = store.instances;
  return [
    { label: t('monitoring.database.shared.healthy'), value: list.filter((i: any) => i.status === 'available').length, color: '#18a058' },
    { label: t('monitoring.database.shared.warning'), value: list.filter((i: any) => ['modifying', 'backing-up', 'upgrading', 'restoring'].includes(i.status)).length, color: '#f0a020' },
    { label: t('monitoring.database.shared.critical'), value: list.filter((i: any) => i.status === 'failed').length, color: '#d03050' },
  ];
});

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

function statusTagType(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading', 'restoring'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

function goToInstance(id: string) {
  router.push({ name: 'DbInventoryDetail', params: { id } });
}

function goToInstanceList() {
  router.push('/db-monitoring/aws-rds-postgresql/instances');
}

function goToCredentials() {
  router.push('/db-monitoring/aws-rds-postgresql/credentials');
}

function formatStorage(gb: number): string {
  if (gb >= 1024) return `${(gb / 1024).toFixed(1)} TB`;
  return `${gb} GB`;
}

const STAT_PANEL_IDS = ['DBM20411', 'DBM20412', 'DBM20413', 'DBM20414', 'DBM20415'];
const statValueMap: StatPanelValueMap = {
  DBM20411: computed(() => store.overview?.totalInstances ?? store.instances.length),
  DBM20412: computed(() => store.overview?.healthyInstances ?? 0),
  DBM20413: computed(() => store.overview?.avgCpu?.toFixed(1) ?? '--'),
  DBM20414: computed(() => store.overview?.totalConnections ?? 0),
  DBM20415: computed(() => formatStorage(store.overview?.totalStorage ?? 0)),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const warningCount = computed(() =>
  store.instances.filter((i: any) => ['modifying', 'backing-up', 'upgrading', 'restoring', 'failed'].includes(i.status)).length,
);
const multiAzCount = computed(() =>
  store.instances.filter((i: any) => i.multiAz).length,
);
const replicaCount = computed(() =>
  store.instances.filter((i: any) => i.readReplicaSourceIdentifier).length,
);

onMounted(async () => {
  await store.refreshAll();
  store.startAutoRefresh(60_000);
});

onUnmounted(() => {
  store.stopAutoRefresh();
});
</script>

<template>
  <div class="page">
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:cloud"
      :title="t('monitoring.database.awsRdsPostgresql.emptyTitle')"
      :subtitle="t('monitoring.database.awsRdsPostgresql.emptySubtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader :title="t('monitoring.database.awsRdsPostgresql.title')">
        <template #actions>
          <NSpace>
            <NButton
              type="primary"
              @click="goToCredentials"
            >
              <template #icon>
                <TfoIcon icon="carbon:locked" />
              </template>
              {{ t('monitoring.database.awsRdsPostgresql.credentials') }}
            </NButton>
            <NButton @click="goToInstanceList">
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('monitoring.database.awsRdsPostgresql.allInstances') }}
            </NButton>
          </NSpace>
        </template>
      </TfoPageHeader>

      <div class="grid grid--stats">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'primary'"
          :unit="panel.unit"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.warning')"
          :value="warningCount ?? 0"
          icon="carbon:warning-alt"
          accent="warning"
        />
        <TfoStatCard
          :label="t('monitoring.database.postgresql.stat.multiAz')"
          :value="multiAzCount ?? 0"
          icon="carbon:replicate"
          accent="info"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.replicas')"
          :value="replicaCount ?? 0"
          icon="carbon:branch"
          accent="primary"
        />
      </div>

      <DbInstanceFilter engine-type="rds-postgresql" />

      <!-- Instance Cards -->
      <TfoSectionCard
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.shared.instancesLower') }}</span>
        </template>
          <div
            v-if="store.instances.length > 0"
            class="fleet-grid"
          >
            <TfoCard
              v-for="instance in store.instances"
              :key="instance.id"
              hoverable
              class="instance-card"
              @click="goToInstance(instance.id)"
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
                      icon="carbon:data-base"
                      width="20"
                    />
                    <span class="instance-name">{{ instance.dbInstanceIdentifier }}</span>
                  </NSpace>
                  <TfoBadge
                    :variant="statusTagType(instance.status)"
                  >
                    {{ instance.status }}
                  </TfoBadge>
                </NSpace>

                <NSpace :size="6">
                  <TfoBadge
                    variant="success"
                  >
                    PostgreSQL
                  </TfoBadge>
                  <TfoBadge variant="default">
                    {{ instance.engineVersion }}
                  </TfoBadge>
                  <TfoBadge
                    v-if="instance.multiAz"
                    variant="info"
                  >
                    Multi-AZ
                  </TfoBadge>
                  <TfoBadge
                    v-if="instance.readReplicaSourceIdentifier"
                    variant="warning"
                  >
                    Replica
                  </TfoBadge>
                  <TfoBadge
                    v-if="instance.performanceInsightsEnabled"
                    variant="default"
                  >
                    PI
                  </TfoBadge>
                </NSpace>

                <NSpace :size="16">
                  <div class="instance-stat">
                    <span class="instance-stat-label">{{ t('monitoring.database.shared.class') }}</span>
                    <span class="instance-stat-value">{{ instance.dbInstanceClass }}</span>
                  </div>
                  <div class="instance-stat">
                    <span class="instance-stat-label">{{ t('monitoring.database.shared.storage') }}</span>
                    <span class="instance-stat-value">{{ instance.allocatedStorage }} GB</span>
                  </div>
                  <div class="instance-stat">
                    <span class="instance-stat-label">{{ t('monitoring.database.shared.availabilityZoneShort') }}</span>
                    <span class="instance-stat-value">{{ instance.availabilityZone }}</span>
                  </div>
                </NSpace>
              </NSpace>
            </TfoCard>
          </div>
          <TfoCard v-else>
            <div class="text-center py-8 text-gray-400">
              <NText v-if="store.loading">
                {{ t('monitoring.database.awsRdsPostgresql.loadingInstances') }}
              </NText>
              <NText v-else>
                {{ t('monitoring.database.awsRdsPostgresql.noInstancesFound') }}
              </NText>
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
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.shared.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">40</span> {{ t('monitoring.database.shared.chartsLower') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="rds-postgresql"
        />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-postgresql/OverviewView.scss"></style>
