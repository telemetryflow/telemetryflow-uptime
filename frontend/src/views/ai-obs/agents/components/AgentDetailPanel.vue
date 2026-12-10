<script setup lang="ts">
/**
 * AgentDetailPanel — right-side drawer for a registered agent. Follows the TFO
 * Right Panel minimum standard: title + subtitle + close, a 4-card small stat
 * strip, a status banner, TfoSectionLabel headers, a TfoKeyValueColor info
 * table, a TfoRawJsonSection, and a ghost-button footer.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoRawJsonSection,
  TfoButton,
  TfoIcon,
} from "@/platform";
import AgentTrendsSection from "./AgentTrendsSection.vue";
import type { RegisteredAgent } from "@/api/ai-obs-monitors";

const { t } = useI18n();

const props = defineProps<{
  agent: RegisteredAgent | null;
}>();

const emit = defineEmits<{
  close: [];
  deactivate: [agent: RegisteredAgent];
}>();

const statusType = (
  s: string,
): "success" | "warning" | "error" | "default" =>
  s === "active" ? "success" : s === "paused" ? "warning" : "default";

const infoRows = computed(() => {
  const a = props.agent;
  if (!a) return [];
  return [
    {
      key: t("aiObsAgents.detail.slug"),
      value: a.slug,
      icon: "carbon:tag",
      iconColor: "#6366f1",
      mono: true,
    },
    {
      key: t("aiObsAgents.detail.owner"),
      value: a.owner || t("common.unknown"),
      icon: "carbon:user",
      iconColor: "#0ea5e9",
    },
    {
      key: t("aiObsAgents.detail.description"),
      value: a.description || "—",
      icon: "carbon:document",
      iconColor: "#64748b",
    },
    {
      key: t("aiObsAgents.detail.id"),
      value: a.id,
      icon: "carbon:fingerprint",
      iconColor: "#f59e0b",
      mono: true,
    },
  ];
});
</script>

<template>
  <TfoDetailPanel
    :title="props.agent?.name ?? t('aiObsAgents.detail.title')"
    :subtitle="props.agent?.slug ?? ''"
    icon="carbon:bot"
  >
    <template #stats>
      <TfoStatCard
        size="small"
        :label="t('aiObsAgents.detail.kind')"
        :value="props.agent ? t(`aiObsAgents.kind.${props.agent.agentKind}`, props.agent.agentKind) : '—'"
        icon="category"
        accent="info"
        format="none"
      />
      <TfoStatCard
        size="small"
        :label="t('aiObsAgents.detail.sourceStat')"
        :value="props.agent ? props.agent.source : '—'"
        icon="enterprise"
        accent="primary"
        format="none"
      />
      <TfoStatCard
        size="small"
        :label="t('aiObsAgents.detail.statusStat')"
        :value="props.agent ? t(`aiObsAgents.status.${props.agent.status}`, props.agent.status) : '—'"
        icon="pulse"
        :accent="props.agent && props.agent.status === 'active' ? 'success' : 'warning'"
        format="none"
      />
      <TfoStatCard
        size="small"
        :label="t('aiObsAgents.detail.updatedStat')"
        :value="props.agent ? new Date(props.agent.updatedAt).toLocaleDateString() : '—'"
        icon="time"
        accent="default"
        format="none"
      />
    </template>

    <template #default>
      <div v-if="props.agent" class="status-banner">
        <TfoIcon icon="carbon:bot" :size="18" />
        <span>{{ props.agent.name }}</span>
        <NTag :type="statusType(props.agent.status)" size="small" :bordered="false">
          {{ t(`aiObsAgents.status.${props.agent.status}`, props.agent.status) }}
        </NTag>
      </div>

      <TfoKeyValueColor
        :title="t('aiObsAgents.detail.infoSection')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <AgentTrendsSection v-if="props.agent" :slug="props.agent.slug" />

      <TfoRawJsonSection
        v-if="props.agent"
        :data="(props.agent as unknown as Record<string, unknown>)"
        :label="t('aiObsAgents.detail.rawJson')"
        :title="t('aiObsAgents.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template #foot>
      <TfoButton
        v-if="props.agent && props.agent.status === 'active'"
        variant="ghost"
        @click="emit('deactivate', props.agent)"
      >
        <template #icon-left><TfoIcon icon="carbon:pause-outline" /></template>
        {{ t("aiObsAgents.detail.deactivate") }}
      </TfoButton>
      <TfoButton variant="ghost" @click="emit('close')">
        <template #icon-left><TfoIcon icon="carbon:close" /></template>
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
