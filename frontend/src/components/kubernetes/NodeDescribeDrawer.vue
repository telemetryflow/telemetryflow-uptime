<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// NodeDescribeDrawer — full "kubectl describe" for a Node, rebuilt on the
// standard Right Panel structure (TfoDetailPanel): stat strip → status banner →
// TfoKeyValueColor info → trends (TfoChartPanel @240) → extra sections
// (capacity / allocatable / system / conditions / taints / addresses / images /
// labels / events / logs, each in a TfoSectionCard) → View Raw JSON.
import { ref, watch, computed, h } from "vue";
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
import { useResourceEvents } from "@/composables/useResourceEvents";
import PodLogStreamPanel from "./PodLogStreamPanel.vue";

const { t } = useI18n();

const props = defineProps<{
  show: boolean;
  clusterId: string;
  nodeId: string;
}>();

const emit = defineEmits(["update:show"]);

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
const { events: liveNodeEvents, fetchK8sEvents: fetchNodeEvents } =
  useResourceEvents();

watch(
  () => [props.show, props.nodeId],
  async ([show, nodeId]) => {
    if (!show || !nodeId || !props.clusterId) return;
    loading.value = true;
    try {
      detail.value = await kubernetesApi.getNodeDetail(
        props.clusterId,
        nodeId as string,
      );
      if (detail.value?.name) {
        fetchNodeEvents(props.clusterId, { node: detail.value.name });
      }
      if (!nodeMetricsCpu.value.length) {
        k8sStore.fetchNodeMetrics(props.clusterId as string).catch(() => {});
      }
    } catch {
      detail.value = null;
    } finally {
      loading.value = false;
    }
  },
);

const isReady = computed(() => detail.value?.status === "Ready");
const statusHealth = computed<"healthy" | "down">(() =>
  isReady.value ? "healthy" : "down",
);
const statusColorHex = computed(() => (isReady.value ? "#22c55e" : "#ef4444"));

const statusBanner = computed(() => {
  const c = statusColorHex.value;
  return {
    class: statusHealth.value,
    style: { backgroundColor: `${c}1a`, color: c, borderColor: `${c}55` },
    icon: isReady.value ? "carbon:checkmark-filled" : "carbon:error-filled",
  };
});

// ─── Trends ───────────────────────────────────────────────────────────────────
const k8sStore = useKubernetesStore();
const { nodeMetricsCpu, nodeMetricsMemory, diskByNode, networkByNode } =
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
const nodeName = computed(() => detail.value?.name ?? "");
const nodeCpuOption = computed(() => buildLineOption(pickSeries(nodeMetricsCpu.value, nodeName.value), "#6366f1"));
const nodeMemoryOption = computed(() => buildLineOption(pickSeries(nodeMetricsMemory.value, nodeName.value), "#8b5cf6"));
const nodeDiskOption = computed(() => buildLineOption(pickSeries(diskByNode.value, nodeName.value), "#f59e0b"));
const nodeNetworkOption = computed(() => buildLineOption(pickSeries(networkByNode.value, nodeName.value), "#22c55e"));

