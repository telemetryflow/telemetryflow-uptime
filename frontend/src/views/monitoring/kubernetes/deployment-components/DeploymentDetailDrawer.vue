<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// DeploymentDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent Monitoring detail
// panel: .detail-panel > head / stats / body / foot). Shell refactor only:
// every hand-rolled key/value block is now a TfoKeyValueColor, and the inline
// raw JSON viewer is the shared TfoRawJson (via DeploymentDetailRawJson).
// Stat cards, sparkline minigraphs, inline logs and the ResourceEventsSection
// are preserved.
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
import { TfoButton, TfoSectionLabel } from "@/platform";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import { NInput, NSpin, NEmpty } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type { DeploymentTableData } from "../useDeploymentData";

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
  selectedDeployment: DeploymentTableData | null;
  strategyColorMap: Record<string, "info" | "warning">;
  selectedDeploymentDesiredSeries: ChartSeriesLike[];
  selectedDeploymentAvailableSeries: ChartSeriesLike[];
  selectedDeploymentCpuSeries: ChartSeriesLike[];
  deploymentEvents: ResourceEvent[];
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
// existing deployment.vue wiring keeps working without changes.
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

// Get deployment status from ready string
function getDeploymentStatus(
  ready: string,
): "available" | "progressing" | "degraded" {
  const [current, desired] = ready.split("/").map(Number);
  if (current === desired) return "available";
  if (current > 0) return "progressing";
  return "degraded";
}

const status = computed(() =>
  props.selectedDeployment
    ? getDeploymentStatus(props.selectedDeployment.ready)
    : "degraded",
);

const statusLabel = computed(
  () => status.value.charAt(0).toUpperCase() + status.value.slice(1),
);

const statusAccent = computed<"success" | "primary" | "error">(() =>
  status.value === "available"
    ? "success"
    : status.value === "progressing"
      ? "primary"
      : "error",
);

const statusValueColor = computed(() =>
  status.value === "available"
    ? "#22c55e"
    : status.value === "progressing"
      ? "#3b82f6"
      : "#ef4444",
);

const statusBannerIcon = computed(() =>
  status.value === "available"
    ? "carbon:checkmark-filled"
    : status.value === "progressing"
      ? "carbon:in-progress"
      : "carbon:warning-alt-filled",
);

// --- Trends (compact 4-chart 2×2, matched to the selected deployment by name) ---
const k8sStore = useKubernetesStore();
const {
  depDesiredReplicasTs,
  depAvailableReplicasTs,
  depUnavailableReplicasTs,
  depUpdatedReplicasTs,
} = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Pick the matched deployment's series data by name (empty → empty plot, no fabrication).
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

const desiredTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.deployment.desiredReplicas"),
    "#0ea5e9",
    pickData(depDesiredReplicasTs.value, props.selectedDeployment?.name),
    "",
  ),
);
const availableTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.deployment.availableReplicas"),
    "#22c55e",
    pickData(depAvailableReplicasTs.value, props.selectedDeployment?.name),
    "",
  ),
);
const updatedTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.deployment.updatedReplicas"),
    "#6366f1",
    pickData(depUpdatedReplicasTs.value, props.selectedDeployment?.name),
    "",
  ),
);
const unavailableTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.deployment.unavailableReplicas"),
    "#f59e0b",
    pickData(depUnavailableReplicasTs.value, props.selectedDeployment?.name),
    "",
  ),
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.selectedDeployment;
  if (!d) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: d.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colNamespace'), value: d.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.deployment.strategy'), value: d.strategy, icon: "carbon:deployment-pattern", iconColor: d.strategy === 'RollingUpdate' ? "#06b6d4" : "#f59e0b" },
    { key: t('monitoring.kubernetes.shared.colAge'), value: d.age, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

const replicaRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.selectedDeployment;
  if (!d) return [];
  return [
    { key: t('monitoring.kubernetes.shared.ready'), value: d.ready, icon: "carbon:checkmark-outline", iconColor: statusValueColor.value, valueColor: statusValueColor.value, mono: true },
    { key: t('monitoring.kubernetes.deployment.upToDate'), value: d.upToDate, icon: "carbon:upgrade", iconColor: "#06b6d4", mono: true },
    { key: t('monitoring.kubernetes.shared.available'), value: d.available, icon: "carbon:activity", iconColor: "#22c55e", mono: true },
  ];
});

const imageRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.selectedDeployment;
  if (!d) return [];
  return [{ key: t('monitoring.kubernetes.deployment.image'), value: d.images, icon: "carbon:container-software", iconColor: "#8b5cf6", mono: true }];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () =>
    (props.selectedDeployment ?? {}) as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.deployment.detailTitle')"
    icon="carbon:deployment-pattern"
  >
    <!-- Stats row -->
    <template
      v-if="selectedDeployment"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:checkmark-outline"
        :accent="statusAccent"
        :value-color="statusValueColor"
        :label="t('monitoring.kubernetes.shared.ready')"
        :value="selectedDeployment.ready"
      />
      <TfoStatCard
        size="small"
        icon="carbon:upgrade"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.deployment.upToDate')"
        :value="selectedDeployment.upToDate"
      />
      <TfoStatCard
        size="small"
        icon="carbon:activity"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.shared.available')"
        :value="selectedDeployment.available"
      />
      <TfoStatCard
        size="small"
        icon="carbon:deployment-pattern"
        :accent="selectedDeployment.strategy === 'RollingUpdate' ? 'info' : 'warning'"
        :value-color="selectedDeployment.strategy === 'RollingUpdate' ? '#06b6d4' : '#f59e0b'"
        :label="t('monitoring.kubernetes.deployment.strategy')"
        :value="selectedDeployment.strategy"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedDeployment">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="status"
      >
        <TfoIcon :icon="statusBannerIcon" />
        <span>{{ statusLabel }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10108"
            signal="metrics"
            icon="carbon:rule"
            :title="t('monitoring.kubernetes.deployment.desiredReplicas')"
            :subtitle="t('monitoring.kubernetes.deployment.desiredReplicasSubtitle')"
            :description="t('monitoring.kubernetes.deployment.desiredReplicas')"
            :height="CHART_HEIGHT_MINI"
            :option="desiredTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10305"
            signal="metrics"
            icon="carbon:checkmark-outline"
            :title="t('monitoring.kubernetes.deployment.availableReplicas')"
            :subtitle="t('monitoring.kubernetes.deployment.availableReplicasSubtitle')"
            :description="t('monitoring.kubernetes.deployment.availableReplicas')"
            :height="CHART_HEIGHT_MINI"
            :option="availableTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10306"
            signal="metrics"
            icon="carbon:upgrade"
            :title="t('monitoring.kubernetes.deployment.updatedReplicas')"
            :subtitle="t('monitoring.kubernetes.deployment.updatedReplicasSubtitle')"
            :description="t('monitoring.kubernetes.deployment.updatedReplicas')"
            :height="CHART_HEIGHT_MINI"
            :option="updatedTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10307"
            signal="metrics"
            icon="carbon:warning-alt"
            :title="t('monitoring.kubernetes.deployment.unavailableReplicas')"
            :subtitle="t('monitoring.kubernetes.deployment.unavailableReplicasSubtitle')"
            :description="t('monitoring.kubernetes.deployment.unavailableReplicas')"
            :height="CHART_HEIGHT_MINI"
            :option="unavailableTrendOption"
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

      <!-- Replica Status -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.deployment.replicaStatus')"
        icon="carbon:task"
        :rows="replicaRows"
      />

      <!-- Container Image -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.deployment.containerImage')"
        icon="carbon:container-software"
        :rows="imageRows"
      />

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection :events="deploymentEvents" />
      </div>

      <!-- Deployment Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.kubernetes.deployment.logsSection')">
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
            class="deployment-logs-search"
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

        <!-- View Full Logs Navigation Card -->
        <div
          class="logs-action-card"
          style="margin-top: 12px"
        >
          <div class="logs-action-info">
            <TfoIcon
              icon="carbon:deployment-pattern"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.kubernetes.deployment.viewLogs') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.kubernetes.deployment.openLogsDesc') }}</span>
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
      v-if="selectedDeployment"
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
  src="@/styles/sfc/views/monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.scss"
></style>
