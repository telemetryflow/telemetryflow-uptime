<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// ServiceDescribeDrawer — full "kubectl describe" for a Service, rebuilt on the
// standard Right Panel structure (TfoDetailPanel): stat strip → status banner →
// TfoKeyValueColor info → trends (TfoChartPanel @240) → extra sections
// (ports / selector / endpoints / labels / events / logs, each in a
// TfoSectionCard) → View Raw JSON.
import { ref, computed, watch, h } from "vue";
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
import { useKubernetesStore } from "@/store/kubernetes";
import { useLayoutStore } from "@/platform/stores/layout";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import PodLogStreamPanel from "./PodLogStreamPanel.vue";

const { t } = useI18n();

const props = defineProps<{
  show: boolean;
  service: any;
  clusterId?: string;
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

// ─── Trends ───────────────────────────────────────────────────────────────────
const k8sStore = useKubernetesStore();
const { networkRxByNamespace, networkTxByNamespace, networkByNamespace, networkByInstance } =
  storeToRefs(k8sStore);
const trendsCollapsed = ref(false);

watch(
  () => [props.show, props.service?.name],
  ([show]) => {
    if (!show || !props.clusterId) return;
    if (!networkByNamespace.value.length) {
      k8sStore.fetchOverview(props.clusterId).catch(() => {});
    }
  },
);

function pickSeries(all: TimeSeriesData[], needles: string[]): TimeSeriesData[] {
  const lower = needles.filter(Boolean).map((n) => n.toLowerCase());
  if (!lower.length) return [];
  return all.filter((s) => {
    const name = (s.name ?? "").toLowerCase();
    return lower.some((n) => name.includes(n) || n.includes(name));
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

const svcNamespace = computed(() => props.service?.namespace ?? "");
const svcNetInOption = computed(() => buildLineOption(pickSeries(networkRxByNamespace.value, [svcNamespace.value]), "#22c55e"));
const svcNetOutOption = computed(() => buildLineOption(pickSeries(networkTxByNamespace.value, [svcNamespace.value]), "#f59e0b"));
const svcNamespaceTrafficOption = computed(() => buildLineOption(pickSeries(networkByNamespace.value, [svcNamespace.value]), "#06b6d4"));
const svcInstanceTrafficOption = computed(() => buildLineOption(pickSeries(networkByInstance.value, [props.service?.name ?? "", svcNamespace.value]), "#8b5cf6"));

// ─── Type → semantic color ────────────────────────────────────────────────────
type TypeHealth = "healthy" | "degraded" | "unknown" | "down";
const typeHealth = computed<TypeHealth>(() => {
  const m: Record<string, TypeHealth> = {
    ClusterIP: "unknown",
    NodePort: "degraded",
    LoadBalancer: "healthy",
    ExternalName: "down",
  };
  return m[props.service?.type] ?? "unknown";
});
const TYPE_COLOR: Record<TypeHealth, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unknown: "#06b6d4",
  down: "#ef4444",
};
const statusBanner = computed(() => {
  const c = TYPE_COLOR[typeHealth.value];
  return {
    class: typeHealth.value,
    style: { backgroundColor: `${c}1a`, color: c, borderColor: `${c}55` },
    icon: "carbon:network-overlay",
  };
});

// ─── Info / selector / labels ─────────────────────────────────────────────────
const serviceInfoRows = computed<ColorKeyValueRow[]>(() => {
  const s = props.service;
  if (!s) return [];
  return [
    { key: t("monitoring.kubernetes.describe.name"), value: s.name ?? "-", icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.describe.namespace"), value: s.namespace ?? "-", icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.describe.type"), icon: "carbon:network-overlay", iconColor: "#06b6d4", slot: "type" },
    { key: t("monitoring.kubernetes.describe.clusterIp"), value: s.clusterIP || s.clusterIp || "-", icon: "carbon:ibm-cloud-internet-services", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.kubernetes.describe.externalIp"), value: s.externalIP || s.externalIp || "-", icon: "carbon:globe", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.describe.sessionAffinity"), value: s.sessionAffinity || s.session_affinity || "None", icon: "carbon:settings", iconColor: "#94a3b8" },
    { key: t("monitoring.kubernetes.describe.externalTraffic"), value: s.externalTrafficPolicy || s.external_traffic_policy || "-", icon: "carbon:flow", iconColor: "#f59e0b" },
    { key: t("monitoring.kubernetes.describe.endpoints"), value: s.endpointCount ?? s.endpoint_count ?? 0, icon: "carbon:connect", iconColor: "#22c55e" },
  ];
});
const selectorRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(props.service?.selector ?? {}).map(([k, v]) => ({ key: k, value: String(v), icon: "carbon:filter", iconColor: "#3b82f6", mono: true })),
);
const labelRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(props.service?.labels ?? {}).map(([k, v]) => ({ key: k, value: String(v), icon: "carbon:tag", iconColor: "#6366f1", mono: true })),
);
const annotationRows = computed<ColorKeyValueRow[]>(() =>
  Object.entries(props.service?.annotations ?? {}).map(([k, v]) => ({ key: k, value: String(v), icon: "carbon:text-annotation-toggle", iconColor: "#14b8a6", mono: true })),
);

