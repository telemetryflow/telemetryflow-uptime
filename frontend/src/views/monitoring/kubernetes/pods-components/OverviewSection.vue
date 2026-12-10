<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel, TfoSectionCard } from "@/platform";
import { formatPercent } from "@/utils/format";
import { getHealthStatus, withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

interface PodStats {
  total: number;
  running: number;
  pending: number;
  succeeded: number;
  failed: number;
  unknown: number;
}

const props = defineProps<{
  podStats: PodStats;
  podTimeSeries: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const podSeries = computed(() => withK8sColors(props.podTimeSeries));

const healthPercentage = computed(() => {
  if (props.podStats.total === 0) return 0;
  return (
    ((props.podStats.running + props.podStats.succeeded) /
      props.podStats.total) *
    100
  );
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

const podOption = computed<EChartsOption>(() => toLineOption(podSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pods.sectionOverview')"
    icon="container-software"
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
            <TfoIcon icon="container-software" :size="26" />
          </div>
          <div class="health-info">
            <span class="health-title">Pod Health</span>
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
            {{ formatPercent(healthPercentage) }}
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

      <!-- Pod Stats -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">
            <TfoIcon icon="cube" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.total }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.pods.statTotal') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon running">
            <TfoIcon icon="play-filled" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.running }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.running') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon pending">
            <TfoIcon icon="time" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.pending }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.pending') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon succeeded">
            <TfoIcon icon="checkmark-filled" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.succeeded }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.succeeded') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon failed">
            <TfoIcon icon="close-filled" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.failed }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.failed') }}</span>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon unknown">
            <TfoIcon icon="help" :size="18" />
          </div>
          <div class="stat-info">
            <span class="stat-value">{{ podStats.unknown }}</span>
            <span class="stat-label">{{ t('monitoring.kubernetes.shared.unknown') }}</span>
          </div>
        </div>
      </div>

      <!-- Pod Status Chart: K8S10117 -->
      <TfoChartPanel
        widget-id="K8S10117"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.pods.statusOverTime')"
        :subtitle="t('monitoring.kubernetes.pods.statusOverTimeSubtitle')"
        :description="t('monitoring.kubernetes.pods.statusOverTime')"
        :option="podOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/pods-components/OverviewSection.scss"></style>
