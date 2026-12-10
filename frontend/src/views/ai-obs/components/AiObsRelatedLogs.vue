<script setup lang="ts">
/**
 * AiObsRelatedLogs — logs correlated to the current AI-Obs trace (same trace id),
 * mirroring the APM Trace Detail "Related Logs" section. Playground runs emit a
 * platform log under service `ai-obs.playground` with the run's trace id, so this
 * surfaces the run's log evidence alongside the spans.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoSectionCard, TfoDataTable, TfoEmptyState, timeCell } from "@/platform";
import type { LogRecord } from "@/types/log";

const props = defineProps<{
  logs: LogRecord[];
  loading?: boolean;
}>();

const { t } = useI18n();

const LEVEL_TYPE: Record<string, "error" | "warning" | "info" | "success" | "default"> = {
  error: "error",
  fatal: "error",
  warn: "warning",
  warning: "warning",
  info: "info",
  debug: "default",
  trace: "default",
};

function serviceName(row: LogRecord): string {
  return (row.resource?.["service.name"] as string) || "—";
}

const columns = computed(() => [
  {
    title: t("aiObs.detail.logs.colTime"),
    subtitle: t("aiObs.detail.logs.colTimeSub"),
    key: "timestamp",
    width: 200,
    sorter: (a: LogRecord, b: LogRecord) => a.timestamp - b.timestamp,
    render: (row: LogRecord) => timeCell(row.timestamp),
  },
  {
    title: t("aiObs.detail.logs.colLevel"),
    subtitle: t("aiObs.detail.logs.colLevelSub"),
    key: "severityText",
    width: 110,
    sorter: (a: LogRecord, b: LogRecord) => a.severityNumber - b.severityNumber,
    render: (row: LogRecord) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: LEVEL_TYPE[(row.severityText || "").toLowerCase()] || "default",
        },
        () => (row.severityText || "—").toUpperCase(),
      ),
  },
  {
    title: t("aiObs.detail.logs.colService"),
    subtitle: t("aiObs.detail.logs.colServiceSub"),
    key: "service",
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: LogRecord) => h("span", { class: "mono" }, serviceName(row)),
  },
  {
    title: t("aiObs.detail.logs.colMessage"),
    subtitle: t("aiObs.detail.logs.colMessageSub"),
    key: "body",
    ellipsis: { tooltip: true },
    render: (row: LogRecord) => row.body || "—",
  },
]);
</script>

<template>
  <TfoSectionCard :title="t('aiObs.detail.logs.title')" icon="carbon:catalog">
    <template #actions>
      <NTag size="small" round :bordered="false" type="info">{{ logs.length }}</NTag>
    </template>

    <TfoEmptyState
      v-if="!loading && logs.length === 0"
      icon="carbon:catalog"
      :title="t('aiObs.detail.logs.emptyTitle')"
      :body="t('aiObs.detail.logs.emptyBody')"
    />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="logs"
      :loading="loading"
      :row-key="(row: LogRecord) => row.id"
      :scroll-x="690"
      searchable
      :search-placeholder="t('aiObs.detail.logs.search')"
      exportable
      export-filename="ai-obs-related-logs"
      :title="t('aiObs.detail.logs.title')"
      :subtitle="t('aiObs.detail.logs.subtitle')"
      icon="carbon:catalog"
      show-count
      :count-label="t('aiObs.detail.logs.count')"
    />
  </TfoSectionCard>
</template>
