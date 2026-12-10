<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { getHealthStatus, withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

interface DeploymentStats {
  total: number;
  available: number;
  progressing: number;
  degraded: number;
  paused: number;
}

const props = defineProps<{
  deploymentStats: DeploymentStats;
  deploymentTimeSeries: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const deploymentSeries = computed(() => withK8sColors(props.deploymentTimeSeries));

const healthPercentage = computed(() => {
  if (props.deploymentStats.total === 0) return 0;
  return (props.deploymentStats.available / props.deploymentStats.total) * 100;
});

const healthStatus = computed(() => getHealthStatus(healthPercentage.value));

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

const deploymentOption = computed<EChartsOption>(() => toLineOption(deploymentSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.deployment.sectionOverview')"
    icon="deployment-pattern"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
    </template>

      <!-- Health Overview -->
      <div class="health-card">
        <div class="health-header">
          <div
            class="health-icon"
            :style="{
              background: `${healthStatus.color}20`,
              color: healthStatus.color,
            }"
          >
            <TfoIcon icon="deployment-pattern" :size="26" />
          </div>
          <div class="health-info">
            <span class="health-title">Deployment Health</span>
            <div
              class="health-status"
              :style="{ color: healthStatus.color }"
            >
              <TfoIcon :icon="healthStatus.icon" :size="14" />
              <span>{{ healthStatus.status }}</span>
            </div>
          </div>
          <div
            class="health-percentage"
            :style="{ color: healthStatus.color }"
          >
            {{ healthPercentage.toFixed(1) }}%
          </div>
        </div>
        <n-progress
          type="line"
          :percentage="healthPercentage"
          :color="healthStatus.color"
          :rail-color="'rgba(128, 128, 128, 0.15)'"
          :height="10"
          :border-radius="5"
          :show-indicator="false"
        />
      </div>

      <!-- Deployment Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">
            <TfoIcon icon="cube" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ deploymentStats.total }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon available">
            <TfoIcon icon="checkmark-filled" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ deploymentStats.available }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.available') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon progressing">
            <TfoIcon icon="in-progress" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ deploymentStats.progressing }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.progressing') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon degraded">
            <TfoIcon icon="warning-alt" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ deploymentStats.degraded }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.degraded') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon paused">
            <TfoIcon icon="pause-filled" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ deploymentStats.paused }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.paused') }}</span>
          </div>
        </div>
      </div>

      <!-- Deployment Status Chart: K8S10103 -->
      <TfoChartPanel
        widget-id="K8S10103"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.deployment.statusOverTime')"
        :subtitle="t('monitoring.kubernetes.deployment.statusOverTimeSubtitle')"
        :description="t('monitoring.kubernetes.deployment.statusOverTime')"
        :option="deploymentOption"
        :loading="false"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/deployment-components/OverviewSection.scss"></style>
