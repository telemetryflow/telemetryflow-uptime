<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { EChartsOption } from "echarts";

interface Props {
  requestRateOption: EChartsOption;
  errorRateOption: EChartsOption;
  latencyOption: EChartsOption;
}

withDefaults(defineProps<Props>(), {});

const { t } = useI18n();

const chartsCollapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('telemetry.correlations.sectionGoldenSignals')"
    icon="chart-line"
    v-model:collapsed="chartsCollapsed"
    class="correlations-charts"
  >
    <div class="grid grid--2" style="align-items: start; gap: 16px">
      <TfoChartPanel
        :title="t('telemetry.correlations.requestRate')"
        icon="chart-line"
        :option="requestRateOption"
        unit="req/s"
        widget-id="COR10005"
        signal="metrics"
        :description="t('telemetry.correlations.requestRateDesc')"
        :subtitle="t('telemetry.correlations.requestRateSubtitle')"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('telemetry.correlations.errorRate')"
        icon="chart-line"
        :option="errorRateOption"
        unit="%"
        widget-id="COR10006"
        signal="metrics"
        :description="t('telemetry.correlations.errorRateDesc')"
        :subtitle="t('telemetry.correlations.errorRateSubtitle')"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
    <div style="margin-top: 16px">
      <TfoChartPanel
        :title="t('telemetry.correlations.latencyP50P99')"
        icon="chart-line"
        :option="latencyOption"
        unit="ms"
        widget-id="COR10007"
        signal="metrics"
        :description="t('telemetry.correlations.latencyDesc')"
        :subtitle="t('telemetry.correlations.latencyP50P99Subtitle')"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>
