<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// PodDetailDrawer — right-side detail panel built on the shared TfoDetailPanel
// shell (same scheme as the Agent Monitoring detail panel: __head / __stats /
// __body / __foot). Content is preserved and distributed into TfoDetailPanel's
// slots. Key/value blocks use TfoKeyValueTable; raw JSON uses the shared
// TfoRawJson via PodDetailRawJson.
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
import { TfoButton, TfoSectionLabel } from "@/platform";
import { NInput, NSpin, NEmpty } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type { PodTableData } from "../usePodsData";

interface ChartSeriesLike {
  name?: string;
  data: Array<readonly [number, number]>;
}
interface InlineLogLine {
  timestamp: string;
  containerName: string;
  logLine: string;
}

interface Props {
  show: boolean;
  selectedPod: PodTableData | null;
  statusColorMap: Record<
    string,
    "success" | "warning" | "info" | "error" | "default"
  >;
  qosColorMap: Record<string, "success" | "warning" | "info">;
  podCpuDisplayValue: string;
  podMemoryDisplayValue: string;
  podStorageDisplayValue: string;
  podNetworkDisplayValue: string;
  selectedPodCpuSeries: ChartSeriesLike[];
  selectedPodMemorySeries: ChartSeriesLike[];
  selectedPodDiskSeries: ChartSeriesLike[];
  selectedPodNetworkSeries: ChartSeriesLike[];
  podEvents: ResourceEvent[];
  podLogsVisible: boolean;
  podLogsLoading: boolean;
  podLogsError: string;
  filteredPodLogs: InlineLogLine[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  "view-logs": [];
  "navigate-logs": [];
}>();

const podLogsSearch = defineModel<string>("podLogsSearch", { default: "" });

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state so the existing pods.vue wiring keeps working without changes.
const { t } = useI18n();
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

// --- Trends (compact 4-chart 2×2, matched to the selected pod by name) ---
const k8sStore = useKubernetesStore();
const { cpuByPod, memoryByPod, memoryWorkingSetByPod, cpuThrottledByPod } =
  storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Pick the matched resource's series data by name (empty → empty plot, no fabrication).
function pickData(
  all: TimeSeriesData[],
  name: string | undefined,
): [number, number][] {
  const k = (name ?? "").toLowerCase().trim();
  if (!k) return [];
  const hit = all.find((s) => {
    const n = (s.name ?? "").toLowerCase();
    return n === k || n.includes(k) || k.includes(n);
  });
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
    t("monitoring.kubernetes.shared.cpuUsage"),
    "#6366f1",
    pickData(cpuByPod.value, props.selectedPod?.name),
    " mC",
  ),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.memoryUsage"),
    "#8b5cf6",
    pickData(memoryByPod.value, props.selectedPod?.name),
    " MiB",
  ),
);
const memoryWorkingSetTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.pods.memoryWorkingSet"),
    "#0ea5e9",
    pickData(memoryWorkingSetByPod.value, props.selectedPod?.name),
    " MiB",
  ),
);
const cpuThrottledTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.pods.cpuThrottled"),
    "#f59e0b",
    pickData(cpuThrottledByPod.value, props.selectedPod?.name),
    "%",
  ),
);

function podStatusColor(status: string): string {
  if (status === "Running") return "#22c55e";
  if (status === "Failed") return "#ef4444";
  return "#f59e0b";
}
function qosColor(qos: string): string {
  if (qos === "Guaranteed") return "#22c55e";
  if (qos === "Burstable") return "#f59e0b";
  return "#06b6d4";
}

