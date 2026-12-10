<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { EChartsOption } from "echarts";

interface Props {
  logVolumeOption: EChartsOption;
  latencyPercentileOption: EChartsOption;
}

defineProps<Props>();

const { t } = useI18n();

const chartsCollapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('telemetry.correlations.sectionTraceCorrelation')"
    icon="chart-line"
    v-model:collapsed="chartsCollapsed"
  >
    <div class="grid grid--2" style="align-items: start; gap: 16px">
    <TfoChartPanel
      :title="t('telemetry.correlations.logVolume')"
      icon="chart-bar"
      :subtitle="t('telemetry.correlations.logVolumeSubtitle')"
      :option="logVolumeOption"
      unit="count"
      widget-id="COR10009"
      signal="logs"
      :description="t('telemetry.correlations.logVolumeDesc')"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoChartPanel
      :title="t('telemetry.correlations.latencyPercentiles')"
      icon="chart-line"
      :subtitle="t('telemetry.correlations.latencyPercentilesSubtitle')"
      :option="latencyPercentileOption"
      unit="ms"
      widget-id="COR10010"
      signal="traces"
      :description="t('telemetry.correlations.latencyPercentilesDesc')"
      show-query-bar
      :query-collapsed="true"
    />
    </div>
  </TfoSectionCard>
</template>
