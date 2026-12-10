<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// NamespaceDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell, mirroring the Agent Monitoring detail-panel reference
// (AgentDetailsPanel.vue): #stats KPI cards, .detail-section > .section-label
// body sections backed by TfoKeyValueTable, #foot Close. Hand-rolled n-drawer,
// info-table blocks and inline raw-JSON have been replaced with TFO components.
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import { TfoButton, TfoSectionLabel } from "@/platform";
import { NInput, NSpin, NEmpty } from "naive-ui";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { useKubernetesStore } from "@/store/kubernetes";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type { NamespaceTableData } from "../useNamespaceData";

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
  selectedNamespace: NamespaceTableData | null;
  statusColorMap: Record<string, "success" | "warning">;
  nsCpuDisplayValue: string;
  nsMemoryDisplayValue: string;
  selectedNamespaceCpuSeries: ChartSeriesLike[];
  selectedNamespaceMemorySeries: ChartSeriesLike[];
  namespaceEvents: ResourceEvent[];
  nsEventsLoading: boolean;
  inlineLogsVisible: boolean;
  inlineLogsLoading: boolean;
  inlineLogsError: string;
  filteredInlineLogs: InlineLogLine[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  "load-logs": [];
  "view-logs": [];
}>();

const show = defineModel<boolean>("show", { default: false });
const inlineLogsSearch = defineModel<string>("inlineLogsSearch", {
  default: "",
});

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing namespace.vue wiring keeps working without changes.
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
    if (!v && show.value) {
      show.value = false;
      emit("update:show", false);
    }
  },
);

// --- Trends (compact 4-chart 2×2, matched to the selected namespace by name) ---
const k8sStore = useKubernetesStore();
const { cpuByNamespace, memoryByNamespace, networkByNamespace, nsPodCountTs } =
  storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

// Pick the matched namespace's series data by name (empty → empty plot, no fabrication).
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
    pickData(cpuByNamespace.value, props.selectedNamespace?.name),
    " mC",
  ),
);
const memoryTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.memoryUsage"),
    "#8b5cf6",
    pickData(memoryByNamespace.value, props.selectedNamespace?.name),
    " MiB",
  ),
);
const networkTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.networkTraffic"),
    "#22c55e",
    pickData(networkByNamespace.value, props.selectedNamespace?.name),
    " B/s",
  ),
);
const podCountTrendOption = computed<EChartsOption>(() =>
  buildLineOption(
    t("monitoring.kubernetes.shared.trendsPodCount"),
    "#0ea5e9",
    pickData(nsPodCountTs.value, props.selectedNamespace?.name),
    "",
  ),
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const ns = props.selectedNamespace;
  if (!ns) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: ns.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colStatus'), value: ns.status, icon: "carbon:pulse", iconColor: ns.status === 'Active' ? '#22c55e' : '#f59e0b', valueColor: ns.status === 'Active' ? '#22c55e' : '#f59e0b' },
    { key: t('monitoring.kubernetes.shared.colAge'), value: ns.age, icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const workloadRows = computed<ColorKeyValueRow[]>(() => {
  const ns = props.selectedNamespace;
  if (!ns) return [];
  return [
    { key: t('monitoring.kubernetes.shared.pods'), value: ns.pods, icon: "carbon:pod", iconColor: "#3b82f6" },
    { key: t('monitoring.kubernetes.shared.deployments'), value: ns.deployments, icon: "carbon:deployment-pattern", iconColor: "#06b6d4" },
    { key: t('monitoring.kubernetes.shared.services'), value: ns.services, icon: "carbon:network-3", iconColor: "#8b5cf6" },
  ];
});

const resourceRows = computed<ColorKeyValueRow[]>(() => {
  const ns = props.selectedNamespace;
  if (!ns) return [];
  return [
    { key: t('monitoring.kubernetes.shared.cpuUsage'), value: ns.cpuUsage, icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.kubernetes.shared.memoryUsage'), value: ns.memoryUsage, icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
  ];
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  const ns = props.selectedNamespace;
  if (!ns) return [];
  const rows: ColorKeyValueRow[] = [
    { key: "kubernetes.io/metadata.name", value: ns.name, icon: "carbon:tag", iconColor: "#14b8a6", mono: true },
  ];
  if (ns.name.includes("kube")) {
    rows.push({
      key: "kubernetes.io/cluster-service",
      value: "true",
      icon: "carbon:tag",
      iconColor: "#8b5cf6",
      mono: true,
    });
  }
  return rows;
});

const rawData = computed<Record<string, unknown>>(
  () => (props.selectedNamespace ?? {}) as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.namespace.detailTitle')"
    icon="carbon:box"
  >
    <!-- Stats row: status / pods / deployments / services -->
    <template
      v-if="selectedNamespace"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="selectedNamespace.status === 'Active' ? 'success' : 'warning'"
        :value-color="
          selectedNamespace.status === 'Active' ? '#22c55e' : '#f59e0b'
        "
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedNamespace.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:pod"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.shared.pods')"
        :value="selectedNamespace.pods"
      />
      <TfoStatCard
        size="small"
        icon="carbon:deployment-pattern"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.shared.deployments')"
        :value="selectedNamespace.deployments"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.services')"
        :value="selectedNamespace.services"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedNamespace">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="selectedNamespace.status.toLowerCase()"
      >
        <TfoIcon
          :icon="
            selectedNamespace.status === 'Active'
              ? 'carbon:checkmark-filled'
              : 'carbon:warning-alt-filled'
          "
        />
        <span><strong>{{ selectedNamespace.status }}</strong> -
          {{ selectedNamespace.name }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10131"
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
            widget-id="K8S10303"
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
            widget-id="K8S10304"
            signal="metrics"
            icon="carbon:network-3"
            unit="B/s"
            :title="t('monitoring.kubernetes.shared.networkTraffic')"
            :subtitle="t('monitoring.kubernetes.shared.networkTrafficSubtitle')"
            :description="t('monitoring.kubernetes.shared.networkTraffic')"
            :height="CHART_HEIGHT_MINI"
            :option="networkTrendOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10132"
            signal="metrics"
            icon="carbon:pod"
            :title="t('monitoring.kubernetes.shared.trendsPodCount')"
            :subtitle="t('monitoring.kubernetes.shared.trendsPodCountSubtitle')"
            :description="t('monitoring.kubernetes.shared.trendsPodCount')"
            :height="CHART_HEIGHT_MINI"
            :option="podCountTrendOption"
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

      <!-- Workloads -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.workloads')"
        icon="carbon:application"
        :rows="workloadRows"
      />

      <!-- Resource Usage -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.resourceUsage')"
        icon="carbon:meter"
        :rows="resourceRows"
      />

      <!-- Labels -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.labels')"
        icon="carbon:tag-group"
        :rows="labelRows"
      />

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection
          :events="namespaceEvents"
          :loading="nsEventsLoading"
        />
      </div>

      <!-- Namespace Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.kubernetes.namespace.logsSection')">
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
            style="margin-bottom: 8px"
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
                <span class="pod-log-ts">{{
                  line.timestamp.slice(11, 23)
                }}</span>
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
              icon="carbon:box"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.kubernetes.namespace.viewNsLogs') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.kubernetes.namespace.openLogsDesc') }}</span>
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
        :data="rawData"
        :label="t('monitoring.kubernetes.namespace.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="selectedNamespace"
      #foot
    >
      <TfoButton
        variant="ghost"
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

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/namespace-components/NamespaceDetailDrawer.scss"></style>
