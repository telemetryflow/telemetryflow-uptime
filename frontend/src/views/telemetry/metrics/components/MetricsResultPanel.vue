<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoCard, TfoSpinner, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";

interface Props {
  loading: boolean;
  hasData: boolean;
  option: EChartsOption;
  unit: string;
  subtitle: string;
  error: string | null;
}
defineProps<Props>();

const { t } = useI18n();

const chartType = defineModel<ChartDisplayType>("chartType", { required: true });
</script>

<template>
  <!-- Result -->
  <!-- graphId: MET10005 (timeseries), MET10006 (bar) -->
  <TfoCard
    v-if="loading || !hasData"
    :title="t('telemetry.metrics.result')"
    icon="chart-line"
  >
    <div class="chart-container">
      <TfoSpinner
        v-if="loading"
        :label="t('telemetry.metrics.loadingMetrics')"
      />
      <TfoEmptyState
        v-else
        icon="chart-line"
        :title="t('telemetry.metrics.noMetricData')"
        :body="t('telemetry.metrics.noMetricDataDesc')"
      />
    </div>
  </TfoCard>
  <TfoChartPanel
    v-else
    v-model:chart-type="chartType"
    :title="t('telemetry.metrics.result')"
    :subtitle="subtitle || t('telemetry.metrics.subtitle')"
    icon="chart-line"
    :option="option"
    :unit="unit"
    widget-id="MET10005"
    signal="metrics"
    :loading="loading"
    show-query-bar
    :query-collapsed="true"
  />

  <!-- Error -->
  <n-alert
    v-if="error"
    type="error"
    closable
    class="mt-4"
  >
    {{ error }}
  </n-alert>
</template>
