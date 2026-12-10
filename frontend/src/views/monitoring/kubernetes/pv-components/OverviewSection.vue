<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel, TfoStatCard } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { getUsageStatus, withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

interface PVStats {
  totalPV: number;
  bound: number;
  available: number;
  released: number;
  failed: number;
  totalPVC: number;
  pvcBound: number;
  pvcPending: number;
}

interface CapacityData {
  used: number;
  total: number;
  percentage: number;
}

const props = defineProps<{
  pvStats: PVStats;
  capacity: CapacityData;
  pvTimeSeries: ChartSeries[];
}>();

const collapsed = ref(false);
const pvGroupCollapsed = ref(false);
const pvcGroupCollapsed = ref(false);
const { t } = useI18n();

const pvSeries = computed(() => withK8sColors(props.pvTimeSeries));

// Custom thresholds for PV capacity usage (storage can tolerate higher usage)
const pvThresholds = { good: 70, warning: 85 };

const capacityStatus = computed(() =>
  getUsageStatus(props.capacity.percentage, pvThresholds),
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

const pvOption = computed<EChartsOption>(() => toLineOption(pvSeries.value));

// PVC bound rate (real, derived) — 4th PVC stat so the group has exactly 4.
const pvcBoundRate = computed(() =>
  props.pvStats.totalPVC > 0
    ? Math.round((props.pvStats.pvcBound / props.pvStats.totalPVC) * 100)
    : 0,
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pv.sectionOverview')"
    icon="data-volume"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
    </template>

      <!-- Capacity Card -->
      <div class="capacity-card">
        <div class="capacity-header">
          <div
            class="capacity-icon"
            :style="{
              background: `${capacityStatus.color}20`,
              color: capacityStatus.color,
            }"
          >
            <TfoIcon icon="data-volume" :size="26" />
          </div>
          <div class="capacity-info">
            <span class="capacity-title">{{ t('monitoring.kubernetes.pv.storageCapacity') }}</span>
            <div
              class="capacity-status"
              :style="{ color: capacityStatus.color }"
            >
              <TfoIcon :icon="capacityStatus.icon" :size="14" />
              <span>{{ capacityStatus.status }}</span>
            </div>
          </div>
          <div
            class="capacity-percentage"
            :style="{ color: capacityStatus.color }"
          >
            {{ capacity.percentage.toFixed(1) }}%
          </div>
        </div>
        <n-progress
          type="line"
          :percentage="capacity.percentage"
          :color="capacityStatus.color"
          :rail-color="'rgba(128, 128, 128, 0.15)'"
          :height="10"
          :border-radius="5"
          :show-indicator="false"
        />
        <div class="capacity-details">
          <div class="capacity-item">
            <span class="capacity-label">{{ t('monitoring.kubernetes.shared.used') }}</span>
            <span class="capacity-value">{{ capacity.used }} GiB</span>
          </div>
          <div class="capacity-item">
            <span class="capacity-label">{{ t('monitoring.kubernetes.shared.total') }}</span>
            <span class="capacity-value">{{ capacity.total }} GiB</span>
          </div>
        </div>
      </div>

      <!-- Persistent Volumes — group card with small stat panels -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.pv.persistentVolumes')"
        icon="data-volume"
        v-model:collapsed="pvGroupCollapsed"
      >
        <template #actions>
          <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
        </template>
        <div class="grid grid--stats">
          <TfoStatCard
            size="small"
            icon="link"
            accent="success"
            value-color="#22c55e"
            :label="t('monitoring.kubernetes.shared.bound')"
            :value="pvStats.bound"
          />
          <TfoStatCard
            size="small"
            icon="checkmark-outline"
            accent="info"
            value-color="#06b6d4"
            :label="t('monitoring.kubernetes.shared.available')"
            :value="pvStats.available"
          />
          <TfoStatCard
            size="small"
            icon="unlink"
            accent="warning"
            value-color="#f59e0b"
            :label="t('monitoring.kubernetes.shared.released')"
            :value="pvStats.released"
          />
          <TfoStatCard
            size="small"
            icon="close-filled"
            accent="error"
            value-color="#ef4444"
            :label="t('monitoring.kubernetes.shared.failed')"
            :value="pvStats.failed"
          />
        </div>
      </TfoSectionCard>

      <!-- Persistent Volume Claims — group card with small stat panels -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.pv.persistentVolumeClaims')"
        icon="task"
        v-model:collapsed="pvcGroupCollapsed"
      >
        <template #actions>
          <span class="section-badge badge-primary"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.panels') }}</span>
        </template>
        <div class="grid grid--stats">
          <TfoStatCard
            size="small"
            icon="task"
            accent="primary"
            value-color="#6366f1"
            :label="t('monitoring.kubernetes.pv.statTotalPvc')"
            :value="pvStats.totalPVC"
          />
          <TfoStatCard
            size="small"
            icon="checkmark-filled"
            accent="success"
            value-color="#22c55e"
            :label="t('monitoring.kubernetes.shared.bound')"
            :value="pvStats.pvcBound"
          />
          <TfoStatCard
            size="small"
            icon="time"
            accent="warning"
            value-color="#f59e0b"
            :label="t('monitoring.kubernetes.shared.pending')"
            :value="pvStats.pvcPending"
          />
          <TfoStatCard
            size="small"
            icon="meter"
            accent="info"
            value-color="#06b6d4"
            :label="t('monitoring.kubernetes.pv.statBoundRate')"
            :value="`${pvcBoundRate}%`"
          />
        </div>
      </TfoSectionCard>

      <!-- PV Status Chart: K8S10144 -->
      <TfoChartPanel
        widget-id="K8S10144"
        signal="metrics"
        icon="chart-line"
        :title="t('monitoring.kubernetes.pv.statusOverTime')"
        :subtitle="t('monitoring.kubernetes.pv.statusOverTimeSubtitle')"
        :description="t('monitoring.kubernetes.pv.statusOverTime')"
        :option="pvOption"
        :loading="false"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/pv-components/OverviewSection.scss"></style>
