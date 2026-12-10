<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoPageHeader, TfoIcon, TfoStatCard, TfoSectionCard, TfoChartPanel } from '@/platform'
import {
  NCard, NSpace, NTag, NDescriptions, NDescriptionsItem, NTimeline, NTimelineItem,
} from 'naive-ui';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import GlobalRegionMap from './components/GlobalRegionMap.vue';
import { formatDateTime } from '@/utils/format';
import type { EChartsOption } from 'echarts';

const props = defineProps<{ clusterId: string }>();
const { t } = useI18n();
const store = useDbAwsRdsAuroraStore();
const loading = computed(() => store.loadingGlobalDatabase);
const globalDB = computed(() => store.globalDatabase);

function lagColor(lagMs?: number): string {
  if (lagMs === undefined) return 'inherit';
  if (lagMs < 50) return '#18a058';
  if (lagMs < 100) return '#f0a020';
  return '#d03050';
}

function lagTagType(lagMs?: number): 'success' | 'warning' | 'error' {
  if (lagMs === undefined) return 'success' as const;
  if (lagMs < 50) return 'success';
  if (lagMs < 100) return 'warning';
  return 'error';
}

const lagOption = computed<EChartsOption>(() => {
  const secondaries = globalDB.value?.secondaryClusters ?? [];
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
    },
    xAxis: { type: 'value', name: 'ms' },
    yAxis: {
      type: 'category',
      data: secondaries.map((s) => s.region),
      inverse: true,
    },
    series: [
      {
        type: 'bar',
        data: secondaries.map((s) => ({
          value: s.replicationLagMs ?? 0,
          itemStyle: { color: lagColor(s.replicationLagMs) },
        })),
        barMaxWidth: 24,
        label: { show: true, position: 'right', formatter: '{c} ms' },
      },
    ],
  };
});

onMounted(async () => {
  await store.fetchGlobalDatabase(props.clusterId);
});
</script>

<template>
  <div class="space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.globalPage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.globalPage.subtitle')"
      icon="carbon:cloud"
    />

    <NSpace
      v-if="loading"
      justify="center"
      class="py-12"
    >
      <TfoIcon
        icon="carbon:loading"
        width="24"
        class="animate-spin"
      />
    </NSpace>

    <template v-else-if="globalDB">
      <!-- Stat row (first content block) -->
      <div class="grid grid--stats">
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.global.secondaryRegions')"
          :value="globalDB.secondaryClusters.length ?? 0"
          icon="carbon:earth"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.global.replicationStatus')"
          :value="globalDB.replicationStatus || t('common.unknown')"
          icon="carbon:data-share"
          :accent="globalDB.replicationStatus === 'healthy' ? 'success' : 'warning'"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.global.rpoLag')"
          :value="globalDB.rpoLagSeconds ?? 0"
          unit="s"
          icon="carbon:time"
          accent="info"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.global.failoverEvents')"
          :value="globalDB.failoverHistory.length ?? 0"
          icon="carbon:migrate"
          accent="warning"
        />
      </div>

      <!-- Region Map Visualization -->
      <GlobalRegionMap
        :primary-region="globalDB.primaryRegion"
        :secondary-clusters="globalDB.secondaryClusters"
        :replication-status="globalDB.replicationStatus"
      />

      <!-- Replication Overview -->
      <TfoCard
        :title="t('monitoring.database.awsRdsAurora.global.replicationOverview')"
        size="small"
      >
        <NDescriptions
          label-placement="left"
          :column="2"
        >
          <NDescriptionsItem :label="t('monitoring.database.awsRdsAurora.global.globalClusterId')">
            {{ globalDB.globalClusterIdentifier }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="t('monitoring.database.awsRdsAurora.global.primaryRegion')">
            <NTag
              type="success"
              size="small"
              :bordered="false"
            >
              {{ globalDB.primaryRegion }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem :label="t('monitoring.database.awsRdsAurora.global.replicationStatus')">
            <NTag
              :type="globalDB.replicationStatus === 'healthy' ? 'success' : 'warning'"
              size="small"
            >
              {{ globalDB.replicationStatus || '--' }}
            </NTag>
          </NDescriptionsItem>
          <NDescriptionsItem :label="t('monitoring.database.awsRdsAurora.global.rpoLag')">
            {{ globalDB.rpoLagSeconds ?? '--' }} {{ t('monitoring.database.awsRdsAurora.global.seconds') }}
          </NDescriptionsItem>
          <NDescriptionsItem :label="t('monitoring.database.awsRdsAurora.global.secondaryRegions')">
            {{ globalDB.secondaryClusters.length }}
          </NDescriptionsItem>
        </NDescriptions>
      </TfoCard>

      <!-- Replication Lag Per Secondary -->
      <TfoSectionCard
        :title="t('monitoring.database.awsRdsAurora.global.replicationLagByRegion')"
        :subtitle="t('monitoring.database.awsRdsAurora.global.replicationLagByRegionSubtitle')"
        icon="carbon:chart-bar"
      >
        <TfoChartPanel
          v-if="globalDB.secondaryClusters.length > 0"
          widget-id="DBM11563"
          signal="metrics"
          :title="t('monitoring.database.awsRdsAurora.global.replicationLagByRegion')"
          :subtitle="t('monitoring.database.awsRdsAurora.global.replicationLagByRegionSubtitle')"
          icon="carbon:chart-bar"
          unit="ms"
          :option="lagOption"
          :description="t('monitoring.database.awsRdsAurora.global.replicationLagDesc')"
          show-query-bar
          :query-collapsed="true"
          :loading="loading"
        />
        <div
          v-else
          class="text-center text-gray-400 py-8"
        >
          {{ t('monitoring.database.awsRdsAurora.global.noSecondaryClusters') }}
        </div>
      </TfoSectionCard>

      <!-- Failover History -->
      <TfoCard
        :title="t('monitoring.database.awsRdsAurora.global.failoverHistory')"
        size="small"
      >
        <NTimeline v-if="globalDB.failoverHistory.length > 0">
          <NTimelineItem
            v-for="(fo, idx) in globalDB.failoverHistory"
            :key="idx"
            :type="fo.type === 'planned' ? 'info' : 'error'"
          >
            <template #header>
              <NSpace
                :size="6"
                align="center"
              >
                <NTag
                  :type="fo.type === 'planned' ? 'info' : 'error'"
                  size="small"
                  :bordered="false"
                >
                  {{ fo.type }}
                </NTag>
                <span class="text-xs text-gray-400">{{ formatDateTime(fo.timestamp) }}</span>
              </NSpace>
            </template>
            <div class="failover-detail">
              <span class="text-sm">
                <strong>{{ fo.previousPrimary }}</strong>
                <TfoIcon
                  icon="carbon:arrow-right"
                  width="14"
                  class="mx-1"
                />
                <strong>{{ fo.newPrimary }}</strong>
              </span>
            </div>
          </NTimelineItem>
        </NTimeline>
        <div
          v-else
          class="text-center text-gray-400 py-8"
        >
          {{ t('monitoring.database.awsRdsAurora.global.noFailoverEvents') }}
        </div>
      </TfoCard>
    </template>

    <TfoCard v-else>
      <div class="text-center py-8 text-gray-400">
        {{ t('monitoring.database.awsRdsAurora.global.notPartOfGlobal') }}
      </div>
    </TfoCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/GlobalDatabase.scss"></style>
