<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// PodDescribeDrawer — full "kubectl describe" for a Pod, rebuilt on the standard
// Right Panel structure (TfoDetailPanel): stat strip → status banner →
// TfoKeyValueColor info → trends (TfoChartPanel @240) → extra sections
// (containers / init / volumes / tolerations / labels / events / logs, each in a
// TfoSectionCard) → View Raw JSON. No inline styles, no hand-rolled tables.
import { ref, watch, computed } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoRawJsonSection,
  TfoSectionCard,
  TfoVerticalTabs,
  TfoChartPanel,
  TfoDataTable,
  TfoBadge,
  TfoButton,
  TfoIcon,
} from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { kubernetesApi } from "@/api/kubernetes";
import { useKubernetesStore } from "@/store/kubernetes";
import { useLayoutStore } from "@/platform/stores/layout";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import PodLogStreamPanel from "./PodLogStreamPanel.vue";

const { t } = useI18n();

const props = defineProps<{
  show: boolean;
  clusterId: string;
  podId: string;
}>();

const emit = defineEmits(["update:show"]);

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open state
// (TfoDetailPanel is driven by useLayoutStore().detailPanelOpen, not a prop).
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

const loading = ref(false);
const detail = ref<any>(null);

watch(
  () => [props.show, props.podId],
  async ([show, podId]) => {
    if (!show || !podId || !props.clusterId) return;
    loading.value = true;
    try {
      detail.value = await kubernetesApi.getPodDetail(
        props.clusterId,
        podId as string,
      );
      if (!cpuByPod.value.length) {
        k8sStore.fetchOverview(props.clusterId as string).catch(() => {});
      }
    } catch {
      detail.value = null;
    } finally {
      loading.value = false;
    }
  },
);

const containerNames = computed(() =>
  (detail.value?.containers ?? []).map((c: any) => c.name).filter(Boolean),
);

const podNamespace = computed(
  () => detail.value?.namespace ?? detail.value?.namespaceName ?? "",
);

// ─── Status → semantic mapping (banner + stat accent) ─────────────────────────
type Health = "healthy" | "degraded" | "down" | "unknown";
const statusHealth = computed<Health>(() => {
  const m: Record<string, Health> = {
    Running: "healthy",
    Succeeded: "unknown",
    Pending: "degraded",
    Failed: "down",
  };
  return m[detail.value?.phase] ?? "unknown";
});

const HEALTH_COLOR: Record<Health, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  down: "#ef4444",
  unknown: "#94a3b8",
};

const statusBanner = computed(() => {
  const c = HEALTH_COLOR[statusHealth.value];
  return {
    class: statusHealth.value,
    style: {
      backgroundColor: `${c}1a`,
      color: c,
      borderColor: `${c}55`,
    },
    icon:
      statusHealth.value === "healthy"
        ? "carbon:checkmark-filled"
        : statusHealth.value === "degraded"
          ? "carbon:warning-filled"
          : statusHealth.value === "down"
            ? "carbon:error-filled"
            : "carbon:help-filled",
  };
});

// ─── Trends: per-pod time-series from the shared K8s store ────────────────────
const k8sStore = useKubernetesStore();
const { cpuByPod, memoryByPod, memoryWorkingSetByPod, cpuThrottledByPod } =
  storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

function pickSeries(all: TimeSeriesData[], needle: string): TimeSeriesData[] {
  const n = (needle ?? "").toLowerCase().trim();
  if (!n) return [];
  return all.filter((s) => {
    const name = (s.name ?? "").toLowerCase();
    return name.includes(n) || n.includes(name);
  });
}

function buildLineOption(series: TimeSeriesData[], color: string): EChartsOption {
  const list = series.length ? series : [{ name: "", data: [] }];
  return {
    tooltip: { trigger: "axis" },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: list.map((s) => ({
      type: "line" as const,
      name: s.name,
      data: s.data,
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      areaStyle: { opacity: 0.08 },
      itemStyle: color ? { color } : undefined,
    })),
  };
}

const podName = computed(() => detail.value?.name ?? "");
const podCpuOption = computed(() =>
  buildLineOption(pickSeries(cpuByPod.value, podName.value), "#6366f1"),
);
const podMemoryOption = computed(() =>
  buildLineOption(pickSeries(memoryByPod.value, podName.value), "#8b5cf6"),
);
const podMemWorkingSetOption = computed(() =>
  buildLineOption(pickSeries(memoryWorkingSetByPod.value, podName.value), "#14b8a6"),
);
const podCpuThrottledOption = computed(() =>
  buildLineOption(pickSeries(cpuThrottledByPod.value, podName.value), "#f59e0b"),
);

