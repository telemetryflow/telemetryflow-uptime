<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoPageHeader, TfoIcon, TfoStatCard, TfoSectionCard, TfoChartPanel } from '@/platform'
import {
  NCard, NSpace, NTag, NTimeline, NTimelineItem, NGrid, NGi,
} from 'naive-ui';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import ACUGauge from './components/ACUGauge.vue';
import { formatDateTime } from '@/utils/format';
import type { EChartsOption } from 'echarts';

const props = defineProps<{ clusterId: string }>();
const { t } = useI18n();
const store = useDbAwsRdsAuroraStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const loading = computed(() => store.loadingServerless);
const status = computed(() => store.serverlessStatus);

const totalEstimatedCost = computed(() => {
  if (!status.value) return 0;
  return status.value.instances.reduce((sum, i) => sum + i.currentAcu * 0.12, 0);
});

const acuOption = computed<EChartsOption>(() => {
  const instances = status.value?.instances ?? [];
  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
    },
    xAxis: { type: 'value', name: '%', max: 100 },
    yAxis: {
      type: 'category',
      data: instances.map((i) => i.instanceIdentifier),
      inverse: true,
    },
    series: [
      {
        type: 'bar',
        data: instances.map((i) => ({
          value: Number(i.utilizationPct.toFixed(1)),
          itemStyle: {
            color:
              i.utilizationPct > 90
                ? '#d03050'
                : i.utilizationPct > 70
                  ? '#f0a020'
                  : '#18a058',
          },
        })),
        barMaxWidth: 24,
        label: { show: true, position: 'right', formatter: '{c}%' },
      },
    ],
  };
});

onMounted(async () => {
  await store.fetchServerlessStatus(props.clusterId);
});

onTimeRangeChange(() => {
  if (props.clusterId) store.fetchServerlessStatus(props.clusterId);
});
</script>

<template>
  <div class="space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.capacityPage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.capacityPage.subtitle')"
      icon="carbon:meter"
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

    <template v-else-if="status">
      <!-- Stat row (first content block) -->
      <div class="grid grid--stats">
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.serverless.instances')"
          :value="status.instances.length ?? 0"
          icon="carbon:bare-metal-server"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.serverless.estimatedCostHourly')"
          :value="'$' + totalEstimatedCost.toFixed(2)"
          icon="carbon:currency-dollar"
          accent="info"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.serverless.estimatedCostDaily')"
          :value="'$' + (totalEstimatedCost * 24).toFixed(2)"
          icon="carbon:calendar"
          accent="warning"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsRdsAurora.serverless.estimatedAcuHours')"
          :value="status.estimatedAcuHours.toFixed(1) ?? 0"
          icon="carbon:meter"
          accent="success"
        />
      </div>

      <!-- ACU Gauges -->
      <TfoCard
        :title="t('monitoring.database.awsRdsAurora.serverless.acuCapacityPerInstance')"
        size="small"
      >
        <NSpace
          :size="32"
          align="center"
          justify="center"
          class="py-6"
          wrap
        >
          <div
            v-for="inst in status.instances"
            :key="inst.instanceIdentifier"
            class="gauge-container"
          >
            <ACUGauge
              :current="inst.currentAcu"
              :min="inst.minAcu"
              :max="inst.maxAcu"
              :label="inst.instanceIdentifier"
              :size="130"
            />
            <div class="gauge-details">
              <div class="detail-row">
                <span class="detail-label">{{ t('monitoring.database.awsRdsAurora.serverless.utilization') }}</span>
                <span class="detail-value">{{ inst.utilizationPct.toFixed(1) }}%</span>
              </div>
              <div class="detail-row">
                <span class="detail-label">{{ t('monitoring.database.awsRdsAurora.serverless.range') }}</span>
                <span class="detail-value">{{ inst.minAcu }} - {{ inst.maxAcu }} ACU</span>
              </div>
            </div>
          </div>
        </NSpace>
      </TfoCard>

      <!-- ACU Over Time & Scaling Events -->
      <NGrid
        :x-gap="12"
        :y-gap="12"
        :cols="2"
      >
        <NGi>
          <TfoSectionCard
            :title="t('monitoring.database.awsRdsAurora.serverless.acuOverTime')"
            :subtitle="t('monitoring.database.awsRdsAurora.serverless.acuOverTimeSubtitle')"
            icon="carbon:chart-bar"
          >
            <TfoChartPanel
              widget-id="DBM11562"
              signal="metrics"
              :title="t('monitoring.database.awsRdsAurora.serverless.acuOverTime')"
              :subtitle="t('monitoring.database.awsRdsAurora.serverless.acuOverTimeSubtitle')"
              icon="carbon:chart-bar"
              unit="%"
              :option="acuOption"
              :description="t('monitoring.database.awsRdsAurora.serverless.acuOverTimeDesc')"
              show-query-bar
              :query-collapsed="true"
              :loading="loading"
            />
          </TfoSectionCard>
        </NGi>
        <NGi>
          <TfoCard
            :title="t('monitoring.database.awsRdsAurora.serverless.scalingEvents')"
            size="small"
          >
            <NTimeline>
              <NTimelineItem
                v-for="evt in status.scalingEvents"
                :key="evt.timestamp + evt.instanceIdentifier"
                :type="evt.direction === 'up' ? 'warning' : 'success'"
              >
                <template #header>
                  <NSpace
                    :size="6"
                    align="center"
                  >
                    <NTag
                      :type="evt.direction === 'up' ? 'warning' : 'success'"
                      size="small"
                      :bordered="false"
                    >
                      {{ evt.direction === 'up' ? t('monitoring.database.shared.scaleUp') : t('monitoring.database.shared.scaleDown') }}
                    </NTag>
                    <span class="text-xs text-gray-400">{{ formatDateTime(evt.timestamp) }}</span>
                  </NSpace>
                </template>
                <div class="scaling-detail">
                  <span class="text-sm">{{ evt.instanceIdentifier }}</span>
                  <span class="text-xs text-gray-500">
                    {{ evt.previousAcu.toFixed(1) }} -> {{ evt.newAcu.toFixed(1) }} ACU
                  </span>
                </div>
              </NTimelineItem>
            </NTimeline>
            <div
              v-if="status.scalingEvents.length === 0"
              class="text-center text-gray-400 py-8"
            >
              {{ t('monitoring.database.awsRdsAurora.serverless.noScalingEvents') }}
            </div>
          </TfoCard>
        </NGi>
      </NGrid>
    </template>

    <TfoCard v-else>
      <div class="text-center py-8 text-gray-400">
        {{ t('monitoring.database.awsRdsAurora.serverless.noServerlessInstances') }}
      </div>
    </TfoCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/ServerlessCapacity.scss"></style>
