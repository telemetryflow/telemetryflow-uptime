<script setup lang="ts">
/**
 * AiObsSpanDetailPanel — right-side evidence drawer for a single LLM span.
 * Shows the model/provider, token + cost evidence, status, and the masked
 * prompt/completion previews the span writer persists. Follows the TFO
 * right-panel standard (stat strip + TfoKeyValueColor sections + raw JSON +
 * ghost footer).
 */
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoIcon, TfoStatCard, TfoKeyValueColor, TfoModelLabel, TfoButton, type ColorKeyValueRow } from "@/platform";
import { formatDuration, formatNumber, formatTimestamp } from "@/utils/format";
import { PROVIDER_TYPES, type ProviderType } from "@/types/llm";
import type { LlmSpan } from "@/api/ai-obs";

const props = defineProps<{
  show: boolean;
  span: LlmSpan | null;
  traceId: string;
}>();

const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);

const isError = computed(() => (props.span?.status_code || "").toLowerCase() === "error");
// Official provider icon for the MODEL stat card (falls back to a generic ML icon).
const modelIcon = computed(
  () =>
    PROVIDER_TYPES[(props.span?.provider_type || "") as ProviderType]?.icon ||
    "carbon:machine-learning-model",
);
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.span ?? {}) as unknown as Record<string, unknown>,
);

const modelRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  return [
    { key: t("aiObs.detail.span.model"), slot: "model", icon: "carbon:machine-learning-model", iconColor: "#6366f1" },
    { key: t("aiObs.detail.span.provider"), value: props.span.provider_type || "—", icon: "carbon:plug", iconColor: "#0ea5e9" },
    { key: t("aiObs.detail.span.operation"), value: props.span.name || "—", icon: "carbon:function", iconColor: "#14b8a6", mono: true },
    { key: t("aiObs.detail.span.kind"), value: (props.span.span_kind || "LLM").toUpperCase(), icon: "carbon:flow", iconColor: "#a855f7" },
  ];
});

const usageRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  return [
    { key: t("aiObs.detail.span.promptTokens"), value: formatNumber(props.span.prompt_tokens || 0), icon: "carbon:arrow-up", iconColor: "#f59e0b", mono: true },
    { key: t("aiObs.detail.span.completionTokens"), value: formatNumber(props.span.completion_tokens || 0), icon: "carbon:arrow-down", iconColor: "#f97316", mono: true },
    { key: t("aiObs.detail.span.totalTokens"), value: formatNumber(props.span.total_tokens || 0), icon: "carbon:summary-kpi", iconColor: "#22c55e", mono: true },
    { key: t("aiObs.detail.span.cost"), value: `$${(props.span.cost_estimate || 0).toFixed(6)}`, icon: "carbon:currency-dollar", iconColor: "#10b981", mono: true },
    { key: t("aiObs.detail.span.latency"), value: formatDuration(props.span.latency_ms || 0), icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
  ];
});

const statusRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  const color = isError.value ? "#ef4444" : "#22c55e";
  const rows: ColorKeyValueRow[] = [
    { key: t("aiObs.detail.span.status"), value: (props.span.status_code || "unset").toUpperCase(), icon: "carbon:pulse", iconColor: color, valueColor: color },
    { key: t("aiObs.detail.span.timestamp"), value: formatTimestamp(new Date(props.span.timestamp).getTime()), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
  if (props.span.error_type) {
    rows.push({ key: t("aiObs.detail.span.errorType"), value: props.span.error_type, icon: "carbon:warning-alt", iconColor: "#ef4444" });
  }
  return rows;
});

const contentRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.span) return [];
  const rows: ColorKeyValueRow[] = [];
  if (props.span.prompt_summary) rows.push({ key: t("aiObs.detail.span.prompt"), value: props.span.prompt_summary, icon: "carbon:chat", iconColor: "#6366f1", mono: true });
  if (props.span.completion_summary) rows.push({ key: t("aiObs.detail.span.completion"), value: props.span.completion_summary, icon: "carbon:ai-results", iconColor: "#14b8a6", mono: true });
  return rows;
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('aiObs.detail.span.title')"
    icon="machine-learning-model"
  >
    <template v-if="span" #title-extra>
      <span :title="`${(span.span_kind || 'LLM').toUpperCase()} · ${span.model_id}`">
        {{ (span.span_kind || 'LLM').toUpperCase() }} · {{ span.model_id }}
      </span>
    </template>

    <template v-if="span" #stats>
      <TfoStatCard
        size="small"
        :icon="modelIcon"
        accent="primary"
        :label="t('aiObs.detail.span.model')"
        :value="span.model_id || '—'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        accent="info"
        :label="t('aiObs.detail.span.latency')"
        :value="formatDuration(span.latency_ms || 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:summary-kpi"
        accent="warning"
        :label="t('aiObs.detail.span.totalTokens')"
        :value="formatNumber(span.total_tokens || 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:currency-dollar"
        accent="success"
        :label="t('aiObs.detail.span.cost')"
        :value="`$${(span.cost_estimate || 0).toFixed(4)}`"
      />
    </template>

    <template v-if="span">
      <div class="log-detail">
        <div class="status-banner" :class="isError ? 'error' : 'success'">
          <TfoIcon :icon="isError ? 'carbon:warning-alt-filled' : 'carbon:checkmark-filled'" />
          <span>
            <strong>
              {{ isError ? t('aiObs.detail.span.errorSpan') : t('aiObs.detail.span.okSpan') }}
              — {{ span.model_id }}
            </strong>
          </span>
        </div>

        <TfoKeyValueColor
          :title="t('aiObs.detail.span.sectionModel')"
          icon="carbon:machine-learning-model"
          :rows="modelRows"
        >
          <template #value-model>
            <TfoModelLabel
              :model="span?.model_id || '—'"
              :provider="span?.provider_type"
              :badge="false"
            />
          </template>
        </TfoKeyValueColor>
        <TfoKeyValueColor
          :title="t('aiObs.detail.span.sectionUsage')"
          icon="carbon:meter"
          :rows="usageRows"
        />
        <TfoKeyValueColor
          :title="t('aiObs.detail.span.sectionStatus')"
          icon="carbon:status-partial-fail"
          :rows="statusRows"
        />
        <TfoKeyValueColor
          v-if="contentRows.length"
          :title="t('aiObs.detail.span.sectionContent')"
          icon="carbon:document"
          :rows="contentRows"
        />

        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('aiObs.detail.span.rawData')"
          :title="t('aiObs.detail.span.viewRawJson')"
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
