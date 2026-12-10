<script setup lang="ts">
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoIcon, TfoStatCard, TfoKeyValueColor, TfoButton, type ColorKeyValueRow } from "@/platform";
import { formatTimestamp } from "@/utils/format";
import type { Exemplar } from "@/types";

interface Props {
  show: boolean;
  exemplar: Exemplar | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  correlation?: any;
}

const props = withDefaults(defineProps<Props>(), {
  exemplar: null,
  correlation: null,
});

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const router = useRouter();
const layoutStore = useLayoutStore();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && props.show) emit("update:show", false); });

function viewTrace(traceId: string) {
  router.push(`/traces/${traceId}`);
}

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.exemplar ?? {}) as unknown as Record<string, unknown>,
);

const basicRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.exemplar) return [];
  return [
    { key: t("telemetry.exemplars.metricName"), value: props.exemplar.metricName, icon: "carbon:chart-scatter", iconColor: "#6366f1", mono: true },
    { key: t("telemetry.exemplars.value"), value: props.exemplar.value.toFixed(4), icon: "carbon:meter", iconColor: "#0ea5e9", mono: true },
    { key: t("telemetry.exemplars.timestamp"), value: formatTimestamp(props.exemplar.timestamp), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
    { key: t("telemetry.exemplars.exemplarId"), value: props.exemplar.id, icon: "carbon:fingerprint-recognition", iconColor: "#8b5cf6", mono: true },
  ];
});

const correlationRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.exemplar) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t("telemetry.exemplars.traceId"), value: props.exemplar.traceId, icon: "carbon:flow", iconColor: "#6366f1", mono: true },
    { key: t("telemetry.exemplars.spanId"), value: props.exemplar.spanId, icon: "carbon:parent-child", iconColor: "#14b8a6", mono: true },
  ];
  if (props.correlation?.trace) {
    rows.push({ key: t("telemetry.exemplars.rootService"), value: props.correlation.trace.rootService, icon: "carbon:api", iconColor: "#0ea5e9" });
    rows.push({ key: t("telemetry.exemplars.duration"), value: `${props.correlation.trace.duration}ms`, icon: "carbon:time", iconColor: "#f59e0b", mono: true });
  }
  return rows;
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.exemplar?.labels) return [];
  return Object.entries(props.exemplar.labels).map(([k, v]) => ({
    key: k,
    value: typeof v === "object" ? JSON.stringify(v) : String(v),
    icon: "carbon:tag",
    iconColor: "#14b8a6",
    mono: true,
  }));
});

const relatedLogRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.correlation?.logs) return [];
  return [
    { key: t("telemetry.exemplars.totalLogs"), value: String(props.correlation.logs.count), icon: "carbon:document", iconColor: "#6366f1", mono: true },
    { key: t("telemetry.exemplars.errorLogs"), value: String(props.correlation.logs.errorCount), icon: "carbon:warning-alt", iconColor: "#ef4444", valueColor: props.correlation.logs.errorCount > 0 ? "#ef4444" : undefined, mono: true },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('telemetry.exemplars.detailPanelTitle')"
    icon="link"
  >
    <template v-if="exemplar" #title-extra>
      <span :title="`${exemplar.metricName} · ${formatTimestamp(exemplar.timestamp)}`">
        {{ exemplar.metricName }} · {{ formatTimestamp(exemplar.timestamp) }}
      </span>
    </template>

    <!-- Stat cards (top 2×2 grid, matches Span/Log Details) -->
    <template v-if="exemplar" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:chart-scatter"
        accent="primary"
        :label="t('telemetry.exemplars.stat.metric')"
        :value="exemplar.metricName"
      />
      <TfoStatCard
        size="small"
        icon="carbon:meter"
        accent="info"
        :label="t('telemetry.exemplars.value')"
        :value="exemplar.value.toFixed(4)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:flow"
        accent="warning"
        :label="t('telemetry.exemplars.stat.trace')"
        :value="exemplar.traceId.slice(0, 12) + '…'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:tag-group"
        accent="success"
        :label="t('telemetry.exemplars.labelsSection')"
        :value="Object.keys(exemplar.labels || {}).length"
      />
    </template>

    <template v-if="exemplar">
      <div class="log-detail">
        <!-- Status Banner -->
        <div class="status-banner info">
          <TfoIcon icon="carbon:chart-scatter" />
          <span><strong>{{ exemplar.metricName }}</strong> — {{ t('telemetry.exemplars.value') }} {{ exemplar.value.toFixed(4) }}</span>
        </div>

        <!-- Basic Info -->
        <TfoKeyValueColor
          :title="t('telemetry.exemplars.basicInfo')"
          icon="carbon:information"
          :rows="basicRows"
        />

        <!-- Trace Correlation -->
        <TfoKeyValueColor
          :title="t('telemetry.exemplars.traceCorrelation')"
          icon="carbon:flow"
          :rows="correlationRows"
        />

        <!-- Labels -->
        <TfoKeyValueColor
          v-if="labelRows.length"
          :title="t('telemetry.exemplars.labelsSection')"
          icon="carbon:tag-group"
          :rows="labelRows"
        />

        <!-- Related Logs -->
        <TfoKeyValueColor
          v-if="relatedLogRows.length"
          :title="t('telemetry.exemplars.relatedLogs')"
          icon="carbon:document"
          :rows="relatedLogRows"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('telemetry.exemplars.rawJsonTitle')"
          :title="t('telemetry.exemplars.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>

    <template #foot>
      <div class="drawer-footer">
        <TfoButton variant="primary" size="sm" @click="viewTrace(exemplar!.traceId)">
          <template #icon-left><TfoIcon icon="carbon:flow" /></template>
          {{ t('telemetry.exemplars.viewTrace') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="layoutStore.toggleDetailPanel(false)">
          <template #icon-left><TfoIcon icon="carbon:close" /></template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>
  </TfoDetailPanel>
</template>
