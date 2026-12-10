<script setup lang="ts">
// Async-loaded section of AgentDetailsPanel: status banner + basic info.
// Basic Information renders through the global TfoKeyValueColor (colorful icon +
// colored label) info-table standard, matching ApplicationDetailPanel.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoKeyValueColor, type ColorKeyValueRow } from "@/platform";
import type { AgentInfo } from "@/types/agent";
import { formatTime } from "@/utils/format";

const props = defineProps<{
  agent: AgentInfo;
}>();
const { t } = useI18n();

const statusConfig: Record<
  string,
  { color: string; bg: string; borderColor: string }
> = {
  online: {
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
  },
  warning: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  offline: {
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
};

const agentStatus = computed(
  () => statusConfig[props.agent.status] || statusConfig.offline,
);

const infoRows = computed<ColorKeyValueRow[]>(() => [
  { key: t("monitoring.agent.fieldAgentId"), value: props.agent.id, icon: "carbon:fingerprint-recognition", iconColor: "#6366f1", mono: true },
  { key: t("monitoring.agent.fieldName"), value: props.agent.name, icon: "carbon:tag", iconColor: "#3b82f6" },
  { key: t("monitoring.agent.fieldHostname"), value: props.agent.systemInfo.hostname, icon: "carbon:bare-metal-server", iconColor: "#0ea5e9", mono: true },
  { key: t("monitoring.agent.fieldStatus"), value: props.agent.status.toUpperCase(), icon: "carbon:pulse", iconColor: agentStatus.value.color, valueColor: agentStatus.value.color },
  { key: t("monitoring.agent.fieldOperatingSystem"), value: props.agent.systemInfo.platform, icon: "carbon:screen", iconColor: "#8b5cf6" },
  { key: t("monitoring.agent.fieldVersion"), value: `v${props.agent.version}`, icon: "carbon:version", iconColor: "#14b8a6", mono: true },
  { key: t("monitoring.agent.fieldLastSeen"), value: formatTime(props.agent.lastSeen), icon: "carbon:time", iconColor: "#f59e0b", mono: true },
]);
</script>

<template>
  <!-- Status Banner -->
  <div
    class="status-banner"
    :class="agent.status"
    :style="{
      backgroundColor: agentStatus.bg,
      color: agentStatus.color,
      borderColor: agentStatus.borderColor,
    }"
  >
    <TfoIcon
      :icon="
        agent.status === 'online'
          ? 'carbon:checkmark-filled'
          : agent.status === 'warning'
            ? 'carbon:warning-filled'
            : 'carbon:error-filled'
      "
    />
    <span><strong>{{ agent.status.toUpperCase() }}</strong> -
      {{ agent.name }}</span>
  </div>

  <!-- Basic Information -->
  <TfoKeyValueColor
    :title="t('monitoring.agent.basicInformation')"
    icon="carbon:information"
    :rows="infoRows"
  />
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/agent/agent-components/AgentDetailsPanel.scss"></style>
