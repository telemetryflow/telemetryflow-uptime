<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoPageHeader, TfoCard } from "@/platform";
import { NAlert, NRadioGroup, NRadioButton } from "naive-ui";
import { useCorrelationsData } from "./useCorrelationsData";
import {
  TimeBasedCorrelation,
  TraceBasedCorrelation,
  CorrelationsStatPanels,
  CorrelationsSignalOverview,
} from "./components";

const { t } = useI18n();

const { correlationMode, statCards, signalCounts } = useCorrelationsData();
</script>

<template>
  <div class="page correlations-page">
    <TfoPageHeader
      :title="t('telemetry.correlations.title')"
      :subtitle="t('telemetry.correlations.subtitle')"
    />

    <CorrelationsStatPanels :stat-cards="statCards" />

    <NAlert type="info" closable>
      <template #icon><TfoIcon icon="information" /></template>
      {{ t('telemetry.correlations.infoBanner') }}
    </NAlert>

    <TfoCard size="small">
      <div class="controls-row">
        <NRadioGroup v-model:value="correlationMode">
          <NRadioButton value="time">{{ t('telemetry.correlations.timeBased') }}</NRadioButton>
          <NRadioButton value="trace">{{ t('telemetry.correlations.traceBased') }}</NRadioButton>
        </NRadioGroup>
      </div>
    </TfoCard>

    <TimeBasedCorrelation v-if="correlationMode === 'time'" />
    <TraceBasedCorrelation v-if="correlationMode === 'trace'" />

    <CorrelationsSignalOverview
      :title="t('telemetry.correlations.connectedSignals')"
      :metrics-count="signalCounts.metrics"
      :logs-count="signalCounts.logs"
      :traces-count="signalCounts.traces"
      :exemplars-count="signalCounts.exemplars"
    />
  </div>
</template>
