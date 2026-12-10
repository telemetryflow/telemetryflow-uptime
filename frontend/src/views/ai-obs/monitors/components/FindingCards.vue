<script setup lang="ts">
/**
 * FindingCards — severity-colored grid of finding cards. Each finding renders a
 * TfoCard with a severity badge (critical/warning/info), the affected model +
 * metric, and the current-vs-prior delta. Presentational only.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoCard, TfoEmptyState, TfoKeyValueColor, TfoSectionCard } from "@/platform";
import type { AiObsFinding, FindingSeverity } from "@/api/ai-obs-monitors";

const { t } = useI18n();

const props = defineProps<{
  findings: AiObsFinding[];
}>();

const hasData = computed(() => props.findings.length > 0);

const severityType = (
  s: FindingSeverity,
): "error" | "warning" | "info" =>
  s === "critical" ? "error" : s === "warning" ? "warning" : "info";

const fmtValue = (f: AiObsFinding, v: number): string =>
  f.metric === "cost" ? `$${v.toFixed(4)}` : `${Math.round(v)} ms`;
</script>

<template>
  <TfoSectionCard
    :title="t('aiObsMonitors.findings.sectionTitle')"
    icon="carbon:warning-alt"
  >
    <template #actions>
      <span v-if="hasData" class="tfo-badge is-info">{{ props.findings.length }}</span>
    </template>

    <TfoEmptyState
      v-if="!hasData"
      icon="carbon:checkmark-outline"
      :title="t('aiObsMonitors.findings.emptyTitle')"
      :body="t('aiObsMonitors.findings.emptyBody')"
    />
    <div v-else class="grid grid--3">
    <TfoCard
      v-for="f in props.findings"
      :key="f.id"
      :title="f.title"
      :icon="f.metric === 'cost' ? 'carbon:currency-dollar' : 'carbon:time'"
    >
      <template #actions>
        <NTag :type="severityType(f.severity)" size="small" :bordered="false">
          {{ t(`aiObsMonitors.severity.${f.severity}`) }}
        </NTag>
      </template>
      <TfoKeyValueColor
        :title="t('aiObsMonitors.findings.detail')"
        icon="carbon:analytics"
        :rows="[
          {
            key: t('aiObsMonitors.findings.model'),
            value: f.modelId,
            icon: 'carbon:machine-learning-model',
            iconColor: '#6366f1',
            mono: true,
          },
          {
            key: t('aiObsMonitors.findings.current'),
            value: fmtValue(f, f.currentMean),
            icon: 'carbon:meter',
            iconColor: '#0ea5e9',
            mono: true,
          },
          {
            key: t('aiObsMonitors.findings.prior'),
            value: fmtValue(f, f.priorMean),
            icon: 'carbon:time',
            iconColor: '#64748b',
            mono: true,
          },
          {
            key: t('aiObsMonitors.findings.pctChange'),
            value: `${f.pctChange > 0 ? '+' : ''}${f.pctChange.toFixed(1)}%`,
            icon: 'carbon:chart-line',
            iconColor: f.pctChange > 0 ? '#ef4444' : '#22c55e',
            valueColor: f.pctChange > 0 ? '#ef4444' : '#22c55e',
            mono: true,
          },
          {
            key: t('aiObsMonitors.findings.zScore'),
            value: f.zScore.toFixed(2),
            icon: 'carbon:function',
            iconColor: '#f59e0b',
            mono: true,
          },
        ]"
      />
    </TfoCard>
    </div>
  </TfoSectionCard>
</template>