// ─── Formatters ───────────────────────────────────────────────────────────────
function formatMemory(raw: string | number | undefined): string {
  if (!raw) return "-";
  const n = typeof raw === "string" ? parseInt(raw, 10) : raw;
  if (isNaN(n) || n === 0) return String(raw);
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GiB`;
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(0)} MiB`;
  if (n >= 1024) return `${(n / 1024).toFixed(0)} KiB`;
  return `${n} B`;
}
function formatBytes(bytes: string | number | undefined): string {
  if (!bytes) return "-";
  const n = typeof bytes === "string" ? parseInt(bytes, 10) : bytes;
  if (isNaN(n) || n === 0) return bytes as string;
  const units = ["B", "Ki", "Mi", "Gi", "Ti"];
  let idx = 0;
  let val = n;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(1)} ${units[idx]}`;
}
function formatCpu(raw: string | number | undefined): string {
  if (!raw && raw !== 0) return "-";
  if (typeof raw === "string" && /[a-zA-Z]/.test(raw)) return raw;
  const num = Number(raw);
  if (isNaN(num)) return String(raw);
  return num >= 1 ? `${num} cores` : `${Math.round(num * 1000)}m`;
}
function formatStorage(raw: string | number | undefined): string {
  if (!raw) return "-";
  if (typeof raw === "string" && /[a-zA-Z]/.test(raw)) return raw;
  const n = typeof raw === "string" ? parseInt(raw, 10) : raw;
  if (isNaN(n) || n === 0) return String(raw);
  return formatMemory(n);
}

const memoryDisplay = computed(() => {
  const raw = detail.value?.memoryCapacity;
  if (!raw) return "-";
  if (typeof raw === "number" && raw > 10000) return formatMemory(raw);
  if (typeof raw === "string" && /\d+[KMGTi]+/.test(raw)) return raw;
  const num = parseInt(String(raw), 10);
  if (!isNaN(num) && num > 10000) return formatMemory(num);
  return String(raw);
});

// ─── Info / capacity / allocatable / system rows ──────────────────────────────
const nodeInfoRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d) return [];
  return [
    { key: t("monitoring.kubernetes.describe.name"), value: d.name ?? "-", icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.describe.status"), icon: "carbon:pulse", iconColor: statusColorHex.value, valueColor: statusColorHex.value, slot: "status" },
    { key: t("monitoring.kubernetes.describe.roles"), icon: "carbon:user-role", iconColor: "#3b82f6", slot: "roles" },
    { key: t("monitoring.kubernetes.describe.internalIp"), value: d.internalIp || "-", icon: "carbon:network-3", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.describe.externalIp"), value: d.externalIp || "-", icon: "carbon:globe", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.kubernetes.describe.architecture"), value: d.architecture || "-", icon: "carbon:chip", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.describe.k8sVersion"), icon: "carbon:version", iconColor: "#14b8a6", slot: "k8sVersion" },
    { key: t("monitoring.kubernetes.describe.osImage"), value: d.osImage || "-", icon: "carbon:operations-record", iconColor: "#94a3b8" },
    { key: t("monitoring.kubernetes.describe.runtime"), value: d.containerRuntime || "-", icon: "carbon:container-software", iconColor: "#f59e0b", mono: true },
    { key: t("monitoring.kubernetes.describe.podCapacity"), icon: "carbon:cube", iconColor: "#8b5cf6", slot: "podCapacity" },
  ];
});
const capacityRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d) return [];
  return [
    { key: t("monitoring.kubernetes.describe.cpu"), value: formatCpu(d.cpuCapacity), icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.describe.memory"), value: memoryDisplay.value, icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.describe.pods"), value: d.podCapacity || "-", icon: "carbon:cube", iconColor: "#06b6d4" },
    { key: t("monitoring.kubernetes.describe.ephemeralStorage"), value: formatStorage(d.ephemeralStorageCapacity), icon: "carbon:archive", iconColor: "#f59e0b", mono: true },
  ];
});
const allocatableRows = computed<ColorKeyValueRow[]>(() => {
  const d = detail.value;
  if (!d) return [];
  return [
    { key: t("monitoring.kubernetes.describe.cpu"), value: formatCpu(d.cpuAllocatable), icon: "carbon:chip", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.describe.memory"), value: formatMemory(d.memoryAllocatable), icon: "carbon:memory", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.describe.pods"), value: d.podAllocatable || d.podCapacity || "-", icon: "carbon:cube", iconColor: "#06b6d4" },
    { key: t("monitoring.kubernetes.describe.ephemeralStorage"), value: formatStorage(d.ephemeralStorageAllocatable), icon: "carbon:archive", iconColor: "#f59e0b", mono: true },
  ];
});
const systemInfoRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(detail.value?.systemInfo ?? {}).map(([k, v]) => ({
    key: k,
    value: String(v),
    icon: "carbon:hardware-security-module",
    iconColor: "#94a3b8",
    mono: true,
  })),
);
const labelRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(detail.value?.labels ?? {}).map(([k, v]) => ({ key: k, value: String(v), icon: "carbon:tag", iconColor: "#6366f1", mono: true })),
);
const annotationRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(detail.value?.annotations ?? {}).map(([k, v]) => ({ key: k, value: String(v), icon: "carbon:text-annotation-toggle", iconColor: "#14b8a6", mono: true })),
);

// ─── Datatables: conditions / taints / addresses / images ─────────────────────
const conditionColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.condType"), subtitle: t("monitoring.kubernetes.describe.condTypeSub"), key: "type", width: 180, ellipsis: { tooltip: true }, render: (r: any) => r.type || r.Type },
  {
    title: t("monitoring.kubernetes.describe.condStatus"),
    subtitle: t("monitoring.kubernetes.describe.condStatusSub"),
    key: "status",
    width: 120,
    render: (r: any) => {
      const s = r.status;
      const ok = s === "True" || s === true;
      return h(TfoBadge, { status: ok ? "healthy" : "degraded", size: "small" }, () => (s === true ? "True" : s === false ? "False" : String(s)));
    },
  },
  { title: t("monitoring.kubernetes.describe.condMessage"), subtitle: t("monitoring.kubernetes.describe.condMessageSub"), key: "message", width: 320, ellipsis: { tooltip: true }, render: (r: any) => r.message || r.reason || "-" },
]);
const taintColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.tolKey"), subtitle: t("monitoring.kubernetes.describe.tolKeySub"), key: "key", width: 220, ellipsis: { tooltip: true } },
  { title: t("monitoring.kubernetes.describe.tolValue"), subtitle: t("monitoring.kubernetes.describe.tolValueSub"), key: "value", width: 180, render: (r: any) => r.value || "-" },
  { title: t("monitoring.kubernetes.describe.tolEffect"), subtitle: t("monitoring.kubernetes.describe.tolEffectSub"), key: "effect", width: 160 },
]);
const addressColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.addrType"), subtitle: t("monitoring.kubernetes.describe.addrTypeSub"), key: "type", width: 180 },
  { title: t("monitoring.kubernetes.describe.addrAddress"), subtitle: t("monitoring.kubernetes.describe.addrAddressSub"), key: "address", width: 300, ellipsis: { tooltip: true } },
]);
const imageColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.imgName"), subtitle: t("monitoring.kubernetes.describe.imgNameSub"), key: "name", width: 420, ellipsis: { tooltip: true }, render: (r: any) => (r.names || [])[0] || "-" },
  { title: t("monitoring.kubernetes.describe.imgSize"), subtitle: t("monitoring.kubernetes.describe.imgSizeSub"), key: "size", width: 130, render: (r: any) => formatBytes(r.size_bytes || r.sizeBytes) },
]);

// ─── Events ───────────────────────────────────────────────────────────────────
const resourceEvents = computed(() => {
  if (liveNodeEvents.value.length > 0) return liveNodeEvents.value;
  return (detail.value?.events ?? []).map((e: any) => ({
    type: e.type ?? e.Type ?? "Normal",
    reason: e.reason ?? e.Reason ?? "",
    message: e.message ?? e.Message ?? "",
    source: e.source ?? e.Source ?? "",
    count: e.count ?? e.Count ?? 1,
    firstSeen: e.firstSeen ?? e.first_seen ?? e.firstTimestamp ?? e.first_timestamp ?? 0,
    lastSeen: e.lastSeen ?? e.last_seen ?? e.lastTimestamp ?? e.last_timestamp ?? Date.now(),
  }));
});

const extraTabs = computed(() => {
  const d = detail.value;
  const tabs: { key: string; label: string; icon: string }[] = [];
  tabs.push({ key: "capacity", label: t("monitoring.kubernetes.describe.capacity"), icon: "carbon:meter" });
  if (systemInfoRows.value.length) tabs.push({ key: "system", label: t("monitoring.kubernetes.describe.systemInfo"), icon: "carbon:hardware-security-module" });
  if (d?.conditions?.length) tabs.push({ key: "conditions", label: t("monitoring.kubernetes.describe.conditions"), icon: "carbon:checkmark-outline" });
  if (d?.taints?.length) tabs.push({ key: "taints", label: t("monitoring.kubernetes.describe.taints"), icon: "carbon:tag" });
  if (d?.addresses?.length) tabs.push({ key: "addresses", label: t("monitoring.kubernetes.describe.addresses"), icon: "carbon:network-3" });
  if (d?.images?.length) tabs.push({ key: "images", label: t("monitoring.kubernetes.describe.images"), icon: "carbon:box" });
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
    :title="t('monitoring.kubernetes.describe.nodeTitle')"
    :subtitle="detail?.name"
    icon="carbon:bare-metal-server-02"
    :loading="loading"
  >
    <template v-if="detail" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:checkmark-outline"
        :value-color="statusColorHex"
        :label="t('monitoring.kubernetes.describe.status')"
        :value="detail.status || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:user-role"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.describe.roles')"
        :value="(detail.roles || [])[0] || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.describe.cpu')"
        :value="formatCpu(detail.cpuCapacity)"
      />
      <TfoStatCard
        size="small"
        icon="ph:memory-fill"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.describe.memory')"
        :value="memoryDisplay"
      />
    </template>

    <template v-if="detail">
      <!-- Status banner -->
      <div class="status-banner" :class="statusBanner.class" :style="statusBanner.style">
        <TfoIcon :icon="statusBanner.icon" />
        <span><strong>{{ (detail.status || 'UNKNOWN').toUpperCase() }}</strong> — {{ detail.name }}</span>
      </div>

      <!-- Info -->
      <div class="detail-section">
        <TfoKeyValueColor
          :title="t('monitoring.kubernetes.describe.nodeInfo')"
          icon="carbon:information"
          :rows="nodeInfoRows"
        >
          <template #value-status>
            <TfoBadge :status="statusHealth" size="small">{{ detail.status }}</TfoBadge>
          </template>
          <template #value-roles>
            <span v-if="!(detail.roles || []).length">-</span>
            <TfoBadge v-for="role in detail.roles || []" :key="role" size="small" variant="info">{{ role }}</TfoBadge>
          </template>
          <template #value-k8sVersion>
            <TfoBadge v-if="detail.kubernetesVersion" size="small" variant="info">{{ detail.kubernetesVersion }}</TfoBadge>
            <span v-else>-</span>
          </template>
          <template #value-podCapacity>
            <TfoBadge v-if="detail.podCapacity" size="small" status="degraded">{{ detail.podCapacity }}</TfoBadge>
            <span v-else>-</span>
          </template>
        </TfoKeyValueColor>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        class="detail-section"
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <div class="describe-trends-grid">
          <TfoChartPanel widget-id="K8S10254" signal="metrics" icon="carbon:chip" unit="%" :title="t('monitoring.kubernetes.describe.nodeCpu')" :subtitle="t('monitoring.kubernetes.describe.nodeCpu')" :description="t('monitoring.kubernetes.describe.nodeCpuDesc')" :option="nodeCpuOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10255" signal="metrics" icon="carbon:memory" unit="%" :title="t('monitoring.kubernetes.describe.nodeMemory')" :subtitle="t('monitoring.kubernetes.describe.nodeMemory')" :description="t('monitoring.kubernetes.describe.nodeMemoryDesc')" :option="nodeMemoryOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10256" signal="metrics" icon="carbon:save" unit="%" :title="t('monitoring.kubernetes.describe.nodeDisk')" :subtitle="t('monitoring.kubernetes.describe.nodeDisk')" :description="t('monitoring.kubernetes.describe.nodeDiskDesc')" :option="nodeDiskOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10257" signal="metrics" icon="carbon:network-3" unit="B/s" :title="t('monitoring.kubernetes.describe.nodeNetwork')" :subtitle="t('monitoring.kubernetes.describe.nodeNetwork')" :description="t('monitoring.kubernetes.describe.nodeNetworkDesc')" :option="nodeNetworkOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
        </div>
      </TfoSectionCard>

      <!-- Extra content — grouped in one vertical-tab block -->
      <TfoSectionCard class="detail-section" :title="t('monitoring.kubernetes.describe.details')" icon="carbon:catalog">
        <TfoVerticalTabs :tabs="extraTabs" :default-tab="extraTabs[0]?.key">
          <template #capacity>
            <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.capacity')" icon="carbon:meter" :rows="capacityRows" />
            <div class="detail-section">
              <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.allocatable')" icon="carbon:container-software" :rows="allocatableRows" />
            </div>
          </template>
          <template #system>
            <TfoKeyValueColor :rows="systemInfoRows" icon="carbon:hardware-security-module" :title="t('monitoring.kubernetes.describe.systemInfo')" />
          </template>
          <template #conditions>
            <TfoDataTable :columns="conditionColumns" :data="detail.conditions" :row-key="(r: any) => `${r.type ?? r.Type ?? 'c'}`" :scroll-x="620" :paginated="false" />
          </template>
          <template #taints>
            <TfoDataTable :columns="taintColumns" :data="detail.taints" :row-key="(r: any) => `${r.key ?? 't'}-${r.effect ?? ''}`" :scroll-x="560" :paginated="false" />
          </template>
          <template #addresses>
            <TfoDataTable :columns="addressColumns" :data="detail.addresses" :row-key="(r: any) => `${r.type ?? 'a'}-${r.address ?? ''}`" :scroll-x="480" :paginated="false" />
          </template>
          <template #images>
            <TfoDataTable :columns="imageColumns" :data="detail.images" :row-key="(r: any) => `${(r.names || [])[0] ?? 'img'}`" :scroll-x="550" :paginated="false" />
          </template>
          <template #labels>
            <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.labels')" icon="carbon:label" :rows="labelRows" :empty-text="t('monitoring.kubernetes.describe.noLabels')" />
            <div class="detail-section">
              <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.annotations')" icon="carbon:text-annotation-toggle" :rows="annotationRows" :empty-text="t('monitoring.kubernetes.describe.noAnnotations')" />
            </div>
          </template>
          <template #logs>
            <PodLogStreamPanel :cluster-id="clusterId" namespace="" :pod-name="detail.name" :containers="[]" node-mode />
          </template>
        </TfoVerticalTabs>
      </TfoSectionCard>

      <!-- Events -->
      <TfoSectionCard class="detail-section" :title="t('monitoring.kubernetes.describe.events')" icon="carbon:event-schedule">
        <ResourceEventsSection :events="resourceEvents" />
      </TfoSectionCard>

      <!-- Raw JSON -->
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
