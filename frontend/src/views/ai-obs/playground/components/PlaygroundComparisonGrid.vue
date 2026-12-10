<script setup lang="ts">
/**
 * PlaygroundComparisonGrid — side-by-side comparison, one TfoCard per model
 * (response + latency/tokens/cost + status). ONE TfoSectionCard wraps the grid.
 * Failure-isolated: a model with status "error" shows its error, not a crash.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoCard,
  TfoBadge,
  TfoButton,
  TfoEmptyState,
  TfoKeyValueColor,
  TfoModelLabel,
  TfoMarkdownView,
  TfoIcon,
} from "@/platform";
import PlaygroundCompletionPopup from "./PlaygroundCompletionPopup.vue";
import { formatNumber } from "@/utils/format";
import { PROVIDER_TYPES } from "@/types/llm";
import type { PlaygroundModelResult } from "@/api/ai-obs-playground";

/** Official BYOLLM provider icon for a result row (falls back to a generic ML icon). */
function providerIcon(r: PlaygroundModelResult): string {
  return (
    PROVIDER_TYPES[r.providerType as keyof typeof PROVIDER_TYPES]?.icon ||
    "carbon:machine-learning-model"
  );
}

const { t } = useI18n();

const props = defineProps<{
  results: PlaygroundModelResult[];
  running?: boolean;
  /** The run's ai-obs trace id (dash-stripped runId) for the completion Traces tab. */
  traceId?: string;
}>();

const hasData = computed(() => props.results.length > 0);

// Completion popup (QAN-Details style, raw/markdown tab-rails + stat header).
const showCompletion = ref(false);
const completionResult = ref<PlaygroundModelResult | null>(null);
function openCompletion(r: PlaygroundModelResult) {
  completionResult.value = r;
  showCompletion.value = true;
}

function metricRows(r: PlaygroundModelResult) {
  return [
    {
      key: t("aiObsPlayground.result.model"),
      // Value rendered via #value-model slot → TfoModelLabel (official provider icon
      // left of the model name). See template below.
      slot: "model",
      icon: "carbon:machine-learning-model",
      iconColor: "#6366f1",
    },
    {
      key: t("aiObsPlayground.result.provider"),
      value: r.providerType || "—",
      icon: "carbon:connect",
      iconColor: "#f59e0b",
      mono: true,
    },
    {
      key: t("aiObsPlayground.result.latency"),
      value: `${formatNumber(r.latencyMs)} ms`,
      icon: "carbon:time",
      iconColor: "#3b82f6",
      mono: true,
    },
    {
      key: t("aiObsPlayground.result.tokens"),
      value: `${formatNumber(r.promptTokens)} / ${formatNumber(r.completionTokens)} (${formatNumber(r.totalTokens)})`,
      icon: "carbon:chart-histogram",
      iconColor: "#8b5cf6",
      mono: true,
    },
    {
      key: t("aiObsPlayground.result.cost"),
      value: `$${r.costEstimate.toFixed(6)}`,
      icon: "carbon:currency-dollar",
      iconColor: "#22c55e",
      mono: true,
    },
    {
      key: t("aiObsPlayground.result.status"),
      value:
        r.status === "success"
          ? t("aiObsPlayground.result.success")
          : t("aiObsPlayground.result.error"),
      icon: r.status === "success" ? "carbon:checkmark-filled" : "carbon:warning-filled",
      iconColor: r.status === "success" ? "#22c55e" : "#ef4444",
      valueColor: r.status === "success" ? "#22c55e" : "#ef4444",
    },
    {
      key: t("aiObsPlayground.result.responseLength"),
      value: `${formatNumber((r.response || "").length)} ${t("aiObsPlayground.result.chars")}`,
      icon: "carbon:text-align-left",
      iconColor: "#0ea5e9",
      mono: true,
    },
  ];
}
</script>

<template>
  <TfoSectionCard :title="t('aiObsPlayground.sections.comparison')" icon="carbon:compare">
    <TfoEmptyState
      v-if="!hasData && !running"
      icon="carbon:compare"
      :title="t('aiObsPlayground.empty.title')"
      :body="t('aiObsPlayground.empty.body')"
    />

    <!-- Running: non-streaming, so show an active loading state while the models
         generate (extended-thinking models can take a while). -->
    <div v-else-if="!hasData && running" class="playground-loading">
      <TfoIcon icon="carbon:circle-dash" :size="28" class="playground-loading__spin" />
      <p class="playground-loading__title">{{ t("aiObsPlayground.running.title") }}</p>
      <p class="playground-loading__sub">{{ t("aiObsPlayground.running.sub") }}</p>
    </div>

    <div v-else class="grid grid--2">
      <TfoCard
        v-for="r in results"
        :key="r.providerId"
        :title="r.modelId || r.providerName"
        :icon="providerIcon(r)"
      >
        <template #actions>
          <TfoButton
            v-if="r.status === 'success'"
            variant="ghost"
            size="sm"
            @click="openCompletion(r)"
          >
            <template #icon-left><TfoIcon icon="carbon:document" /></template>
            {{ t("aiObsPlayground.completion.view") }}
          </TfoButton>
          <TfoBadge :variant="r.status === 'success' ? 'success' : 'error'">
            {{
              r.status === "success"
                ? t("aiObsPlayground.result.success")
                : t("aiObsPlayground.result.error")
            }}
          </TfoBadge>
        </template>

        <div class="playground-result">
          <!-- Error: clear failure banner (icon + message) instead of raw text -->
          <div v-if="r.status === 'error'" class="playground-result__error">
            <TfoIcon icon="carbon:warning-alt" :size="18" class="playground-result__error-icon" />
            <div class="playground-result__error-body">
              <span class="playground-result__error-title">{{ t("aiObsPlayground.result.error") }}</span>
              <span class="playground-result__error-msg">{{ r.error || t("aiObsPlayground.errors.run") }}</span>
            </div>
          </div>
          <!-- Readonly response: Markdown preview + Raw toggle (TfoMarkdownView) -->
          <TfoMarkdownView v-else :source="r.response" />

          <TfoKeyValueColor
            :title="t('aiObsPlayground.result.metrics')"
            icon="carbon:meter"
            :rows="metricRows(r)"
          >
            <template #value-model>
              <TfoModelLabel
                :model="r.modelId || '—'"
                :provider="r.providerType"
                :badge="false"
              />
            </template>
          </TfoKeyValueColor>
        </div>
      </TfoCard>
    </div>

    <PlaygroundCompletionPopup
      :show="showCompletion"
      :result="completionResult"
      :trace-id="props.traceId"
      @update:show="showCompletion = $event"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-obs/playground-comparison.scss"></style>
