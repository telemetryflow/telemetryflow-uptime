<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoIcon, TfoStatCard, TfoKeyValueColor, TfoButton, type ColorKeyValueRow } from "@/platform";
import { formatTimestamp, formatDuration } from "@/utils/format";
import type { Span } from "@/types";

const props = defineProps<{
  show: boolean;
  span: Span | null;
  traceId: string;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.span ?? {}) as unknown as Record<string, unknown>,
);

const basicRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  return [
    { key: t("telemetry.traces.fields.service"),   value: props.span.serviceName, icon: "carbon:application", iconColor: "#6366f1" },
    { key: t("telemetry.traces.fields.operation"), value: props.span.name,         icon: "carbon:function", iconColor: "#0ea5e9", mono: true },
    { key: t("telemetry.traces.fields.kind"),      value: props.span.kind,         icon: "carbon:flow", iconColor: "#14b8a6" },
    { key: t("telemetry.traces.fields.duration"),  value: formatDuration(props.span.duration), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const idRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t("telemetry.traces.fields.spanId"),  value: props.span.spanId, icon: "carbon:parent-child", iconColor: "#8b5cf6", mono: true },
    { key: t("telemetry.traces.fields.traceId"), value: props.traceId,      icon: "carbon:flow", iconColor: "#6366f1", mono: true },
  ];
  if (props.span.parentSpanId) rows.push({ key: t("telemetry.traces.fields.parentSpan"), value: props.span.parentSpanId, icon: "carbon:tree-view", iconColor: "#14b8a6", mono: true });
  return rows;
});

const timingRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  return [
    { key: t("telemetry.traces.fields.startTime"), value: formatTimestamp(props.span.startTime),                    icon: "carbon:time", iconColor: "#22c55e", mono: true },
    { key: t("telemetry.traces.fields.endTime"),   value: formatTimestamp(props.span.startTime + props.span.duration), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
    { key: t("telemetry.traces.fields.duration"),  value: formatDuration(props.span.duration),                      icon: "carbon:hourglass", iconColor: "#0ea5e9", mono: true },
  ];
});

const statusRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  const isError = props.span.status.code === "error";
  const statusColor = isError ? "#ef4444" : "#22c55e";
  const rows: ColorKeyValueRow[] = [{ key: t("telemetry.traces.fields.statusCode"), value: props.span.status.code.toUpperCase(), icon: "carbon:pulse", iconColor: statusColor, valueColor: statusColor }];
  if (props.span.status.message) rows.push({ key: t("telemetry.traces.fields.message"), value: props.span.status.message, icon: "carbon:chat", iconColor: "#94a3b8" });
  return rows;
});

const attributeRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span?.attributes) return [];
  return Object.entries(props.span.attributes).map(([k, v]) => ({
    key: k,
    value: typeof v === "object" ? JSON.stringify(v) : String(v),
    icon: "carbon:tag",
    iconColor: "#14b8a6",
    mono: true,
  }));
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('telemetry.traces.spanDetails')"
    icon="flow"
  >
    <!-- Second header line: span kind + service as a code-styled chip -->
    <template
      v-if="span"
      #title-extra
    >
      <span :title="`${span.kind.toUpperCase()} · ${span.serviceName}`">{{ span.kind.toUpperCase() }} · {{ span.serviceName }}</span>
    </template>

    <!-- Stat cards (top 2×2 grid, matches Log Details) -->
    <template v-if="span" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:application"
        accent="primary"
        :label="t('telemetry.traces.fields.service')"
        :value="span.serviceName"
      />
      <TfoStatCard
        size="small"
        icon="carbon:flow"
        accent="info"
        :label="t('telemetry.traces.fields.kind')"
        :value="span.kind.toUpperCase()"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        accent="warning"
        :label="t('telemetry.traces.fields.duration')"
        :value="formatDuration(span.duration)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:tag-group"
        accent="success"
        :label="t('telemetry.traces.fields.attributes')"
        :value="Object.keys(span.attributes || {}).length"
      />
    </template>

    <template v-if="span">
      <div class="log-detail">
        <!-- Status Banner -->
        <div
          class="status-banner"
          :class="span.status.code === 'error' ? 'error' : 'success'"
        >
          <TfoIcon :icon="span.status.code === 'error' ? 'carbon:warning-alt-filled' : 'carbon:checkmark-filled'" />
          <span><strong>{{ span.status.code === 'error' ? t('telemetry.traces.drawer.errorSpan') : t('telemetry.traces.drawer.successfulSpan') }} — {{ span.kind.toUpperCase() }}</strong></span>
        </div>

        <!-- Basic Info -->
        <TfoKeyValueColor
          :title="t('telemetry.traces.drawer.basicInformation')"
          icon="carbon:information"
          :rows="basicRows"
        />

        <!-- Span Identifiers -->
        <TfoKeyValueColor
          :title="t('telemetry.traces.drawer.spanIdentifiers')"
          icon="carbon:identification"
          :rows="idRows"
        />

        <!-- Timing -->
        <TfoKeyValueColor
          :title="t('telemetry.traces.drawer.timing')"
          icon="carbon:time"
          :rows="timingRows"
        />

        <!-- Status -->
        <TfoKeyValueColor
          :title="t('telemetry.traces.drawer.status')"
          icon="carbon:status-partial-fail"
          :rows="statusRows"
        />

        <!-- Span Attributes -->
        <TfoKeyValueColor
          v-if="attributeRows.length"
          :title="t('telemetry.traces.drawer.spanAttributes')"
          icon="carbon:tag-group"
          :rows="attributeRows"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('telemetry.traces.drawer.rawSpanData')"
          :title="t('telemetry.traces.drawer.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>

    <template #foot>
      <div class="drawer-footer">
        <TfoButton variant="ghost" size="sm" @click="layoutStore.toggleDetailPanel(false)">
          <template #icon-left><TfoIcon icon="carbon:close" /></template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>
