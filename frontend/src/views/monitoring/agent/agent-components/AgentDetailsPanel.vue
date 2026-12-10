<script setup lang="ts">
// AgentDetailsPanel — right-side detail panel built on the shared TfoDetailPanel
// shell (same design scheme as the tenancy / database / logs detail panels:
// .detail-panel > __head / __stats / __body / __foot). This is a SHELL refactor
// only — 100% of the original content (info tables, resource tables, charts,
// labels table, agent-logs action, events, raw JSON) is preserved and simply
// distributed into TfoDetailPanel's slots. Heavy sections stay split into
// separate SFCs under ./agent-details/ and loaded via defineAsyncComponent so
// their chunks + data fetches run in PARALLEL instead of blocking first paint.
import { computed, watch, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { AgentInfo } from "@/types/agent";
import { formatBytes } from "@/utils/format";
// Raw JSON is a tiny leaf section — import it synchronously (bundled with the
// panel) rather than as a separate async chunk, so it can never end up as a
// stale/404 chunk and always renders with the panel.
import AgentDetailsRawJson from "./agent-details/AgentDetailsRawJson.vue";

const AgentDetailsInfo = defineAsyncComponent(
  () => import("./agent-details/AgentDetailsInfo.vue"),
);
const AgentDetailsCharts = defineAsyncComponent(
  () => import("./agent-details/AgentDetailsCharts.vue"),
);
const AgentDetailsEvents = defineAsyncComponent(
  () => import("./agent-details/AgentDetailsEvents.vue"),
);

interface Props {
  show: boolean;
  agent: AgentInfo | null;
}

const props = defineProps<Props>();
const { t } = useI18n();

const emit = defineEmits<{
  "update:show": [value: boolean];
  "view-logs": [];
}>();

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open state
// so the existing index.vue wiring keeps working without changes.
const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);

type Accent = "success" | "warning" | "error";

const statusAccent = computed<Accent>(() => {
  if (props.agent?.status === "online") return "success";
  if (props.agent?.status === "warning") return "warning";
  return "error";
});

const statusColor = computed(() => {
  if (props.agent?.status === "online") return "#22c55e";
  if (props.agent?.status === "warning") return "#f59e0b";
  return "#ef4444";
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.agent) return [];
  return [
    {
      key: "telemetryflow.agent/status",
      value: props.agent.status,
      icon: "carbon:pulse",
      iconColor: statusColor.value,
      valueColor: statusColor.value,
    },
    {
      key: "system.os/platform",
      value: props.agent.systemInfo.platform,
      icon: "carbon:operations-record",
      iconColor: "#8b5cf6",
    },
    {
      key: "telemetryflow.agent/version",
      value: `v${props.agent.version}`,
      icon: "carbon:version",
      iconColor: "#22c55e",
      mono: true,
    },
    {
      key: "hardware.cpu/cores",
      value: props.agent.metrics?.cpu?.cores ?? 0,
      icon: "carbon:chip",
      iconColor: "#6366f1",
      mono: true,
    },
    {
      key: "hardware.memory/total",
      value: formatBytes(props.agent.metrics?.memory?.total ?? 0),
      icon: "carbon:memory",
      iconColor: "#0ea5e9",
      mono: true,
    },
  ];
});

function handleViewLogs() {
  emit("view-logs");
}
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.agent.detailTitle')"
    icon="carbon:user-avatar"
  >
    <!-- Stats row: small KPI cards (status, CPU %, memory %, version) -->
    <template v-if="agent" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:status-change"
        :accent="statusAccent"
        :value-color="statusColor"
        :label="t('monitoring.agent.statStatus')"
        :value="agent.status.toUpperCase()"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.agent.statCpu')"
        :value="`${(agent.metrics?.cpu?.usage ?? 0).toFixed(1)}%`"
      />
      <TfoStatCard
        size="small"
        icon="ph:memory-fill"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.agent.statMemory')"
        :value="`${(agent.metrics?.memory?.usedPercent ?? 0).toFixed(1)}%`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:version"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.agent.statVersion')"
        :value="`v${agent.version}`"
      />
    </template>

    <!-- Body: info + charts + labels + agent-logs + events + raw JSON -->
    <template v-if="agent">
      <!-- Status banner + Basic Information (async chunk) -->
      <AgentDetailsInfo :agent="agent" />

      <!-- Resource Usage + Trends (async chunk, owns its health fetch) -->
      <AgentDetailsCharts :show="show" :agent="agent" />

      <!-- Labels/Tags -->
      <TfoKeyValueColor
        :title="t('monitoring.agent.labels')"
        icon="carbon:tag-group"
        :rows="labelRows"
      />

      <!-- Events (async chunk, owns its events fetch) -->
      <AgentDetailsEvents :agent="agent" />

      <!-- Agent Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.agent.agentLogs')" />
        <div class="logs-action-card">
          <div class="logs-action-info">
            <TfoIcon icon="carbon:user-avatar" class="logs-action-icon" />
            <div class="logs-action-text">
              <span class="logs-action-title">{{
                t("monitoring.agent.viewAgentLogs")
              }}</span>
              <span class="logs-action-desc">{{
                t("monitoring.agent.viewAgentLogsDesc")
              }}</span>
            </div>
          </div>
          <TfoButton variant="primary" size="sm" @click="handleViewLogs">
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
            {{ t("monitoring.agent.viewLogs") }}
          </TfoButton>
        </div>
      </div>

      <!-- Raw JSON (async chunk) -->
      <AgentDetailsRawJson :agent="agent" />
    </template>

    <!-- Footer actions -->
    <template v-if="agent" #foot>
      <TfoButton
        variant="ghost"
        @click="emit('update:show', false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/agent/agent-components/AgentDetailsPanel.scss"
></style>
