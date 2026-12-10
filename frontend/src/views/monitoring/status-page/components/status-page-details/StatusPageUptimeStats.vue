<script setup lang="ts">
import { NTooltip } from "naive-ui";
import { TfoSectionLabel } from "@/platform";
import type { BarEntry } from "@/composables/useUptimeBars";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface UptimeStatRow {
  label: string;
  value: number;
  color: string;
  bars: BarEntry[];
}

defineProps<{
  stats: UptimeStatRow[];
}>();
</script>

<template>
  <div
    v-if="stats.length > 0"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:chart-line" :label="t('monitoring.statusPage.uptimeStatistics')" />
    <div class="uptime-stats-list">
      <div
        v-for="stat in stats"
        :key="stat.label"
        class="uptime-stat-row"
      >
        <div class="uptime-stat-header">
          <span class="uptime-stat-label">{{ stat.label }}</span>
          <span
            class="uptime-stat-value"
            :style="{ color: stat.color }"
          >
            {{ stat.value.toFixed(2) }}%
          </span>
        </div>
        <div class="vertical-bars-container">
          <NTooltip
            v-for="(bar, i) in stat.bars"
            :key="i"
            trigger="hover"
            placement="top"
          >
            <template #trigger>
              <div
                class="vertical-bar"
                :style="{ backgroundColor: bar.color }"
              />
            </template>
            <div class="bar-tooltip">
              <div
                class="bar-tooltip-status"
                :style="{ color: bar.color }"
              >
                {{ bar.statusLabel }}
              </div>
              <div v-if="bar.avgResponseTime">
                {{ bar.avgResponseTime }}ms
              </div>
              <div class="bar-tooltip-time">
                {{ bar.timestamp }}
              </div>
            </div>
          </NTooltip>
        </div>
        <div class="bars-range-label">
          <span>{{ t('monitoring.statusPage.older') }}</span>
          <span>{{ t('monitoring.statusPage.recent') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