// ─── Ports / endpoints datatables ─────────────────────────────────────────────
const portColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.portName"), subtitle: t("monitoring.kubernetes.describe.portNameSub"), key: "name", width: 160, render: (r: any) => r.name || "-" },
  { title: t("monitoring.kubernetes.describe.portPort"), subtitle: t("monitoring.kubernetes.describe.portPortSub"), key: "port", width: 120 },
  { title: t("monitoring.kubernetes.describe.portTarget"), subtitle: t("monitoring.kubernetes.describe.portTargetSub"), key: "target", width: 130, render: (r: any) => r.targetPort || r.target_port || "-" },
  { title: t("monitoring.kubernetes.describe.portProtocol"), subtitle: t("monitoring.kubernetes.describe.portProtocolSub"), key: "protocol", width: 130, render: (r: any) => r.protocol || "TCP" },
]);

const endpointData = computed(() =>
  Array.isArray(props.service?.endpoints) ? props.service.endpoints : [],
);
const endpointColumns = computed(() => [
  { title: t("monitoring.kubernetes.describe.endpointAddr"), subtitle: t("monitoring.kubernetes.describe.endpointAddrSub"), key: "address", width: 300, ellipsis: { tooltip: true }, render: (r: any) => r.address || r.ip || "-" },
  { title: t("monitoring.kubernetes.describe.endpointReady"), subtitle: t("monitoring.kubernetes.describe.endpointReadySub"), key: "ready", width: 120, render: (r: any) => h(TfoBadge, { status: r.ready === false ? "degraded" : "healthy", size: "small" }, () => (r.ready === false ? "No" : "Yes")) },
]);

// ─── Events (service has no dedicated events source → empty state) ─────────────
const resourceEvents = computed(() =>
  (props.service?.events ?? []).map((e: any) => ({
    type: e.type ?? e.Type ?? "Normal",
    reason: e.reason ?? e.Reason ?? "",
    message: e.message ?? e.Message ?? "",
    source: e.source ?? e.Source ?? "",
    count: e.count ?? e.Count ?? 1,
    firstSeen: e.firstSeen ?? e.first_seen ?? 0,
    lastSeen: e.lastSeen ?? e.last_seen ?? Date.now(),
  })),
);

const extraTabs = computed(() => {
  const s = props.service;
  const tabs: { key: string; label: string; icon: string }[] = [];
  if (s?.ports?.length) tabs.push({ key: "ports", label: t("monitoring.kubernetes.describe.ports"), icon: "carbon:port-input" });
  tabs.push({ key: "selector", label: t("monitoring.kubernetes.describe.selectors"), icon: "carbon:filter" });
  if (endpointData.value.length) tabs.push({ key: "endpoints", label: t("monitoring.kubernetes.describe.endpointsList"), icon: "carbon:connect" });
  tabs.push({ key: "labels", label: t("monitoring.kubernetes.describe.labelsAnnotations"), icon: "carbon:label" });
  if (props.clusterId) tabs.push({ key: "logs", label: t("monitoring.kubernetes.describe.logs"), icon: "carbon:terminal" });
  return tabs;
});

function close() {
  emit("update:show", false);
}
</script>

