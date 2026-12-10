<script setup lang="ts">
/**
 * PlaygroundCompletionPopup — QAN-Details-style right panel for one model's full
 * completion. Title = "Completion: [icon] model". Header stat strip (model /
 * latency / total tokens / est cost). Body renders the completion via
 * TfoMarkdownView (built-in Markdown ↔ Raw tab-rails). Footer exports the
 * completion to Docs / Word / RTF / PDF / JSON.
 */
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTabs, NTabPane } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoModelLabel,
  TfoMarkdownView,
  TfoButton,
  TfoIcon,
  TfoEmptyState,
} from "@/platform";
import { AiObsTraceViz } from "../../components";
import {
  downloadMarkdown,
  downloadWordDoc,
  downloadRtf,
  downloadPdf,
  downloadJson,
} from "@/utils/chat-export";
import { formatDuration, formatNumber } from "@/utils/format";
import { PROVIDER_TYPES, type ProviderType } from "@/types/llm";
import type { PlaygroundModelResult } from "@/api/ai-obs-playground";

const props = defineProps<{
  show: boolean;
  result: PlaygroundModelResult | null;
  /** The run's ai-obs trace id (dash-stripped runId) for the Traces tab. */
  traceId?: string;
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

function modelIcon(r: PlaygroundModelResult): string {
  return (
    PROVIDER_TYPES[(r.providerType || "") as ProviderType]?.icon ||
    "carbon:machine-learning-model"
  );
}

// Content tab-rails: Markdown | Raw | Traces. The Traces tab renders the run's
// APM-grade viz (waterfall + flame + stack traces) for this completion's trace;
// the ai-obs trace id is the run id with dashes stripped (same as the span writer).
const activeTab = ref<"markdown" | "raw" | "traces">("markdown");
const traceId = computed(() => props.traceId || "");

function baseName(): string {
  return `completion-${(props.result?.modelId || "model").replace(/\s+/g, "-")}`;
}
function completionMd(): string {
  return props.result?.response || "";
}
function exportMd() { downloadMarkdown(completionMd(), baseName()); }
function exportWord() { downloadWordDoc(completionMd(), baseName(), t("aiObsPlayground.completion.title")); }
function exportRtf() { downloadRtf(completionMd(), baseName()); }
function exportPdf() { downloadPdf(completionMd(), baseName(), t("aiObsPlayground.completion.title")); }
function exportJson() { downloadJson(props.result, baseName()); }
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :show="show"
    icon="carbon:document"
    @update:show="emit('update:show', $event)"
  >
    <template v-if="result" #title>
      <span class="completion-title">
        {{ t("aiObsPlayground.completion.title") }}:
        <TfoModelLabel :model="result.modelId || '—'" :provider="result.providerType" />
      </span>
    </template>

    <template v-if="result" #stats>
      <TfoStatCard
        size="small"
        :icon="modelIcon(result)"
        accent="primary"
        :label="t('aiObsPlayground.result.model')"
        :value="result.modelId || '—'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        accent="info"
        :label="t('aiObsPlayground.result.latency')"
        :value="formatDuration(result.latencyMs || 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chart-histogram"
        accent="warning"
        :label="t('aiObsPlayground.result.totalTokens')"
        :value="formatNumber(result.totalTokens || 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:currency-dollar"
        accent="success"
        :label="t('aiObsPlayground.result.cost')"
        :value="`$${(result.costEstimate || 0).toFixed(4)}`"
      />
    </template>

    <template v-if="result">
      <div class="detail-content">
        <!-- Markdown | Raw | Traces tab-rails. Model is already shown in the title
             + the stat strip, so no redundant model badge here. -->
        <NTabs v-model:value="activeTab" type="segment" animated>
          <NTabPane name="markdown" :tab="t('aiObsPlayground.completion.tabMarkdown')">
            <TfoMarkdownView :source="result.response" no-switch default-view="markdown" />
          </NTabPane>
          <NTabPane name="raw" :tab="t('aiObsPlayground.completion.tabRaw')">
            <TfoMarkdownView :source="result.response" no-switch default-view="raw" />
          </NTabPane>
          <NTabPane name="traces" :tab="t('aiObsPlayground.completion.tabTraces')">
            <!-- Fresh run → windowless fetch so just-created spans (timestamp
                 after the picker's snapshotted `to`) are not filtered out. -->
            <AiObsTraceViz
              v-if="activeTab === 'traces' && traceId"
              :trace-id="traceId"
              windowless
            />
            <TfoEmptyState
              v-else-if="!traceId"
              icon="carbon:chart-waterfall"
              :title="t('aiObsPlayground.completion.noTrace')"
            />
          </NTabPane>
        </NTabs>
      </div>
    </template>
    <TfoEmptyState
      v-else
      icon="carbon:document"
      :title="t('aiObsPlayground.completion.empty')"
    />

    <template #foot>
      <TfoButton variant="secondary" size="sm" @click="exportMd">
        <template #icon-left><TfoIcon icon="carbon:document" /></template>
        {{ t("aiObsPlayground.completion.saveDocs") }}
      </TfoButton>
      <TfoButton variant="secondary" size="sm" @click="exportWord">
        <template #icon-left><TfoIcon icon="carbon:doc" /></template>
        {{ t("aiObsPlayground.completion.saveWord") }}
      </TfoButton>
      <TfoButton variant="secondary" size="sm" @click="exportRtf">
        <template #icon-left><TfoIcon icon="carbon:text-font" /></template>
        {{ t("aiObsPlayground.completion.saveRtf") }}
      </TfoButton>
      <TfoButton variant="secondary" size="sm" @click="exportPdf">
        <template #icon-left><TfoIcon icon="carbon:document-pdf" /></template>
        {{ t("aiObsPlayground.completion.savePdf") }}
      </TfoButton>
      <TfoButton variant="secondary" size="sm" @click="exportJson">
        <template #icon-left><TfoIcon icon="carbon:code" /></template>
        {{ t("aiObsPlayground.completion.saveJson") }}
      </TfoButton>
      <TfoButton variant="ghost" @click="emit('update:show', false)">
        {{ t("common.cancel") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