// ─── Info rows (TfoKeyValueColor) ─────────────────────────────────────────────
const podInfoRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d) return [];
  const phaseHex = HEALTH_COLOR[statusHealth.value];
  return [
    { key: t("monitoring.kubernetes.describe.name"), value: d.name ?? "-", icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.describe.phase"), icon: "carbon:pulse", iconColor: phaseHex, slot: "phase" },
    { key: t("monitoring.kubernetes.describe.namespace"), value: podNamespace.value || "-", icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.describe.ip"), value: d.ip || "-", icon: "carbon:network-3", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.describe.qos"), icon: "carbon:meter", iconColor: "#06b6d4", slot: "qos" },
    { key: t("monitoring.kubernetes.describe.restarts"), value: d.restartCount ?? 0, icon: "carbon:restart", iconColor: (d.restartCount ?? 0) > 0 ? "#f59e0b" : "#22c55e" },
    { key: t("monitoring.kubernetes.describe.owner"), value: d.ownerKind ? `${d.ownerKind}/${d.ownerName}` : "-", icon: "carbon:user-role", iconColor: "#3b82f6" },
    { key: t("monitoring.kubernetes.describe.serviceAccount"), value: d.serviceAccount || "-", icon: "carbon:user-service-desk", iconColor: "#22c55e" },
    { key: t("monitoring.kubernetes.describe.dnsPolicy"), value: d.dnsPolicy || "-", icon: "carbon:dns-services", iconColor: "#94a3b8" },
    { key: t("monitoring.kubernetes.describe.hostNetwork"), value: d.hostNetwork ? t("monitoring.kubernetes.describe.yes") : t("monitoring.kubernetes.describe.no"), icon: "carbon:network-overlay", iconColor: "#8b5cf6" },
    ...(d.priority != null
      ? [{ key: t("monitoring.kubernetes.describe.priority"), value: `${d.priority} (${d.priorityClass || "-"})`, icon: "carbon:chevron-up", iconColor: "#f59e0b" } as ColorKeyValueRow]
      : []),
  ];
});

// Per-container info rows for the Containers section.
function containerRows(c: any): ColorKeyValueRow[] {
  return [
    { key: t("monitoring.kubernetes.describe.image"), value: c.image ?? "-", icon: "carbon:container-registry", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.describe.status"), value: c.state || c.status || "-", icon: "carbon:pulse", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.describe.restarts"), value: c.restartCount ?? c.restart_count ?? 0, icon: "carbon:restart", iconColor: "#f59e0b" },
    { key: t("monitoring.kubernetes.describe.cpu"), value: `${c.cpuRequest || c.cpu_request || 0}m / ${c.cpuLimit || c.cpu_limit || 0}m`, icon: "carbon:chip", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.kubernetes.describe.memory"), value: `${c.memoryRequest || c.memory_request || 0} / ${c.memoryLimit || c.memory_limit || 0}`, icon: "carbon:memory", iconColor: "#22c55e", mono: true },
  ];
}

// ─── Volumes / Tolerations datatables ─────────────────────────────────────────
const volumeColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.volName"), subtitle: t("monitoring.kubernetes.describe.volNameSub"), key: "name", width: 200, ellipsis: { tooltip: true } },
  { title: t("monitoring.kubernetes.describe.volType"), subtitle: t("monitoring.kubernetes.describe.volTypeSub"), key: "type", width: 160, ellipsis: { tooltip: true } },
  {
    title: t("monitoring.kubernetes.describe.volSource"),
    subtitle: t("monitoring.kubernetes.describe.volSourceSub"),
    key: "source",
    width: 280,
    ellipsis: { tooltip: true },
    render: (row: any) =>
      Object.entries(row.source || {})
        .map(([k, v]) => `${k}=${v}`)
        .join(", ") || "-",
  },
]);
const volumeData = computed(() =>
  (detail.value?.volumes ?? []).map((v: any) => ({
    name: v.name,
    type: v.type,
    source: v.source,
  })),
);

const tolerationColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.tolKey"), subtitle: t("monitoring.kubernetes.describe.tolKeySub"), key: "key", width: 200, ellipsis: { tooltip: true }, render: (r: any) => r.key || "*" },
  { title: t("monitoring.kubernetes.describe.tolOperator"), subtitle: t("monitoring.kubernetes.describe.tolOperatorSub"), key: "operator", width: 130 },
  { title: t("monitoring.kubernetes.describe.tolValue"), subtitle: t("monitoring.kubernetes.describe.tolValueSub"), key: "value", width: 160, render: (r: any) => r.value || "-" },
  { title: t("monitoring.kubernetes.describe.tolEffect"), subtitle: t("monitoring.kubernetes.describe.tolEffectSub"), key: "effect", width: 150, render: (r: any) => r.effect || "All" },
]);