<template>
  <TfoDetailPanel
    :title="t('monitoring.kubernetes.describe.svcTitle')"
    :subtitle="service?.name"
    icon="carbon:network-3"
  >
    <template v-if="service" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:categories"
        :value-color="TYPE_COLOR[typeHealth]"
        :label="t('monitoring.kubernetes.describe.type')"
        :value="service.type || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.describe.clusterIp')"
        :value="service.clusterIP || service.clusterIp || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:port-input"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.describe.ports')"
        :value="String(service.ports?.length ?? 0)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:connect"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.describe.endpoints')"
        :value="String(service.endpointCount ?? service.endpoint_count ?? 0)"
      />
    </template>

    <template v-if="service">
      <!-- Status banner (type) -->
      <div class="status-banner" :class="statusBanner.class" :style="statusBanner.style">
        <TfoIcon :icon="statusBanner.icon" />
        <span><strong>{{ (service.type || 'UNKNOWN').toUpperCase() }}</strong> — {{ service.name }}</span>
      </div>

      <!-- Info -->
      <div class="detail-section">
        <TfoKeyValueColor
          :title="t('monitoring.kubernetes.describe.serviceInfo')"
          icon="carbon:information"
          :rows="serviceInfoRows"
        >
          <template #value-type>
            <TfoBadge :status="typeHealth" size="small">{{ service.type }}</TfoBadge>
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
          <TfoChartPanel widget-id="K8S10258" signal="metrics" icon="carbon:arrow-down" unit="B/s" :title="t('monitoring.kubernetes.describe.svcNetIn')" :subtitle="t('monitoring.kubernetes.describe.svcNetIn')" :description="t('monitoring.kubernetes.describe.svcNetInDesc')" :option="svcNetInOption" :height="CHART_HEIGHT_MINI" :loading="false" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10259" signal="metrics" icon="carbon:arrow-up" unit="B/s" :title="t('monitoring.kubernetes.describe.svcNetOut')" :subtitle="t('monitoring.kubernetes.describe.svcNetOut')" :description="t('monitoring.kubernetes.describe.svcNetOutDesc')" :option="svcNetOutOption" :height="CHART_HEIGHT_MINI" :loading="false" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10260" signal="metrics" icon="carbon:box" unit="B/s" :title="t('monitoring.kubernetes.describe.svcNamespaceTraffic')" :subtitle="t('monitoring.kubernetes.describe.svcNamespaceTraffic')" :description="t('monitoring.kubernetes.describe.svcNamespaceTrafficDesc')" :option="svcNamespaceTrafficOption" :height="CHART_HEIGHT_MINI" :loading="false" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="K8S10261" signal="metrics" icon="carbon:network-3" unit="B/s" :title="t('monitoring.kubernetes.describe.svcInstanceTraffic')" :subtitle="t('monitoring.kubernetes.describe.svcInstanceTraffic')" :description="t('monitoring.kubernetes.describe.svcInstanceTrafficDesc')" :option="svcInstanceTrafficOption" :height="CHART_HEIGHT_MINI" :loading="false" show-query-bar :query-collapsed="true" />
        </div>
      </TfoSectionCard>

      <!-- Extra content — grouped in one vertical-tab block -->
      <TfoSectionCard class="detail-section" :title="t('monitoring.kubernetes.describe.details')" icon="carbon:catalog">
        <TfoVerticalTabs :tabs="extraTabs" :default-tab="extraTabs[0]?.key">
          <template #ports>
            <TfoDataTable :columns="portColumns" :data="service.ports" :row-key="(r: any) => `${r.name ?? ''}-${r.port ?? ''}-${r.protocol ?? ''}`" :scroll-x="540" :paginated="false" />
          </template>
          <template #selector>
            <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.selectors')" icon="carbon:filter" :rows="selectorRows" :empty-text="t('monitoring.kubernetes.describe.noLabels')" />
          </template>
          <template #endpoints>
            <TfoDataTable :columns="endpointColumns" :data="endpointData" :row-key="(r: any) => `${r.address ?? r.ip ?? 'ep'}`" :scroll-x="420" :paginated="false" />
          </template>
          <template #labels>
            <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.labels')" icon="carbon:label" :rows="labelRows" :empty-text="t('monitoring.kubernetes.describe.noLabels')" />
            <div class="detail-section">
              <TfoKeyValueColor :title="t('monitoring.kubernetes.describe.annotations')" icon="carbon:text-annotation-toggle" :rows="annotationRows" :empty-text="t('monitoring.kubernetes.describe.noAnnotations')" />
            </div>
          </template>
          <template #logs>
            <PodLogStreamPanel :cluster-id="clusterId || ''" :namespace="service.namespace" namespace-mode />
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
        :data="service"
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