const basicInfoRows = computed<ColorKeyValueRow[]>(() => {
  const pod = props.selectedPod;
  if (!pod) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: pod.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colNamespace'), value: pod.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.shared.colStatus'), value: pod.status, icon: "carbon:pulse", iconColor: podStatusColor(pod.status), valueColor: podStatusColor(pod.status) },
    { key: t('monitoring.kubernetes.shared.node'), value: pod.node, icon: "carbon:bare-metal-server", iconColor: "#8b5cf6", mono: true },
    { key: t('monitoring.kubernetes.shared.colAge'), value: pod.age, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

const qosRows = computed<ColorKeyValueRow[]>(() => {
  const pod = props.selectedPod;
  if (!pod) return [];
  return [
    { key: t('monitoring.kubernetes.pods.qosClass'), value: pod.qos, icon: "carbon:meter", iconColor: qosColor(pod.qos), valueColor: qosColor(pod.qos) },
    { key: t('monitoring.kubernetes.pods.restarts'), value: pod.restarts, icon: "carbon:restart", iconColor: pod.restarts > 0 ? "#f59e0b" : "#22c55e", valueColor: pod.restarts > 0 ? "#f59e0b" : undefined },
  ];
});

const resourceRows = computed<ColorKeyValueRow[]>(() => {
  const pod = props.selectedPod;
  if (!pod) return [];
  return [
    { key: t('monitoring.kubernetes.pods.cpuRequest'), value: pod.cpu, icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.kubernetes.pods.memRequest'), value: pod.memory, icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selectedPod ?? {}) as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.pods.detailTitle')"
    icon="carbon:container-software"
  >
    <!-- Stats row -->
    <template
      v-if="selectedPod"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="
          selectedPod.status === 'Running'
            ? 'success'
            : selectedPod.status === 'Failed'
              ? 'error'
              : 'warning'
        "
        :value-color="
          selectedPod.status === 'Running'
            ? '#22c55e'
            : selectedPod.status === 'Failed'
              ? '#ef4444'
              : '#f59e0b'
        "
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedPod.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:restart"
        :accent="selectedPod.restarts > 0 ? 'warning' : 'success'"
        :value-color="selectedPod.restarts > 0 ? '#f59e0b' : '#22c55e'"
        :label="t('monitoring.kubernetes.pods.restarts')"
        :value="selectedPod.restarts"
      />
      <TfoStatCard
        size="small"
        icon="carbon:meter"
        :accent="qosColorMap[selectedPod.qos] || 'info'"
        :value-color="
          selectedPod.qos === 'Guaranteed'
            ? '#22c55e'
            : selectedPod.qos === 'Burstable'
              ? '#f59e0b'
              : '#06b6d4'
        "
        :label="t('monitoring.kubernetes.pods.qosClass')"
        :value="selectedPod.qos"
      />
      <TfoStatCard
        size="small"
        icon="carbon:bare-metal-server"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.node')"
        :value="selectedPod.node.split('.')[0] || selectedPod.node"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedPod">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="selectedPod.status.toLowerCase()"
      >
        <TfoIcon
          :icon="
            selectedPod.status === 'Running'
              ? 'carbon:checkmark-filled'
              : selectedPod.status === 'Failed'
                ? 'carbon:close-filled'
                : 'carbon:warning-alt-filled'
          "
        />
        <span><strong>{{ selectedPod.status }}</strong> -
          {{ selectedPod.name }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10118"
            signal="metrics"
            icon="carbon:chip"
            unit="mC"
            :title="t('monitoring.kubernetes.shared.cpuUsage')"
            :subtitle="t('monitoring.kubernetes.shared.cpuUsageSubtitle')"
            :description="t('monitoring.kubernetes.shared.cpuUsage')"
            :height="CHART_HEIGHT_MINI"
            :option="cpuTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10119"
            signal="metrics"
            icon="carbon:memory"
            unit="MiB"
            :title="t('monitoring.kubernetes.shared.memoryUsage')"
            :subtitle="t('monitoring.kubernetes.shared.memoryUsageSubtitle')"
            :description="t('monitoring.kubernetes.shared.memoryUsage')"
            :height="CHART_HEIGHT_MINI"
            :option="memoryTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10301"
            signal="metrics"
            icon="carbon:memory"
            unit="MiB"
            :title="t('monitoring.kubernetes.pods.memoryWorkingSet')"
            :subtitle="t('monitoring.kubernetes.pods.memoryWorkingSetSubtitle')"
            :description="t('monitoring.kubernetes.pods.memoryWorkingSet')"
            :height="CHART_HEIGHT_MINI"
            :option="memoryWorkingSetTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10302"
            signal="metrics"
            icon="carbon:meter"
            unit="%"
            :title="t('monitoring.kubernetes.pods.cpuThrottled')"
            :subtitle="t('monitoring.kubernetes.pods.cpuThrottledSubtitle')"
            :description="t('monitoring.kubernetes.pods.cpuThrottled')"
            :height="CHART_HEIGHT_MINI"
            :option="cpuThrottledTrendOption"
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
        :rows="basicInfoRows"
      />

      <!-- Quality of Service -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.pods.qos')"
        icon="carbon:meter"
        :rows="qosRows"
      />

      <!-- Resource Requests -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.pods.resourceRequests')"
        icon="carbon:task"
        :rows="resourceRows"
      />

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection :events="podEvents" />
      </div>

      <!-- Pod Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.kubernetes.pods.logsSection')">
          <template #actions>
            <TfoButton
              v-if="!podLogsVisible"
              variant="primary"
              size="sm"
              class="pod-logs-header-btn"
              @click="emit('view-logs')"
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
              class="pod-logs-header-btn"
              @click="emit('view-logs')"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:renew" />
              </template>
              {{ t('common.refresh') }}
            </TfoButton>
          </template>
        </TfoSectionLabel>

        <template v-if="podLogsVisible">
          <n-input
            v-model:value="podLogsSearch"
            size="small"
            :placeholder="t('monitoring.kubernetes.shared.filterLogLines')"
            clearable
            class="pod-logs-search"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </n-input>

          <div class="pod-log-terminal">
            <n-spin
              v-if="podLogsLoading"
              size="small"
              class="pod-log-spin"
            />
            <div
              v-else-if="podLogsError"
              class="pod-log-error"
            >
              <TfoIcon icon="carbon:warning-alt" /> {{ podLogsError }}
            </div>
            <n-empty
              v-else-if="filteredPodLogs.length === 0"
              :description="t('monitoring.kubernetes.shared.noLogLines')"
              size="small"
              class="pod-log-empty"
            />
            <template v-else>
              <div
                v-for="(line, idx) in filteredPodLogs"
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

        <div class="logs-action-card">
          <div class="logs-action-info">
            <TfoIcon
              icon="carbon:container-software"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.kubernetes.pods.viewLogs') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.kubernetes.pods.openLogsDesc') }}</span>
            </div>
          </div>
          <TfoButton
            variant="primary"
            size="sm"
            @click="emit('navigate-logs')"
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
      v-if="selectedPod"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('update:show', false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/PodDetailDrawer.scss"></style>
