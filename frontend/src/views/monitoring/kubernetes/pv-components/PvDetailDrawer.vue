<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// PvDetailDrawer — right-side detail panel built on the shared TfoDetailPanel
// shell (same design scheme as the Agent Monitoring detail panel:
// .detail-panel > head / stats / body / foot). Shell refactor only: every
// hand-rolled key/value block is now a TfoKeyValueTable, and the inline raw
// JSON viewer is the shared TfoRawJson (via PvDetailRawJson). Stat cards,
// sparkline minigraphs and the ResourceEventsSection are preserved.
import { computed, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { useKubernetesStore } from "@/store/kubernetes";
import { useAppStore } from "@/store/app";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSparkline from "@/platform/components/charts/TfoSparkline.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoButton, TfoSectionLabel } from "@/platform";
import { NInput, NSpin, NEmpty } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type { PVTableData } from "../usePvData";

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
  selectedPV: PVTableData | null;
  statusColorMap: Record<string, "success" | "info" | "warning" | "error">;
  reclaimColorMap: Record<string, "success" | "warning" | "info">;
  capacityDisplayValue: string;
  inodesDisplayValue: string;
  availableDisplayValue: string;
  selectedPVCapacitySeries: ChartSeriesLike[];
  selectedPVInodesSeries: ChartSeriesLike[];
  selectedPVAvailableSeries: ChartSeriesLike[];
  pvEvents: ResourceEvent[];
  pvEventsLoading: boolean;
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
// existing pv.vue wiring keeps working without changes.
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

// --- Trends (storage time-series filtered to the selected PV) ---
const k8sStore = useKubernetesStore();
const appStore = useAppStore();
const { pvUsageByNsTs, pvCapacityByClassTs } = storeToRefs(k8sStore);
const trendsCollapsed = ref(false);
const storageMetricsCollapsed = ref(false);


// ── TFO Minigraphs (Agent/VM-monitoring reference: InfraVMDetailsCharts) ────
// Compact 120px chart panels fed by this resource's trend series.
function miniOption(
  series: ChartSeriesLike[] | undefined,
  color: string,
): EChartsOption {
  const data = series ?? [];
  if (!data.length || !data[0]?.data?.length) return { series: [] };
  // AGT10013-standard trend builder — no tooltip/grid/legend/dataZoom overrides.
  return buildK8sTrendOption(
    data.map((s) => ({
      name: s.name ?? "",
      data: s.data as [number, number][],
      color,
    })),
  );
}

const pVCapacityMiniOption = computed(() => miniOption(props.selectedPVCapacitySeries, "#6366f1"));
const pVInodesMiniOption = computed(() => miniOption(props.selectedPVInodesSeries, "#8b5cf6"));
const pVAvailableMiniOption = computed(() => miniOption(props.selectedPVAvailableSeries, "#22c55e"));

// Used = Capacity − Available (derived per timestamp; no separate series needed).
const selectedPVUsedSeries = computed<ChartSeriesLike[]>(() => {
  const cap = props.selectedPVCapacitySeries?.[0]?.data as [number, number][] | undefined;
  if (!cap?.length) return [];
  const availByTs = new Map(
    ((props.selectedPVAvailableSeries?.[0]?.data as [number, number][] | undefined) ?? []).map(
      ([t, v]) => [t, v],
    ),
  );
  return [
    {
      name: props.selectedPVCapacitySeries?.[0]?.name ?? "",
      data: cap.map(
        ([t, c]) => [t, Math.max(0, c - (availByTs.get(t) ?? 0))] as [number, number],
      ),
    },
  ];
});
const pVUsedMiniOption = computed(() => miniOption(selectedPVUsedSeries.value, "#f59e0b"));

function flatZeroSeries(): TimeSeriesData[] {
  const { start, end } = appStore.globalTimeRange;
  return [{ name: "—", data: [[start, 0], [end, 0]] }];
}

function matchByEntity(
  series: TimeSeriesData[],
  keys: (string | undefined)[],
): TimeSeriesData[] {
  const ks = keys
    .filter((k): k is string => Boolean(k))
    .map((k) => k.toLowerCase().trim())
    .filter(Boolean);
  if (!ks.length) return [];
  return series.filter((s) => {
    const n = (s.name ?? "").toLowerCase();
    return ks.some((k) => n.includes(k) || k.includes(n));
  });
}

function trendOption(
  series: TimeSeriesData[],
  keys: (string | undefined)[],
): EChartsOption {
  const matched = matchByEntity(series, keys);
  const out = matched.length ? matched : flatZeroSeries();
  // AGT10013-standard trend builder — no tooltip/grid/legend/dataZoom overrides.
  return buildK8sTrendOption(
    out.map((s) => ({
      name: s.name ?? "",
      data: s.data as [number, number][],
      color: s.color,
    })),
  );
}

const pvKeys = computed<(string | undefined)[]>(() => {
  const p = props.selectedPV as unknown as Record<string, unknown> | null;
  return [
    props.selectedPV?.name,
    typeof p?.namespace === "string" ? (p.namespace as string) : undefined,
    typeof p?.storageClass === "string"
      ? (p.storageClass as string)
      : undefined,
  ];
});

const trendUsageOption = computed<EChartsOption>(() =>
  trendOption(pvUsageByNsTs.value, pvKeys.value),
);
const trendCapacityOption = computed<EChartsOption>(() =>
  trendOption(pvCapacityByClassTs.value, pvKeys.value),
);

function reclaimColor(policy: string): string {
  if (policy === "Retain") return "#22c55e";
  if (policy === "Delete") return "#f59e0b";
  return "#06b6d4";
}

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPV;
  if (!p) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: p.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.pv.capacity'), value: p.capacity, icon: "carbon:data-volume", iconColor: "#3b82f6", mono: true },
    { key: t('monitoring.kubernetes.shared.storageClass'), value: p.storageClass, icon: "carbon:categories", iconColor: "#8b5cf6" },
    { key: t('monitoring.kubernetes.shared.colAge'), value: p.age, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

const accessRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPV;
  if (!p) return [];
  return [
    { key: t('monitoring.kubernetes.pv.accessModes'), value: p.accessModes, icon: "carbon:locked", iconColor: "#f59e0b" },
    { key: t('monitoring.kubernetes.pv.reclaimPolicy'), value: p.reclaimPolicy, icon: "carbon:recycle", iconColor: reclaimColor(p.reclaimPolicy), valueColor: reclaimColor(p.reclaimPolicy) },
  ];
});

const claimRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPV;
  if (!p) return [];
  return [{ key: t('monitoring.kubernetes.pv.claim'), value: p.claim, icon: "carbon:link", iconColor: "#14b8a6", mono: true }];
});

const rawPV = computed<Record<string, unknown> | null>(() =>
  props.selectedPV
    ? ({ ...props.selectedPV } as unknown as Record<string, unknown>)
    : null,
);
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.pv.detailTitle')"
    icon="carbon:data-volume"
  >
    <!-- Stats row -->
    <template
      v-if="selectedPV"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="statusColorMap[selectedPV.status] || 'info'"
        :value-color="
          selectedPV.status === 'Bound'
            ? '#22c55e'
            : selectedPV.status === 'Available'
              ? '#06b6d4'
              : selectedPV.status === 'Released'
                ? '#f59e0b'
                : '#ef4444'
        "
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedPV.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:data-volume"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.pv.capacity')"
        :value="selectedPV.capacity"
      />
      <TfoStatCard
        size="small"
        icon="carbon:recycle"
        :accent="reclaimColorMap[selectedPV.reclaimPolicy] || 'info'"
        :value-color="
          selectedPV.reclaimPolicy === 'Retain'
            ? '#22c55e'
            : selectedPV.reclaimPolicy === 'Delete'
              ? '#f59e0b'
              : '#06b6d4'
        "
        :label="t('monitoring.kubernetes.pv.reclaimPolicy')"
        :value="selectedPV.reclaimPolicy"
      />
      <TfoStatCard
        size="small"
        icon="carbon:data-volume"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.storageClass')"
        :value="selectedPV.storageClass"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedPV">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="selectedPV.status.toLowerCase()"
      >
        <TfoIcon
          :icon="
            selectedPV.status === 'Bound'
              ? 'carbon:checkmark-filled'
              : selectedPV.status === 'Available'
                ? 'carbon:information-filled'
                : selectedPV.status === 'Released'
                  ? 'carbon:warning-filled'
                  : 'carbon:error-filled'
          "
        />
        <span>{{ selectedPV.status }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10145"
            signal="metrics"
            unit="%"
            :title="t('monitoring.kubernetes.pv.usageByNs')"
            :subtitle="t('monitoring.kubernetes.pv.usageByNsSubtitle')"
            :description="t('monitoring.kubernetes.pv.usageByNs')"
            icon="chart-line"
            :height="CHART_HEIGHT_MINI"
            :option="trendUsageOption"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10146"
            signal="metrics"
            unit="B"
            :title="t('monitoring.kubernetes.pv.capacityByClass')"
            :subtitle="t('monitoring.kubernetes.pv.capacityByClassSubtitle')"
            :description="t('monitoring.kubernetes.pv.capacityByClass')"
            icon="chart-line"
            :height="CHART_HEIGHT_MINI"
            :option="trendCapacityOption"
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

      <!-- Access & Policy -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.pv.accessPolicy')"
        icon="carbon:task"
        :rows="accessRows"
      />

      <!-- Claim Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.pv.claimInfo')"
        icon="carbon:link"
        :rows="claimRows"
      />

      <!-- Storage Metrics (Mini Charts) — AGT10013 Resource Usage Trends standard -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.pv.storageMetrics')"
        icon="carbon:chart-line"
        v-model:collapsed="storageMetricsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="K8S10147"
            signal="metrics"
            unit="B"
            :title="t('monitoring.kubernetes.pv.capacity')"
            :subtitle="t('monitoring.kubernetes.pv.capacitySubtitle')"
            :description="t('monitoring.kubernetes.pv.capacity')"
            icon="carbon:data-volume"
            :option="pVCapacityMiniOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10340"
            signal="metrics"
            unit="B"
            :title="t('monitoring.kubernetes.pv.used')"
            :subtitle="t('monitoring.kubernetes.pv.usedSubtitle')"
            :description="t('monitoring.kubernetes.pv.used')"
            icon="carbon:data-base"
            :option="pVUsedMiniOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10149"
            signal="metrics"
            unit="B"
            :title="t('monitoring.kubernetes.pv.available')"
            :subtitle="t('monitoring.kubernetes.pv.availableSubtitle')"
            :description="t('monitoring.kubernetes.pv.available')"
            icon="carbon:checkmark-outline"
            :option="pVAvailableMiniOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10148"
            signal="metrics"
            :title="t('monitoring.kubernetes.pv.inodes')"
            :subtitle="t('monitoring.kubernetes.pv.inodesSubtitle')"
            :description="t('monitoring.kubernetes.pv.inodes')"
            icon="carbon:ibm-data-server-storage"
            :option="pVInodesMiniOption"
            :height="CHART_HEIGHT_MINI"
            :loading="false"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection
          :events="pvEvents"
          :loading="pvEventsLoading"
        />
      </div>

      <!-- PV Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.kubernetes.pv.logsSection')">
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
          <!-- Search bar -->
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

          <!-- Log terminal -->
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
              icon="carbon:volume-block-storage"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.kubernetes.pv.viewLogs') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.kubernetes.pv.openLogsDesc') }}</span>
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
        :data="rawPV ?? {}"
        :label="t('monitoring.kubernetes.pv.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="selectedPV"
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

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/pv-components/PvDetailDrawer.scss"
></style>