// ─── Labels / Annotations ─────────────────────────────────────────────────────
const labelRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(detail.value?.labels ?? {}).map(([k, v]) => ({
    key: k,
    value: String(v),
    icon: "carbon:tag",
    iconColor: "#6366f1",
    mono: true,
  })),
);
const annotationRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(detail.value?.annotations ?? {}).map(([k, v]) => ({
    key: k,
    value: String(v),
    icon: "carbon:text-annotation-toggle",
    iconColor: "#14b8a6",
    mono: true,
  })),
);

// ─── Events (normalized to ResourceEvent) ─────────────────────────────────────
const resourceEvents = computed(() =>
  (detail.value?.events ?? []).map((e: any) => ({
    type: e.type ?? e.Type ?? "Normal",
    reason: e.reason ?? e.Reason ?? "",
    message: e.message ?? e.Message ?? "",
    source: e.source ?? e.Source ?? "",
    count: e.count ?? e.Count ?? 1,
    firstSeen:
      e.firstSeen ??
      (e.first_timestamp ? new Date(e.first_timestamp).getTime() : (e.first_seen ?? e.firstTimestamp ?? 0)),
    lastSeen:
      e.lastSeen ??
      (e.last_timestamp ? new Date(e.last_timestamp).getTime() : (e.last_seen ?? e.lastTimestamp ?? Date.now())),
  })),
);

// Extra content grouped into one vertical-tab block (containers/init/volumes/
// tolerations/labels/logs) — only tabs with data are shown.
const extraTabs = computed(() => {
  const d = detail.value;
  const tabs: { key: string; label: string; icon: string }[] = [];
  if (d?.containers?.length) tabs.push({ key: "containers", label: t("monitoring.kubernetes.describe.containers"), icon: "carbon:application" });
  if (d?.initContainers?.length) tabs.push({ key: "init", label: t("monitoring.kubernetes.describe.initContainers"), icon: "carbon:play-outline" });
  if (volumeData.value.length) tabs.push({ key: "volumes", label: t("monitoring.kubernetes.describe.volumes"), icon: "carbon:volume-block-storage" });
  if (d?.tolerations?.length) tabs.push({ key: "tolerations", label: t("monitoring.kubernetes.describe.tolerations"), icon: "carbon:rule" });
  tabs.push({ key: "labels", label: t("monitoring.kubernetes.describe.labelsAnnotations"), icon: "carbon:label" });
  tabs.push({ key: "logs", label: t("monitoring.kubernetes.describe.logs"), icon: "carbon:terminal" });
  return tabs;
});

function close() {
  emit("update:show", false);
}
</script>

