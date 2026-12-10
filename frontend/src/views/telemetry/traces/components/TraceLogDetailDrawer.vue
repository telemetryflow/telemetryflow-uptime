<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TfoKeyValueTable from "@/platform/components/tables/TfoKeyValueTable.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoIcon, TfoStatCard, TfoButton } from "@/platform";
import { formatTimestamp } from "@/utils/format";
import {
  levelColors,
  getSeverityDescription,
} from "@/utils";
import type { LogRecord } from "@/types";

const props = defineProps<{
  show: boolean;
  log: LogRecord | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

function toStr(v: unknown): string {
  if (v === null || v === undefined) return "-";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.log ?? {}) as unknown as Record<string, unknown>,
);

const timestampRows = computed(() => {
  if (!props.log) return [];
  return [
    { key: t("telemetry.traces.fields.timestamp"),         value: formatTimestamp(props.log.timestamp),         type: "date" },
    { key: t("telemetry.traces.fields.observedTimestamp"), value: formatTimestamp(props.log.observedTimestamp), type: "date" },
  ];
});

const severityRows = computed(() => {
  if (!props.log) return [];
  return [
    { key: t("telemetry.traces.fields.severityText"),   value: props.log.severityText.toUpperCase(), type: "string" },
    { key: t("telemetry.traces.fields.severityNumber"), value: `${props.log.severityNumber} (${getSeverityDescription(props.log.severityNumber)})`, type: "number" },
  ];
});

const traceRows = computed(() => {
  if (!props.log) return [];
  const rows = [];
  if (props.log.traceId)            rows.push({ key: t("telemetry.traces.fields.traceId"),    value: props.log.traceId,               type: "string" });
  if (props.log.spanId)             rows.push({ key: t("telemetry.traces.fields.spanId"),     value: props.log.spanId,                type: "string" });
  if (props.log.traceFlags != null) rows.push({ key: t("telemetry.traces.fields.traceFlags"), value: toStr(props.log.traceFlags),     type: "number" });
  return rows;
});

const resourceRows = computed(() => {
  if (!props.log?.resource) return [];
  return Object.entries(props.log.resource).map(([k, v]) => ({ key: k, value: toStr(v), type: "string" }));
});

const attributeRows = computed(() => {
  if (!props.log?.attributes) return [];
  return Object.entries(props.log.attributes).map(([k, v]) => ({ key: k, value: toStr(v), type: "string" }));
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('telemetry.traces.logDetails')"
    icon="carbon:document"
  >
    <!-- Second header line: severity + service as a code-styled chip -->
    <template
      v-if="log"
      #title-extra
    >
      <span :title="`[ ${log.severityText.toUpperCase()} ] · ${log.resource?.['service.name'] || '-'}`">[ {{ log.severityText.toUpperCase() }} ] · {{ log.resource?.['service.name'] || '-' }}</span>
    </template>

    <template
      v-if="log"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="application"
        accent="primary"
        :label="t('telemetry.traces.fields.service')"
        :value="log.resource?.['service.name'] || '-'"
      />
      <TfoStatCard
        size="small"
        icon="warning-alt"
        accent="warning"
        :label="t('telemetry.traces.fields.severity')"
        :value="log.severityText.toUpperCase()"
        :value-color="levelColors[log.severityText]?.color"
      />
      <TfoStatCard
        size="small"
        icon="flow"
        accent="info"
        :label="t('telemetry.traces.fields.hasTrace')"
        :value="log.traceId ? t('telemetry.traces.fields.yes') : t('telemetry.traces.fields.no')"
      />
      <TfoStatCard
        size="small"
        icon="tag-group"
        accent="success"
        :label="t('telemetry.traces.fields.attributes')"
        :value="Object.keys(log.attributes || {}).length"
      />
    </template>

    <template v-if="log">
      <div class="log-detail">
        <!-- Severity Banner -->
        <div
          class="status-banner"
          :class="log.severityText"
        >
          <TfoIcon
            :icon="
              log.severityText === 'error' || log.severityText === 'fatal'
                ? 'carbon:warning-alt-filled'
                : 'carbon:information'
            "
          />
          <span><strong>[ {{ log.severityText.toUpperCase() }} ] —
            {{ log.resource?.['service.name'] || '-' }}</strong></span>
        </div>

        <!-- Timestamp -->
        <TfoKeyValueTable
          :title="t('telemetry.logs.detail.timestampInfo')"
          icon="carbon:time"
          :rows="timestampRows"
          :copyable="true"
        />

        <!-- Severity -->
        <TfoKeyValueTable
          :title="t('telemetry.logs.detail.severity')"
          icon="carbon:warning-alt"
          :rows="severityRows"
        />

        <!-- Log Body — cohesive card matching the sibling key-value sections:
             full-bleed .section-header (same as tfo-kv-table head) + inset body,
             not a floating TfoSectionLabel chip above a detached grey box. -->
        <div class="section">
          <div class="section-header">
            <TfoIcon icon="carbon:text-align-left" />
            {{ t('telemetry.logs.detail.logBody') }}
          </div>
          <div class="summary-box">
            {{ log.body || '—' }}
          </div>
        </div>

        <!-- Trace Context -->
        <TfoKeyValueTable
          v-if="traceRows.length"
          :title="t('telemetry.logs.detail.traceContext')"
          icon="carbon:flow"
          :rows="traceRows"
          :copyable="true"
        />

        <!-- Resource Attributes -->
        <TfoKeyValueTable
          v-if="resourceRows.length"
          :title="t('telemetry.logs.detail.resourceAttributes')"
          icon="carbon:cube"
          :rows="resourceRows"
          :copyable="true"
        />

        <!-- Log Attributes -->
        <TfoKeyValueTable
          v-if="attributeRows.length"
          :title="t('telemetry.logs.detail.logAttributes')"
          icon="carbon:tag-group"
          :rows="attributeRows"
          :copyable="true"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('telemetry.traces.drawer.rawLogRecord')"
          :title="t('telemetry.traces.drawer.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>

    <template #foot>
      <div class="drawer-footer">
        <TfoButton
          variant="ghost"
          size="sm"
          @click="layoutStore.toggleDetailPanel(false)"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>
