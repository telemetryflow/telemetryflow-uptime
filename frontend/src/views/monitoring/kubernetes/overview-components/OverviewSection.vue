<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel, TfoSectionCard } from "@/platform";
import { useAppStore, useKubernetesStore } from "@/store";
import { getUsageStatus, withK8sColors } from "@/utils";
import config from "@/config";
import { generateChartSeries } from "@/utils/telemetry";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const appStore = useAppStore();
const k8sStore = useKubernetesStore();
const { t } = useI18n();
const collapsed = ref(false);
const mockTimeOpts = computed(() => ({
  start: appStore.globalTimeRange.start,
  end: appStore.globalTimeRange.end,
}));

// ─── Resource usage cards (from store) ────────────────────────────────────────

const cpuUsagePercentages = computed(
  () => k8sStore.cpuUsagePercentages ?? { real: 0, requests: 0, limits: 0 },
);
const ramUsagePercentages = computed(
  () => k8sStore.ramUsagePercentages ?? { real: 0, requests: 0, limits: 0 },
);
const cpuUsage = computed(
  () =>
    k8sStore.overviewData?.cpuUsage ?? {
      real: 0,
      requests: 0,
      limits: 0,
      total: 1,
    },
);
const ramUsage = computed(
  () =>
    k8sStore.overviewData?.ramUsage ?? {
      real: 0,
      requests: 0,
      limits: 0,
      total: 1,
    },
);

// Custom thresholds for cluster-wide resource usage (more sensitive)
const clusterThresholds = { good: 40, warning: 70 };
const cpuStatus = computed(() =>
  getUsageStatus(cpuUsagePercentages.value.real, clusterThresholds),
);
const ramStatus = computed(() =>
  getUsageStatus(ramUsagePercentages.value.real, clusterThresholds),
);

function formatValue(value: number): string {
  return Number(value.toFixed(2)).toString();
}
function formatPercent(value: number): string {
  return value.toFixed(2);
}

// ─── EChartsOption conversion ─────────────────────────────────────────────────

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

// ─── K8S10001 — Resource Count series ─────────────────────────────────────────

const resourceCountSeries = computed(() => {
  if (config.useMock) {
    return [
      generateChartSeries(t("monitoring.kubernetes.shared.pods"), 115, 5, mockTimeOpts.value),
      generateChartSeries(t("monitoring.kubernetes.shared.deployments"), 24, 2, mockTimeOpts.value),
      generateChartSeries(t("monitoring.kubernetes.shared.services"), 45, 3, mockTimeOpts.value),
      generateChartSeries(t("monitoring.kubernetes.shared.replicaSets"), 30, 2, mockTimeOpts.value),
    ];
  }
  return withK8sColors(k8sStore.resourceCountTimeSeries);
});

const resourceCountOption = computed<EChartsOption>(() =>
  toLineOption(resourceCountSeries.value),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.overview.sectionOverview')"
    icon="dashboard"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary">
        <span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.cards') }}
      </span>
    </template>

    <!-- Resource Usage Cards -->
      <div class="usage-cards-grid">
        <!-- CPU Card -->
        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon cpu">
              <TfoIcon icon="chip" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.shared.cpuUsage') }}</span>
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
              {{ formatPercent(cpuUsagePercentages.real) }}%
            </div>
          </div>

          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="cpuUsagePercentages.real"
              :color="cpuStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>

          <div class="resource-details">
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.real') }}</span>
              <span class="detail-value">{{ formatValue(cpuUsage.real) }}</span>
              <span class="detail-percent">{{ formatPercent(cpuUsagePercentages.real) }}%</span>
            </div>
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.requests') }}</span>
              <span class="detail-value">{{
                formatValue(cpuUsage.requests)
              }}</span>
              <span class="detail-percent">{{ formatPercent(cpuUsagePercentages.requests) }}%</span>
            </div>
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.limits') }}</span>
              <span class="detail-value">{{
                formatValue(cpuUsage.limits)
              }}</span>
              <span class="detail-percent">{{ formatPercent(cpuUsagePercentages.limits) }}%</span>
            </div>
            <div class="detail-box highlight">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
              <span class="detail-value">{{
                formatValue(cpuUsage.total)
              }}</span>
              <span class="detail-unit">{{ t('monitoring.kubernetes.shared.cores') }}</span>
            </div>
          </div>
        </div>

        <!-- Memory Card -->
        <div class="resource-card">
          <div class="resource-card-header">
            <div class="resource-icon ram">
              <TfoIcon icon="memory" :size="22" />
            </div>
            <div class="resource-info">
              <span class="resource-label">{{ t('monitoring.kubernetes.shared.memoryUsage') }}</span>
              <div
                class="resource-status"
                :style="{ color: ramStatus.color }"
              >
                <TfoIcon :icon="ramStatus.icon" :size="12" />
                <span>{{ ramStatus.status }}</span>
              </div>
            </div>
            <div
              class="resource-percentage"
              :style="{ color: ramStatus.color }"
            >
              {{ formatPercent(ramUsagePercentages.real) }}%
            </div>
          </div>

          <div class="progress-container">
            <n-progress
              type="line"
              :percentage="ramUsagePercentages.real"
              :color="ramStatus.color"
              :rail-color="'rgba(128, 128, 128, 0.15)'"
              :height="8"
              :border-radius="4"
              :show-indicator="false"
            />
          </div>

          <div class="resource-details">
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.real') }}</span>
              <span class="detail-value">{{ formatValue(ramUsage.real) }}</span>
              <span class="detail-percent">{{ formatPercent(ramUsagePercentages.real) }}%</span>
            </div>
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.requests') }}</span>
              <span class="detail-value">{{
                formatValue(ramUsage.requests)
              }}</span>
              <span class="detail-percent">{{ formatPercent(ramUsagePercentages.requests) }}%</span>
            </div>
            <div class="detail-box">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.limits') }}</span>
              <span class="detail-value">{{
                formatValue(ramUsage.limits)
              }}</span>
              <span class="detail-percent">{{ formatPercent(ramUsagePercentages.limits) }}%</span>
            </div>
            <div class="detail-box highlight">
              <span class="detail-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
              <span class="detail-value">{{
                formatValue(ramUsage.total)
              }}</span>
              <span class="detail-unit">GiB</span>
            </div>
          </div>
        </div>
      </div>

      <!-- graphId: K8S10183 — Kubernetes Resource Count -->
      <TfoChartPanel
        widget-id="K8S10183"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.overview.resourceCountTitle')"
        :subtitle="t('monitoring.kubernetes.overview.resourceCountTitleSubtitle')"
        :description="t('monitoring.kubernetes.overview.resourceCountTitle')"
        :option="resourceCountOption"
        :loading="k8sStore.loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/overview-components/OverviewSection.scss"></style>
