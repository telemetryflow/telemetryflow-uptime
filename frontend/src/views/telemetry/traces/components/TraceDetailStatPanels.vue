<script setup lang="ts">
/**
 * TraceDetailStatPanels — both stat-card rows for the Trace Detail page.
 * Row 1: trace-level stats (Duration / Spans / Services / Errors).
 * Row 2: related-logs stats (Total Logs / Error Logs), shown only when
 *        the trace has correlated logs.
 */
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import type { TraceDetailStats } from "../useTraceDetail";

const { t } = useI18n();

defineProps<{
  traceStats: TraceDetailStats | null;
  relatedLogsTotalCount: number;
  relatedLogsErrorCount: number;
  hasLogs: boolean;
}>();
</script>

<template>
  <div
    v-if="traceStats"
    class="grid grid--stats"
  >
    <TfoStatCard
      icon="time"
      accent="primary"
      :label="t('telemetry.traces.fields.duration')"
      :value="traceStats.duration"
    />
    <TfoStatCard
      icon="data-vis-4"
      accent="default"
      :label="t('telemetry.traces.fields.spans')"
      :value="traceStats.spanCount"
    />
    <TfoStatCard
      icon="application"
      accent="success"
      :label="t('telemetry.traces.fields.services')"
      :value="traceStats.serviceCount"
    />
    <TfoStatCard
      icon="warning-alt"
      :accent="traceStats.errorCount > 0 ? 'error' : 'info'"
      :label="t('telemetry.traces.fields.errors')"
      :value="traceStats.errorCount"
    />
  </div>

  <div
    v-if="hasLogs"
    class="grid grid--2"
  >
    <TfoStatCard
      icon="document"
      accent="primary"
      :label="t('telemetry.traces.fields.totalLogs')"
      :value="relatedLogsTotalCount"
    />
    <TfoStatCard
      icon="warning-alt"
      :accent="relatedLogsErrorCount > 0 ? 'error' : 'info'"
      :label="t('telemetry.traces.fields.errorLogs')"
      :value="relatedLogsErrorCount"
    />
  </div>
</template>
