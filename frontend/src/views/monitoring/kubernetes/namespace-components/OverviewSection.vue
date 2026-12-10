<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoChartPanel } from '@/platform';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import { getUsageStatus, withK8sColors } from '@/utils';
import type { ChartSeries } from '@/types/dashboard';
import type { EChartsOption } from 'echarts';

interface NamespaceStats {
  total: number;
  active: number;
  terminating: number;
}

interface QuotaUsage {
  used: number;
  hard: number;
  percentage: number;
}

const props = defineProps<{
  namespaceStats: NamespaceStats;
  cpuQuota: QuotaUsage;
  memoryQuota: QuotaUsage;
  namespaceTimeSeries: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const namespaceSeries = computed(() => withK8sColors(props.namespaceTimeSeries));

const namespaceThresholds = { good: 50, warning: 80 };

const cpuStatus = computed(() => getUsageStatus(props.cpuQuota.percentage, namespaceThresholds));
const memoryStatus = computed(() => getUsageStatus(props.memoryQuota.percentage, namespaceThresholds));

function toLineOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: series.map((s) => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  };
}

const namespaceOption = computed<EChartsOption>(() => toLineOption(namespaceSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.namespace.sectionOverview')"
    icon="catalog"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
    </template>

    <!-- Stats Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon namespaces">
            <TfoIcon icon="box" :size="24" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ namespaceStats.total }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.namespace.statTotal') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon active">
            <TfoIcon icon="checkmark-outline" :size="24" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ namespaceStats.active }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.active') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon terminating">
            <TfoIcon icon="close-outline" :size="24" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ namespaceStats.terminating }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.terminating') }}</span>
          </div>
        </div>
      </div>

      <!-- Quota Cards -->
      <div class="usage-cards-grid">
        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon cpu">
              <TfoIcon icon="chip" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.namespace.cpuQuota') }}</span>
              <div
                class="resource-status"
                :style="{ color: cpuStatus.color }"
              >
                <TfoIcon :icon="cpuStatus.icon" :size="12" />
                <span>{{ cpuStatus.status }}</span>
              </div>
            </div>
            <div
              class="resource-percentage"
              :style="{ color: cpuStatus.color }"
            >
              {{ cpuQuota.percentage.toFixed(1) }}%
            </div>
          </div>
          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="cpuQuota.percentage"
              :color="cpuStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>
          <div class="quota-details">
            <div class="quota-item">
              <span class="quota-label">Used</span>
              <span class="quota-value">{{ cpuQuota.used }} cores</span>
            </div>
            <div class="quota-item">
              <span class="quota-label">Hard Limit</span>
              <span class="quota-value">{{ cpuQuota.hard }} cores</span>
            </div>
          </div>
        </div>

        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon ram">
              <TfoIcon icon="memory" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.namespace.memQuota') }}</span>
              <div
                class="resource-status"
                :style="{ color: memoryStatus.color }"
              >
                <TfoIcon :icon="memoryStatus.icon" :size="12" />
                <span>{{ memoryStatus.status }}</span>
              </div>
            </div>
            <div
              class="resource-percentage"
              :style="{ color: memoryStatus.color }"
            >
              {{ memoryQuota.percentage.toFixed(1) }}%
            </div>
          </div>
          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="memoryQuota.percentage"
              :color="memoryStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>
          <div class="quota-details">
            <div class="quota-item">
              <span class="quota-label">Used</span>
              <span class="quota-value">{{ memoryQuota.used }} GiB</span>
            </div>
            <div class="quota-item">
              <span class="quota-label">Hard Limit</span>
              <span class="quota-value">{{ memoryQuota.hard }} GiB</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Namespace Count Chart: K8S10127 -->
      <TfoChartPanel
        widget-id="K8S10127"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.namespace.countOverTime')"
        :subtitle="t('monitoring.kubernetes.namespace.countOverTimeSubtitle')"
        :description="t('monitoring.kubernetes.namespace.countOverTime')"
        :option="namespaceOption"
        :loading="false"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/namespace-components/OverviewSection.scss"></style>
