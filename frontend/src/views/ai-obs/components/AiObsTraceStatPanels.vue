<script setup lang="ts">
/**
 * AiObsTraceStatPanels — 8-card KPI row for a single AI-Obs trace detail.
 * Presentational: receives the derived `AiObsTraceStats` and renders real data.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import { formatDuration, formatNumber } from "@/utils/format";
import type { AiObsTraceStats } from "../useAiObsTraceDetail";

const { t } = useI18n();
const props = defineProps<{ stats: AiObsTraceStats }>();

const costLabel = computed(() => `$${(props.stats.totalCost || 0).toFixed(4)}`);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      icon="carbon:time"
      accent="primary"
      :label="t('aiObs.detail.stat.latency')"
      :value="formatDuration(props.stats.totalLatencyMs)"
    />
    <TfoStatCard
      icon="carbon:machine-learning-model"
      accent="info"
      :label="t('aiObs.detail.stat.models')"
      :value="props.stats.modelCount"
    />
    <TfoStatCard
      icon="carbon:flow"
      accent="info"
      :label="t('aiObs.detail.stat.spans')"
      :value="props.stats.spanCount"
    />
    <TfoStatCard
      icon="carbon:arrow-up"
      accent="warning"
      :label="t('aiObs.detail.stat.promptTokens')"
      :value="formatNumber(props.stats.promptTokens)"
    />
    <TfoStatCard
      icon="carbon:arrow-down"
      accent="warning"
      :label="t('aiObs.detail.stat.completionTokens')"
      :value="formatNumber(props.stats.completionTokens)"
    />
    <TfoStatCard
      icon="carbon:summary-kpi"
      accent="success"
      :label="t('aiObs.detail.stat.totalTokens')"
      :value="formatNumber(props.stats.totalTokens)"
    />
    <TfoStatCard
      icon="carbon:currency-dollar"
      accent="success"
      :label="t('aiObs.detail.stat.cost')"
      :value="costLabel"
    />
    <TfoStatCard
      icon="carbon:pulse"
      :accent="props.stats.status === 'error' ? 'error' : 'success'"
      :value-color="props.stats.status === 'error' ? '#ef4444' : '#22c55e'"
      :label="t('aiObs.detail.stat.status')"
      :value="props.stats.status === 'error'
        ? t('aiObs.status.error')
        : t('aiObs.status.ok')"
    />
  </div>
</template>
