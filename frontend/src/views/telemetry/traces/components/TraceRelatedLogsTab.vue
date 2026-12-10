<script setup lang="ts">
/**
 * TraceRelatedLogsTab — Related Logs right-panel content used inside drawers
 * (waterfall, flame, detail page). Standard TFO Right-Panel composition:
 *   1. Card Stat Panel (small) — 4x1 row (Total / Errors / Warnings / Services)
 *   2. Datatable of logs (TfoDataTable) — row click emits for the log drawer
 *   3. View Raw JSON (TfoRawJsonSection)
 *
 * datatableId: TRC30001 — Related Logs
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoStatCard, TfoRawJsonSection, TfoIcon } from "@/platform";
import type { LogRecord } from "@/types";

const { t } = useI18n();

const props = defineProps<{
  columns: any[];
  logs: LogRecord[];
}>();

const emit = defineEmits<{
  "row-click": [log: LogRecord];
}>();

const ERROR_SEVERITIES = new Set(["error", "fatal", "critical"]);
const WARN_SEVERITIES = new Set(["warn", "warning"]);

// Real stats derived from the logs (no fabrication — 0 when empty).
const stats = computed(() => {
  const logs = props.logs ?? [];
  const errors = logs.filter((l) =>
    ERROR_SEVERITIES.has((l.severityText ?? "").toLowerCase()),
  ).length;
  const warnings = logs.filter((l) =>
    WARN_SEVERITIES.has((l.severityText ?? "").toLowerCase()),
  ).length;
  const services = new Set(
    logs
      .map((l) => l.resource?.["service.name"])
      .filter((v): v is string => Boolean(v)),
  ).size;
  return { total: logs.length, errors, warnings, services };
});

const rawJsonData = computed<Record<string, unknown>>(() => ({
  logs: props.logs ?? [],
}));
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- 1. Card Stat Panel (small) — 4x1 -->
    <div class="grid grid--stats">
      <TfoStatCard
        size="small"
        icon="catalog"
        accent="primary"
        :label="t('telemetry.traces.relatedLogsStats.total')"
        :value="stats.total"
      />
      <TfoStatCard
        size="small"
        icon="warning-alt-filled"
        accent="error"
        :label="t('telemetry.traces.relatedLogsStats.errors')"
        :value="stats.errors"
        :value-color="stats.errors ? '#ef4444' : undefined"
      />
      <TfoStatCard
        size="small"
        icon="warning"
        accent="warning"
        :label="t('telemetry.traces.relatedLogsStats.warnings')"
        :value="stats.warnings"
        :value-color="stats.warnings ? '#f59e0b' : undefined"
      />
      <TfoStatCard
        size="small"
        icon="application"
        accent="info"
        :label="t('telemetry.traces.fields.services')"
        :value="stats.services"
      />
    </div>

    <!-- Status banner (info) -->
    <div class="status-banner info">
      <TfoIcon icon="carbon:catalog" />
      <span><strong>{{ stats.total }}</strong> {{ t('telemetry.traces.relatedLogsBanner') }}</span>
    </div>

    <!-- 2. Datatable Logs -->
    <TfoDataTable
      :title="t('telemetry.traces.relatedLogs')"
      :subtitle="t('telemetry.traces.relatedLogsSubtitle')"
      icon="carbon:catalog"
      show-count
      :count-label="t('telemetry.traces.relatedLogsCount')"
      :columns="columns"
      :data="logs"
      :row-key="(row: any) => row.id"
      searchable
      :search-placeholder="t('telemetry.traces.searchLogs')"
      exportable
      export-filename="trace-related-logs"
      :scroll-x="800"
      clickable
      @row-click="(row: LogRecord) => emit('row-click', row)"
    />

    <!-- 3. View Raw JSON -->
    <TfoRawJsonSection
      :data="rawJsonData"
      :label="t('telemetry.traces.relatedLogsRaw')"
      :title="t('telemetry.traces.drawer.viewRawJson')"
      icon="code"
      :default-open="false"
      class="tfo-rawjson-section detail-section"
    />
  </div>
</template>
