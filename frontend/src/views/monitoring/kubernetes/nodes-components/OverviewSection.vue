<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel, TfoSectionCard } from "@/platform";
import { getUsageStatus, withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

interface NodeStats {
  total: number;
  ready: number;
  notReady: number;
  masters: number;
  workers: number;
}

interface UsageData {
  used: number;
  total: number;
  percentage: number;
}

const props = defineProps<{
  nodeStats: NodeStats;
  cpuCapacity: UsageData;
  memoryCapacity: UsageData;
  nodeTimeSeries: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const nodeSeries = computed(() => withK8sColors(props.nodeTimeSeries));

const cpuStatus = computed(() => getUsageStatus(props.cpuCapacity.percentage));
const memoryStatus = computed(() =>
  getUsageStatus(props.memoryCapacity.percentage),
);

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

const nodeOption = computed<EChartsOption>(() => toLineOption(nodeSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.nodes.sectionOverview')"
    icon="bare-metal-server"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
    </template>
      <!-- Node Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">
            <TfoIcon icon="server-proxy" :size="20" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ nodeStats.total }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.nodes.statTotal') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon ready">
            <TfoIcon icon="checkmark-outline" :size="20" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ nodeStats.ready }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.nodes.statReady') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon not-ready">
            <TfoIcon icon="warning-alt" :size="20" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ nodeStats.notReady }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.nodes.statNotReady') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon master">
            <TfoIcon icon="star-filled" :size="20" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ nodeStats.masters }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.nodes.statControlPlane') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon worker">
            <TfoIcon icon="server-dns" :size="20" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ nodeStats.workers }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.nodes.statWorkers') }}</span>
          </div>
        </div>
      </div>

      <!-- Capacity Cards -->
      <div class="usage-cards-grid">
        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon cpu">
              <TfoIcon icon="chip" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.shared.cpuCapacity') }}</span>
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
              {{ cpuCapacity.percentage.toFixed(1) }}%
            </div>
          </div>
          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="cpuCapacity.percentage"
              :color="cpuStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>
          <div class="capacity-details">
            <div class="capacity-item">
              <span class="capacity-label">{{ t('monitoring.kubernetes.shared.used') }}</span>
              <span class="capacity-value">{{ cpuCapacity.used }} {{ t('monitoring.kubernetes.shared.cores') }}</span>
            </div>
            <div class="capacity-item">
              <span class="capacity-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
              <span class="capacity-value">{{ cpuCapacity.total }} {{ t('monitoring.kubernetes.shared.cores') }}</span>
            </div>
          </div>
        </div>

        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon ram">
              <TfoIcon icon="memory" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.shared.memoryCapacity') }}</span>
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
              {{ memoryCapacity.percentage.toFixed(1) }}%
            </div>
          </div>
          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="memoryCapacity.percentage"
              :color="memoryStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>
          <div class="capacity-details">
            <div class="capacity-item">
              <span class="capacity-label">{{ t('monitoring.kubernetes.shared.used') }}</span>
              <span class="capacity-value">{{ memoryCapacity.used }} GiB</span>
            </div>
            <div class="capacity-item">
              <span class="capacity-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
              <span class="capacity-value">{{ memoryCapacity.total }} GiB</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Node Count Chart: K8S10196 -->
      <TfoChartPanel
        widget-id="K8S10196"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.nodes.statusOverTime')"
        :subtitle="t('monitoring.kubernetes.nodes.statusOverTimeSubtitle')"
        :description="t('monitoring.kubernetes.nodes.statusOverTime')"
        :option="nodeOption"
        :loading="false"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/nodes-components/OverviewSection.scss"></style>
