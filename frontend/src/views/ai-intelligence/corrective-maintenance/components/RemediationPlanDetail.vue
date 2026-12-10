<script setup lang="ts">
// RemediationPlanDetail — right-side detail panel built on the shared
// TfoDetailPanel shell (head / stats / body / foot). Shell refactor only: all
// original plan data + formatting is preserved and distributed into the panel
// slots (stat cards + TfoKeyValueTable sections + TfoRawJson + the existing
// ActionStepTimeline). Parent contract (v-if mount + :plan + @close) is
// unchanged — the panel is opened on mount and closed on unmount.
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import { useAIIntelligenceStore } from "@/store/ai-intelligence";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatDateTime } from "@/utils/format";
import ActionStepTimeline from "./ActionStepTimeline.vue";
import type { RemediationPlan } from "@/types/ai-intelligence";

const props = defineProps<{ plan: RemediationPlan | null }>();
const emit = defineEmits<{ (e: "close"): void }>();

const { t } = useI18n();
const store = useAIIntelligenceStore();
const layoutStore = useLayoutStore();

onMounted(async () => {
  layoutStore.toggleDetailPanel(true);
  if (props.plan?.id) await store.fetchPlan(props.plan.id);
});
onUnmounted(() => {
  layoutStore.toggleDetailPanel(false);
});

// Closing the panel (backdrop / header X / layout store) bubbles up as @close so
// the parent's v-if unmount keeps working.
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v) emit("close");
  },
);

const detail = computed(() => store.selectedPlan ?? props.plan);

type Accent = "default" | "warning" | "success" | "error" | "info";

function statusAccent(status: string): Accent {
  const map: Record<string, Accent> = {
    proposed: "warning",
    approved: "info",
    executing: "info",
    completed: "success",
    failed: "error",
    rejected: "default",
  };
  return map[status] ?? "default";
}

function riskAccent(risk: string): Accent {
  return risk === "high" ? "error" : risk === "medium" ? "warning" : "default";
}

const llmRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d?.llmModel) return [];
  const rows: ColorKeyValueRow[] = [
    {
      key: t("aiIntelligence.correctiveMaintenance.detail.model"),
      value: d.llmModel,
      icon: "carbon:watson",
      iconColor: "#8b5cf6",
      mono: true,
    },
    {
      key: t("aiIntelligence.correctiveMaintenance.detail.latency"),
      value: `${d.llmLatencyMs}ms`,
      icon: "carbon:time",
      iconColor: "#0ea5e9",
      mono: true,
    },
  ];
  if (d.llmTokensUsed) {
    rows.push({
      key: t("aiIntelligence.correctiveMaintenance.detail.tokens"),
      value: d.llmTokensUsed,
      icon: "carbon:chart-custom",
      iconColor: "#14b8a6",
      mono: true,
    });
  }
  return rows;
});

const timelineRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d) return [];
  const rows: ColorKeyValueRow[] = [
    {
      key: t("aiIntelligence.correctiveMaintenance.detail.created"),
      value: formatDateTime(d.createdAt ?? ""),
      icon: "carbon:add-alt",
      iconColor: "#6366f1",
      mono: true,
    },
  ];
  if (d.approvedAt)
    rows.push({
      key: t("aiIntelligence.correctiveMaintenance.detail.approved"),
      value: formatDateTime(d.approvedAt),
      icon: "carbon:checkmark-outline",
      iconColor: "#3b82f6",
      mono: true,
    });
  if (d.completedAt)
    rows.push({
      key: t("aiIntelligence.correctiveMaintenance.detail.completed"),
      value: formatDateTime(d.completedAt),
      icon: "carbon:checkmark-filled",
      iconColor: "#22c55e",
      mono: true,
    });
  if (d.failedAt)
    rows.push({
      key: t("aiIntelligence.correctiveMaintenance.detail.failed"),
      value: formatDateTime(d.failedAt),
      icon: "carbon:close-filled",
      iconColor: "#ef4444",
      mono: true,
    });
  return rows;
});

const triggerContext = computed<Record<string, unknown>>(
  () => (detail.value?.triggerContext ?? {}) as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    :title="detail?.title ?? t('aiIntelligence.correctiveMaintenance.detail.title')"
    icon="carbon:tool-kit"
    :loading="!detail"
  >
    <!-- Stats row -->
    <template
      v-if="detail"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:flow"
        :accent="statusAccent(detail.status)"
        :label="t('aiIntelligence.correctiveMaintenance.detail.status')"
        :value="detail.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:warning-hex"
        :accent="riskAccent(detail.riskLevel)"
        :label="t('aiIntelligence.correctiveMaintenance.detail.riskLevel')"
        :value="detail.riskLevel"
      />
      <TfoStatCard
        size="small"
        icon="carbon:flash"
        accent="info"
        :label="t('aiIntelligence.correctiveMaintenance.detail.trigger')"
        :value="detail.triggerType"
      />
      <TfoStatCard
        size="small"
        icon="carbon:list-checked"
        accent="primary"
        :label="t('aiIntelligence.correctiveMaintenance.detail.actions')"
        :value="String(detail.actions?.length ?? 0)"
      />
    </template>

    <!-- Body -->
    <template v-if="detail">
      <!-- Root Cause -->
      <div
        v-if="detail.rootCauseHypothesis"
        class="detail-section"
      >
        <TfoSectionLabel
          icon="carbon:search-locate"
          :label="t('aiIntelligence.correctiveMaintenance.detail.rootCause')"
        />
        <p class="narrative-text">
          {{ detail.rootCauseHypothesis }}
        </p>
      </div>

      <!-- Description -->
      <div
        v-if="detail.description"
        class="detail-section"
      >
        <TfoSectionLabel
          icon="carbon:document"
          :label="t('aiIntelligence.correctiveMaintenance.detail.description')"
        />
        <p class="narrative-text">
          {{ detail.description }}
        </p>
      </div>

      <!-- LLM Metadata -->
      <TfoKeyValueColor
        v-if="llmRows.length"
        :title="t('aiIntelligence.correctiveMaintenance.detail.llmMetadata')"
        icon="carbon:watson"
        :rows="llmRows"
      />

      <!-- Trigger Context -->
      <TfoRawJsonSection
        v-if="detail.triggerContext"
        :data="triggerContext"
        :label="t('aiIntelligence.correctiveMaintenance.detail.triggerContext')"
        :title="t('aiIntelligence.correctiveMaintenance.detail.viewTriggerContext')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />

      <!-- Timeline -->
      <TfoKeyValueColor
        :title="t('aiIntelligence.correctiveMaintenance.detail.timeline')"
        icon="carbon:time"
        :rows="timelineRows"
      />

      <!-- Remediation Actions -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:list-checked"
          :label="t('aiIntelligence.correctiveMaintenance.detail.remediationActions', { n: detail.actions?.length ?? 0 })"
        />
        <ActionStepTimeline :actions="detail.actions ?? []" />
      </div>
    </template>

    <!-- Footer -->
    <template #foot>
      <TfoButton
        variant="ghost"
        @click="emit('close')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/corrective-maintenance/components/ActionStepTimeline.scss"></style>
