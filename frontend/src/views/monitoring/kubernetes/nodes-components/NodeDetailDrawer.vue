<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// NodeDetailDrawer — right-side detail panel built on the shared TfoDetailPanel
// shell (same design scheme as the Agent Monitoring detail panel:
// .detail-panel > head / stats / body / foot). Shell refactor only: every
// hand-rolled key/value block is now a TfoKeyValueTable, and the inline raw
// JSON viewer is the shared TfoRawJson (via NodeDetailRawJson). Stat cards,
// sparkline minigraphs and the ResourceEventsSection are preserved.
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { useKubernetesStore } from "@/store/kubernetes";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import { findNodeSeries } from "../shared/nodeSeriesMatch";
import { TfoButton, TfoSectionLabel } from "@/platform";
import { NInput, NSpin, NEmpty } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type { NodeTableData } from "../useNodesData";

interface NodeConditions {
  DiskPressure?: boolean;
  MemoryPressure?: boolean;
  PIDPressure?: boolean;
  NetworkUnavailable?: boolean;
}
interface SelectedNodeDataLike {
  conditions?: NodeConditions;
}
interface ChartSeriesLike {
  name?: string;
  data: Array<readonly [number, number]>;
}
interface InlineLogLine {
  timestamp: string;
  containerName: string;
  logLine: string;
}
const props = defineProps<{
  selectedNode: NodeTableData | null;
  selectedNodeData: SelectedNodeDataLike | null;
  roleColorMap: Record<string, "info" | "warning">;
  cpuDisplayValue: string;
  memoryDisplayValue: string;
  diskDisplayValue: string;
  selectedNodeCpuSeries: ChartSeriesLike[];
  selectedNodeMemorySeries: ChartSeriesLike[];
  selectedNodeDiskSeries: ChartSeriesLike[];
  selectedNodeNetworkSeries: ChartSeriesLike[];
  nodeEvents: ResourceEvent[];
  inlineLogsVisible: boolean;
  inlineLogsLoading: boolean;
  inlineLogsError: string;
  filteredInlineLogs: InlineLogLine[];
}>();

const emit = defineEmits<{
  "load-logs": [];
  "view-logs": [];
}>();

const show = defineModel<boolean>("show", { default: false });
const inlineLogsSearch = defineModel<string>("inlineLogsSearch", {
  default: "",
});

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing nodes.vue wiring keeps working without changes.
const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(
  () => show.value,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && show.value) show.value = false;
  },
);

// --- Trends (compact 4-chart 2×2, matched to the selected node by name) ---
const k8sStore = useKubernetesStore();
const { nodeMetricsCpu, nodeMetricsMemory, diskByNode, networkByNode } =
  storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Exact → longest-prefix match (shared/nodeSeriesMatch.ts). A loose includes()
// made several nodes share the same trend series. Empty → empty plot (no fabrication).
function pickData(
  all: TimeSeriesData[],
  name: string | undefined,
): [number, number][] {
  const k = (name ?? "").trim();
  if (!k) return [];
  const hit = findNodeSeries(all, k);
  return hit ? hit.data.map(([x, y]) => [x, y] as [number, number]) : [];
}

// One-line time-series option. No grid/legend/dataZoom — TfoChart injects them.
function buildLineOption(
  name: string,
  color: string,
  data: [number, number][],
  unit: string,
): EChartsOption {
  // Delegates to the shared AGT10013-standard trend builder (line+area, circle
  // symbols, brand colour, area gradient). No tooltip/grid/legend/dataZoom —
  // TfoChart injects them + the unit-based y-axis formatter.
  void unit;
  return buildK8sTrendOption([{ name, data, color }]);
}

const cpuTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.nodes.trendCpuTitle"),
    "#6366f1",
    pickData(nodeMetricsCpu.value, props.selectedNode?.name),
    "%",
  ),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.nodes.trendMemoryTitle"),
    "#8b5cf6",
    pickData(nodeMetricsMemory.value, props.selectedNode?.name),
    "%",
  ),
);
const diskTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.nodes.trendDiskTitle"),
    "#f59e0b",
    pickData(diskByNode.value, props.selectedNode?.name),
    "%",
  ),
);
const networkTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.nodes.trendNetworkTitle"),
    "#22c55e",
    pickData(networkByNode.value, props.selectedNode?.name),
    " B/s",
  ),
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const n = props.selectedNode;
  if (!n) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: n.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.nodes.role'), value: n.role, icon: "carbon:user-role", iconColor: n.role === 'master' ? '#06b6d4' : '#f59e0b', valueColor: n.role === 'master' ? '#06b6d4' : '#f59e0b' },
    { key: t('monitoring.kubernetes.nodes.internalIP'), value: n.internalIP, icon: "carbon:network-3", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.kubernetes.nodes.kubeletVersion'), value: n.version, icon: "carbon:version", iconColor: "#22c55e", mono: true },
    { key: t('monitoring.kubernetes.shared.colAge'), value: n.age, icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const capacityRows = computed<ColorKeyValueRow[]>(() => {
  const n = props.selectedNode;
  if (!n) return [];
  return [
    { key: t('monitoring.kubernetes.shared.cpu'), value: n.cpu, icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.kubernetes.shared.memory'), value: n.memory, icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.kubernetes.nodes.runningPods'), value: n.pods, icon: "carbon:pod", iconColor: "#3b82f6" },
  ];
});

const conditionRows = computed<ColorKeyValueRow[]>(() => {
  const n = props.selectedNode;
  if (!n) return [];
  const c = props.selectedNodeData?.conditions ?? {};
  const boolLabel = (v: boolean | undefined) => (v ? "True" : "False");
  // Pressure/unavailable conditions: True = problem (red), False = healthy (green).
  const pressureColor = (v: boolean | undefined) => (v ? '#ef4444' : '#22c55e');
  const ready = n.status === "Ready";
  return [
    { key: t('monitoring.kubernetes.shared.ready'), value: ready ? "True" : "False", icon: "carbon:checkmark-outline", iconColor: ready ? '#22c55e' : '#ef4444', valueColor: ready ? '#22c55e' : '#ef4444' },
    { key: t('monitoring.kubernetes.nodes.diskPressure'), value: boolLabel(c.DiskPressure), icon: "carbon:data-base", iconColor: pressureColor(c.DiskPressure), valueColor: pressureColor(c.DiskPressure) },
    { key: t('monitoring.kubernetes.nodes.memPressure'), value: boolLabel(c.MemoryPressure), icon: "carbon:memory", iconColor: pressureColor(c.MemoryPressure), valueColor: pressureColor(c.MemoryPressure) },
    { key: t('monitoring.kubernetes.nodes.pidPressure'), value: boolLabel(c.PIDPressure), icon: "carbon:process", iconColor: pressureColor(c.PIDPressure), valueColor: pressureColor(c.PIDPressure) },
    {
      key: t('monitoring.kubernetes.nodes.netUnavailable'),
      value: boolLabel(c.NetworkUnavailable),
      icon: "carbon:wifi-off",
      iconColor: pressureColor(c.NetworkUnavailable),
      valueColor: pressureColor(c.NetworkUnavailable),
    },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(() =>
  props.selectedNode
    ? ({
        ...props.selectedNode,
        conditions: props.selectedNodeData?.conditions,
      } as unknown as Record<string, unknown>)
    : {},
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.nodes.detailTitle')"
    icon="carbon:bare-metal-server"
  >
    <!-- Stats row -->
    <template
      v-if="selectedNode"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="selectedNode.status === 'Ready' ? 'success' : 'error'"
        :value-color="selectedNode.status === 'Ready' ? '#22c55e' : '#ef4444'"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedNode.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:user-role"
        :accent="selectedNode.role === 'master' ? 'info' : 'warning'"
        :value-color="selectedNode.role === 'master' ? '#06b6d4' : '#f59e0b'"
        :label="t('monitoring.kubernetes.nodes.role')"
        :value="selectedNode.role"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.shared.cpu')"
        :value="selectedNode.cpu"
      />
      <TfoStatCard
        size="small"
        icon="carbon:memory"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.memory')"
        :value="selectedNode.memory"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedNode">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="selectedNode.status.toLowerCase()"
      >
        <TfoIcon
          :icon="
            selectedNode.status === 'Ready'
              ? 'carbon:checkmark-filled'
              : 'carbon:warning-alt-filled'
          "
        />
        <span>{{ selectedNode.status }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10201"
            signal="metrics"
            icon="carbon:chip"
            unit="%"
            :title="t('monitoring.kubernetes.nodes.trendCpuTitle')"
            :subtitle="t('monitoring.kubernetes.nodes.trendCpuSubtitle')"
            :description="t('monitoring.kubernetes.nodes.trendCpuDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="cpuTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10202"
            signal="metrics"
            icon="carbon:memory"
            unit="%"
            :title="t('monitoring.kubernetes.nodes.trendMemoryTitle')"
            :subtitle="t('monitoring.kubernetes.nodes.trendMemorySubtitle')"
            :description="t('monitoring.kubernetes.nodes.trendMemoryDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="memoryTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10203"
            signal="metrics"
            icon="carbon:data-base"
            unit="%"
            :title="t('monitoring.kubernetes.nodes.trendDiskTitle')"
            :subtitle="t('monitoring.kubernetes.nodes.trendDiskSubtitle')"
            :description="t('monitoring.kubernetes.nodes.trendDiskDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="diskTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10204"
            signal="metrics"
            icon="carbon:network-3"
            unit="B/s"
            :title="t('monitoring.kubernetes.nodes.trendNetworkTitle')"
            :subtitle="t('monitoring.kubernetes.nodes.trendNetworkSubtitle')"
            :description="t('monitoring.kubernetes.nodes.trendNetworkDesc')"
            :height="CHART_HEIGHT_MINI"
            :option="networkTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Basic Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.basicInformation')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Resource Capacity -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.nodes.resourceCapacity')"
        icon="carbon:task"
        :rows="capacityRows"
      />

      <!-- Node Conditions -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.nodes.sectionConditions')"
        icon="carbon:checkmark-outline"
        :rows="conditionRows"
      />

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection :events="nodeEvents" />
      </div>

      <!-- Node Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.kubernetes.nodes.logsSection')">
          <template #actions>
            <TfoButton
              v-if="!inlineLogsVisible"
              variant="primary"
              size="sm"
              @click="emit('load-logs')"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:arrow-right" />
              </template>
              {{ t('monitoring.kubernetes.shared.loadLogs') }}
            </TfoButton>
            <TfoButton
              v-else
              variant="secondary"
              size="sm"
              @click="emit('load-logs')"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:renew" />
              </template>
              {{ t('common.refresh') }}
            </TfoButton>
          </template>
        </TfoSectionLabel>

        <template v-if="inlineLogsVisible">
          <n-input
            v-model:value="inlineLogsSearch"
            size="small"
            :placeholder="t('monitoring.kubernetes.shared.filterLogLines')"
            clearable
            class="node-logs-search"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </n-input>

          <div class="pod-log-terminal">
            <n-spin
              v-if="inlineLogsLoading"
              size="small"
              style="margin: 16px auto; display: block"
            />
            <div
              v-else-if="inlineLogsError"
              class="pod-log-error"
            >
              <TfoIcon icon="carbon:warning-alt" /> {{ inlineLogsError }}
            </div>
            <n-empty
              v-else-if="filteredInlineLogs.length === 0"
              :description="t('monitoring.kubernetes.shared.noLogLines')"
              size="small"
              style="padding: 16px 0"
            />
            <template v-else>
              <div
                v-for="(line, idx) in filteredInlineLogs"
                :key="idx"
                class="pod-log-line"
              >
                <span class="pod-log-ts">{{ line.timestamp.slice(11, 23) }}</span>
                <span class="pod-log-container">[{{ line.containerName }}]</span>
                <span class="pod-log-text">{{ line.logLine }}</span>
              </div>
            </template>
          </div>
        </template>

        <div
          class="logs-action-card"
          style="margin-top: 12px"
        >
          <div class="logs-action-info">
            <TfoIcon
              icon="carbon:bare-metal-server"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.kubernetes.nodes.viewLogs') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.kubernetes.nodes.openLogsDesc') }}</span>
            </div>
          </div>
          <TfoButton
            variant="primary"
            size="sm"
            @click="emit('view-logs')"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
            {{ t('monitoring.kubernetes.shared.viewLogs') }}
          </TfoButton>
        </div>
      </div>

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.shared.rawJson')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="selectedNode"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="show = false"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/nodes-components/NodeDetailDrawer.scss"
></style>
