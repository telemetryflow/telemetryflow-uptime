<script setup lang="ts">
/**
 * AiInsightSection — per-issue AI root-cause summary (spec §14.4, Phase 4).
 * Loads the cached summary for the issue and lets the operator (re)generate it.
 * The summary is plain text (rendered without v-html — no XSS surface). Grouped
 * in one TfoSectionCard.
 */
import { onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard, TfoButton, TfoIcon, TfoBadge, TfoEmptyState } from "@/platform";
import { errorTrackingApi, type IssueAiSummary } from "@/api/error-tracking";

const props = defineProps<{ issueId: string }>();

const { t } = useI18n();

const loading = ref(false);
const generating = ref(false);
const result = ref<IssueAiSummary | null>(null);

async function load() {
  if (!props.issueId) return;
  loading.value = true;
  try {
    result.value = await errorTrackingApi.getIssueAiSummary(props.issueId);
  } catch (err: any) {
    console.error("[ErrorTracking] ai-summary load error:", err?.response?.data ?? err?.message ?? err);
    result.value = null;
  } finally {
    loading.value = false;
  }
}

async function regenerate() {
  if (!props.issueId) return;
  generating.value = true;
  try {
    result.value = await errorTrackingApi.regenerateIssueAiSummary(props.issueId);
  } catch (err: any) {
    console.error("[ErrorTracking] ai-summary regenerate error:", err?.response?.data ?? err?.message ?? err);
  } finally {
    generating.value = false;
  }
}

onMounted(load);
watch(() => props.issueId, load);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.detail.tab.ai')"
    icon="carbon:ai-status"
  >
    <template #actions>
      <TfoButton
        variant="info"
        size="sm"
        :loading="generating"
        @click="regenerate"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:ai-generate" />
        </template>
        {{ result?.summary ? t('monitoring.errorTracking.ai.regenerate') : t('monitoring.errorTracking.ai.generate') }}
      </TfoButton>
    </template>

    <template v-if="result?.summary">
      <div class="et-ai-meta">
        <TfoBadge :variant="result.cached ? 'default' : 'success'">
          {{ result.cached ? t('monitoring.errorTracking.ai.cached') : t('monitoring.errorTracking.ai.fresh') }}
        </TfoBadge>
        <span
          v-if="result.generatedAt"
          class="et-ai-meta__time"
        >{{ result.generatedAt }}</span>
      </div>
      <p class="et-ai-summary">
        {{ result.summary }}
      </p>
      <p class="et-ai-disclaimer">
        {{ t('monitoring.errorTracking.ai.disclaimer') }}
      </p>
    </template>

    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:ai-status"
      :title="t('monitoring.errorTracking.ai.empty.title')"
      :description="t('monitoring.errorTracking.ai.empty.description')"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/error-tracking/detail.scss"></style>