<template>
  <TfoDetailPanel
    :title="t('monitoring.kubernetes.describe.podTitle')"
    :subtitle="detail?.name"
    icon="carbon:container-software"
    :loading="loading"
  >
    <!-- 1. Stat strip — 4 small cards (2×2) -->
    <template v-if="detail" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:checkmark-outline"
        :value-color="HEALTH_COLOR[statusHealth]"
        :label="t('monitoring.kubernetes.describe.phase')"
        :value="detail.phase || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:cube"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.describe.qos')"
        :value="detail.qosClass || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:restart"
        :value-color="(detail.restartCount ?? 0) > 0 ? '#f59e0b' : '#22c55e'"
        :label="t('monitoring.kubernetes.describe.restarts')"
        :value="String(detail.restartCount ?? 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.describe.ip')"
        :value="detail.ip || '-'"
      />
    </template>

    <template v-if="detail">
      <!-- 2. Status banner (47px) -->
      <div
        class="status-banner"
        :class="statusBanner.class"
        :style="statusBanner.style"
      >
        <TfoIcon :icon="statusBanner.icon" />
        <span>
          <strong>{{ (detail.phase || 'UNKNOWN').toUpperCase() }}</strong>
          — {{ detail.name }}
        </span>
      </div>

      <!-- 3. Key-Value Colorful info -->
      <div class="detail-section">
        <TfoKeyValueColor
          :title="t('monitoring.kubernetes.describe.podInfo')"
          icon="carbon:information"
          :rows="podInfoRows"
        >
          <template #value-phase>
            <TfoBadge :status="statusHealth" size="small">{{ detail.phase }}</TfoBadge>
          </template>
          <template #value-qos>
            <TfoBadge v-if="detail.qosClass" size="small" variant="info">{{ detail.qosClass }}</TfoBadge>
            <span v-else>-</span>
          </template>
        </TfoKeyValueColor>
      </div>

      <!-- 4. Trends (TfoChartPanel @240, one section card, 2×2) -->
      <TfoSectionCard
        class="detail-section"
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="describe-trends-grid">
          <TfoChartPanel
            widget-id="K8S10250"
            signal="metrics"
            icon="carbon:chip"
            unit="mC"
            :title="t('monitoring.kubernetes.describe.podCpu')"
            :subtitle="t('monitoring.kubernetes.describe.podCpu')"
            :description="t('monitoring.kubernetes.describe.podCpuDesc')"
            :option="podCpuOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10251"
            signal="metrics"
            icon="carbon:memory"
            unit="MiB"
            :title="t('monitoring.kubernetes.describe.podMemory')"
            :subtitle="t('monitoring.kubernetes.describe.podMemory')"
            :description="t('monitoring.kubernetes.describe.podMemoryDesc')"
            :option="podMemoryOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10252"
            signal="metrics"
            icon="carbon:chart-area"
            unit="MiB"
            :title="t('monitoring.kubernetes.describe.podMemWorkingSet')"
            :subtitle="t('monitoring.kubernetes.describe.podMemWorkingSet')"
            :description="t('monitoring.kubernetes.describe.podMemWorkingSetDesc')"
            :option="podMemWorkingSetOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10253"
            signal="metrics"
            icon="carbon:meter"
            unit="%"
            :title="t('monitoring.kubernetes.describe.podCpuThrottled')"
            :subtitle="t('monitoring.kubernetes.describe.podCpuThrottled')"
            :description="t('monitoring.kubernetes.describe.podCpuThrottledDesc')"
            :option="podCpuThrottledOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <!-- Extra content — grouped in one vertical-tab block -->
      <TfoSectionCard
        class="detail-section"
        :title="t('monitoring.kubernetes.describe.details')"
        icon="carbon:catalog"
      >
        <TfoVerticalTabs :tabs="extraTabs" :default-tab="extraTabs[0]?.key">
          <template #containers>
            <div v-for="(c, i) in detail.containers" :key="i" class="detail-section">
              <TfoKeyValueColor
                :title="c.name"
                :icon="c.ready ? 'carbon:checkmark-filled' : 'carbon:warning-filled'"
                :rows="containerRows(c)"
              />
            </div>
          </template>
          <template #init>
            <div v-for="(c, i) in detail.initContainers" :key="i" class="detail-section">
              <TfoKeyValueColor :title="c.name" icon="carbon:play-outline" :rows="containerRows(c)" />
            </div>
          </template>
          <template #volumes>
            <TfoDataTable :columns="volumeColumns" :data="volumeData" :row-key="(r: any) => r.name" :scroll-x="640" :paginated="false" />
          </template>
          <template #tolerations>
            <TfoDataTable :columns="tolerationColumns" :data="detail.tolerations" :row-key="(r: any) => `${r.key ?? '*'}-${r.effect ?? ''}-${r.value ?? ''}`" :scroll-x="640" :paginated="false" />
          </template>
          <template #labels>
            <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.labels')" icon="carbon:label" :rows="labelRows" :empty-text="t('monitoring.kubernetes.describe.noLabels')" />
            <div class="detail-section">
              <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.annotations')" icon="carbon:text-annotation-toggle" :rows="annotationRows" :empty-text="t('monitoring.kubernetes.describe.noAnnotations')" />
            </div>
          </template>
          <template #logs>
            <PodLogStreamPanel :cluster-id="clusterId" :namespace="podNamespace" :pod-name="detail.name" :containers="containerNames" />
          </template>
        </TfoVerticalTabs>
      </TfoSectionCard>

      <!-- 5. Events / History -->
      <TfoSectionCard
        class="detail-section"
        :title="t('monitoring.kubernetes.describe.events')"
        icon="carbon:event-schedule"
      >
        <ResourceEventsSection :events="resourceEvents" />
      </TfoSectionCard>

      <!-- 6. View Raw JSON -->
      <TfoRawJsonSection
        class="tfo-rawjson-section detail-section"
        :data="detail"
        :label="t('monitoring.kubernetes.describe.rawJson')"
        :title="t('monitoring.kubernetes.describe.viewRawJson')"
        icon="code"
        :default-open="false"
      />
    </template>

    <template #foot>
      <TfoButton variant="ghost" @click="close">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/components/kubernetes/describe-drawer.scss"></style>
